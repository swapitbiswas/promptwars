// Runs the engine (with --watch) and the Vite dev server side by side
import { spawn } from "node:child_process"

const procs = [
	spawn(process.execPath, ["--watch", "engine/server.mjs"], { stdio: "inherit" }),
	spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "--config", "web/vite.config.js"], { stdio: "inherit" }),
]

const stop = () => {
	for (const p of procs) p.kill()
	process.exit()
}

process.on("SIGINT", stop)
process.on("SIGTERM", stop)
for (const p of procs) p.on("exit", code => code && stop())
