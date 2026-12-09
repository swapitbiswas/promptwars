// Rehearsal engine — the request handler, shared by the long-running server and the Vercel function

import { readFile, stat } from "node:fs/promises"
import { existsSync, readFileSync } from "node:fs"
import { join, extname, normalize, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, "..")

// Tiny .env loader (no dependency); real env vars win
const envPath = join(root, ".env")
if (existsSync(envPath)) {
	for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
		const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
		if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "")
	}
}

const { rehearse, stressTest, SCENARIOS } = await import("./trio.mjs")
const { parseBrief } = await import("./intake.mjs")
const { retime } = await import("./retime.mjs")
const { geminiLive, geminiStatus, MODEL } = await import("./gemini.mjs")

const DIST = join(root, "web", "dist")

const TYPES = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".ico": "image/x-icon",
	".json": "application/json",
	".woff2": "font/woff2",
	".webmanifest": "application/manifest+json",
}

function readBody(req, limit = 1_000_000) {
	return new Promise((resolve, reject) => {
		let size = 0
		const chunks = []
		req.on("data", c => {
			size += c.length
			if (size > limit) {
				reject(new Error("Body too large"))
				req.destroy()
			} else chunks.push(c)
		})
		req.on("end", () => {
			try {
				resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {})
			} catch {
				reject(new Error("Invalid JSON"))
			}
		})
		req.on("error", reject)
	})
}

function sendJson(res, status, body) {
	res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" })
	res.end(JSON.stringify(body))
}

async function stream(req, res, run) {
	res.writeHead(200, {
		"content-type": "application/x-ndjson; charset=utf-8",
		"cache-control": "no-cache, no-transform",
		"x-accel-buffering": "no",
		connection: "keep-alive",
	})
	let closed = false
	res.on("close", () => (closed = true))
	const emit = evt => {
		if (!closed) res.write(JSON.stringify({ ...evt, t: Date.now() }) + "\n")
	}
	try {
		await run(emit)
	} catch (err) {
		console.error("[stream]", err)
		emit({ type: "error", message: err.message || "Something went wrong" })
	}
	emit({ type: "end" })
	res.end()
}

async function serveStatic(req, res) {
	const url = new URL(req.url, "http://x")
	let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "")
	let file = join(DIST, path)
	if (!file.startsWith(DIST)) return sendJson(res, 403, { error: "Forbidden" })
	try {
		const s = await stat(file)
		if (s.isDirectory()) file = join(file, "index.html")
	} catch {
		file = join(DIST, "index.html")
	}
	try {
		const body = await readFile(file)
		const ext = extname(file)
		res.writeHead(200, {
			"content-type": TYPES[ext] || "application/octet-stream",
			"cache-control": file.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
		})
		res.end(body)
	} catch {
		res.writeHead(404, { "content-type": "text/plain" })
		res.end("Build the web app first: npm run build")
	}
}

export async function handle(req, res) {
	const { pathname } = new URL(req.url, "http://x")
	try {
		if (pathname === "/api/health") return sendJson(res, 200, { ok: true, mode: geminiLive() ? "gemini" : "house", model: geminiLive() ? MODEL : null, keyConfigured: Boolean(process.env.GEMINI_API_KEY), quota: geminiStatus(), scenarios: SCENARIOS })
		if (pathname === "/api/rehearse" && req.method === "POST") {
			const body = await readBody(req)
			return stream(req, res, emit => rehearse(body.brief || body, emit))
		}
		if (pathname === "/api/stress" && req.method === "POST") {
			const body = await readBody(req, 3_000_000)
			if (!body.playbook || !body.scenario) return sendJson(res, 400, { error: "playbook and scenario required" })
			return stream(req, res, emit => stressTest(body.playbook, body.scenario, emit))
		}
		if (pathname === "/api/retime" && req.method === "POST") {
			const body = await readBody(req, 1_000_000)
			if (!Array.isArray(body.runOfShow) || !body.runOfShow.length) return sendJson(res, 400, { error: "runOfShow required" })
			return sendJson(res, 200, retime(body.runOfShow, body.brief || {}, body.from, body.late))
		}
		if (pathname === "/api/parse" && req.method === "POST") {
			const body = await readBody(req)
			return sendJson(res, 200, await parseBrief(body.text || ""))
		}
		if (pathname.startsWith("/api/")) return sendJson(res, 404, { error: "Not found" })
		return serveStatic(req, res)
	} catch (err) {
		return sendJson(res, 400, { error: err.message })
	}
}

export { geminiLive, MODEL }
