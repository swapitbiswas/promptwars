// Thin Gemini client over the Interactions API: native fetch, tolerant JSON, one retry, hard timeout.

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions"

export const MODEL = process.env.MODEL || "gemini-3.5-flash"

// After a 429 we stop calling for a while so runs don't stall on a spent quota
let coolUntil = 0

export function geminiLive() {
	return Boolean(process.env.GEMINI_API_KEY) && process.env.FORCE_HOUSE !== "1" && Date.now() > coolUntil
}

export function geminiStatus() {
	return { cooling: Date.now() < coolUntil, retryAt: coolUntil ? new Date(coolUntil).toISOString() : null }
}

export function parseLoose(text) {
	if (!text) return null
	let t = String(text).trim()
	const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(t)
	if (fenced) t = fenced[1].trim()
	try {
		return JSON.parse(t)
	} catch {}
	const starts = ["{", "["].map(c => t.indexOf(c)).filter(i => i >= 0)
	if (!starts.length) return null
	const first = Math.min(...starts)
	const last = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"))
	if (last > first) {
		try {
			return JSON.parse(t.slice(first, last + 1).replace(/,\s*([}\]])/g, "$1"))
		} catch {}
	}
	return null
}

function textOf(data) {
	const steps = Array.isArray(data?.steps) ? data.steps : []
	const out = steps.filter(s => s.type === "model_output").flatMap(s => s.content || []).map(c => c.text || "").join("")
	if (out) return out
	// Tolerate older / alternative shapes
	if (Array.isArray(data?.outputs)) return data.outputs.map(o => o.text || "").join("")
	return data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || ""
}

async function once(system, prompt, timeoutMs) {
	const ctrl = new AbortController()
	const timer = setTimeout(() => ctrl.abort(), timeoutMs)
	try {
		const res = await fetch(ENDPOINT, {
			method: "POST",
			signal: ctrl.signal,
			headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
			body: JSON.stringify({ model: MODEL, input: `${system}\n\n${prompt}\n\nRespond with ONLY valid JSON. No prose, no markdown.` }),
		})
		if (!res.ok) {
			const text = (await res.text()).slice(0, 160)
			if (res.status === 429) {
				coolUntil = Date.now() + 10 * 60 * 1000
				const err = new Error(`Gemini 429 (quota): ${text}`)
				err.noRetry = true
				throw err
			}
			throw new Error(`Gemini ${res.status}: ${text}`)
		}
		const json = parseLoose(textOf(await res.json()))
		if (json == null) throw new Error("Gemini returned unparseable JSON")
		return json
	} finally {
		clearTimeout(timer)
	}
}

export async function askGemini(system, prompt, { timeoutMs = 45000, retry = true } = {}) {
	try {
		return await once(system, prompt, timeoutMs)
	} catch (err) {
		if (!retry || err.noRetry) throw err
		console.warn("[gemini] retrying:", err.message)
		return await once(system, prompt, timeoutMs)
	}
}
