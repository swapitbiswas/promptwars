// Rehearsal engine — long-running zero-dependency HTTP server (local, Docker, Railway)

import { createServer } from "node:http"
import { handle, geminiLive, MODEL } from "./app.mjs"

const PORT = Number(process.env.PORT) || 8092

createServer(handle).listen(PORT, () => {
	console.log(`Rehearsal engine on http://localhost:${PORT} — ${geminiLive() ? `Gemini (${MODEL})` : "house playbook"}`)
})
