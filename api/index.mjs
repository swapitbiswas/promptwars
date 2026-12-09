// Vercel serverless entry: every /api/* request lands here and goes through the same handler
import { handle } from "../engine/app.mjs"

export default function handler(req, res) {
	return handle(req, res)
}
