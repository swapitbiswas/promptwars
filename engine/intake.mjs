// "Just describe it": turn a sentence into a brief. Regex first, Gemini if live.

import { askGemini, geminiLive } from "./gemini.mjs"
import { addDays, todayISO, isoOf } from "./clock.mjs"

const TYPES = [
	["wedding", /wedding|shaadi|reception|sangeet/i],
	["birthday", /birthday|bday|b-day|turning \d+/i],
	["fest", /fest|festival|college|cultural|techfest|tech fest/i],
	["workshop", /workshop|bootcamp|training|masterclass|hands-on/i],
	["conference", /conference|summit|symposium|expo|convention/i],
	["meetup", /meetup|meet-up|community|hackathon|networking|mixer/i],
]

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]

function toNumber(raw, unit) {
	let n = Number(String(raw).replace(/,/g, ""))
	const u = (unit || "").toLowerCase()
	if (u.startsWith("k")) n *= 1000
	if (u.startsWith("l")) n *= 100000
	if (u.startsWith("cr")) n *= 10000000
	if (u === "m" || u.startsWith("mil")) n *= 1000000
	return n
}

function time24(h, m, ap) {
	let hh = Number(h) % 12
	if (!ap) hh = Number(h)
	else if (/p/i.test(ap)) hh += 12
	return `${String(hh).padStart(2, "0")}:${String(Number(m || 0)).padStart(2, "0")}`
}

export function parseHeuristic(text) {
	const t = String(text || "")
	const out = {}
	for (const [type, re] of TYPES) if (re.test(t)) { out.type = type; break }
	const cur = /\$|usd|dollar/i.test(t) ? "USD" : /€|eur|euro/i.test(t) ? "EUR" : "INR"
	out.currency = cur
	const money = /(?:₹|rs\.?|inr|\$|usd|€|eur)\s*(\d[\d,.]*)\s*(k|l|lakh|lakhs|cr|crore|m|million)?\b|(\d[\d,.]*)\s*(k|l|lakh|lakhs|cr|crore|m|million)?\s*(?:rupees|rs|inr|dollars|usd|euros|eur|budget)/i.exec(t)
	if (money) out.budget = Math.round(toNumber(money[1] || money[3], money[2] || money[4]))
	else {
		const b = /budget\D{0,12}(\d[\d,.]*)\s*(k|l|lakh|lakhs|cr|crore|m|million)?/i.exec(t)
		if (b) out.budget = Math.round(toNumber(b[1], b[2]))
	}
	const g = /([\d,]+)\s*(?:\+\s*)?(?:guests|people|attendees|students|participants|pax|friends|heads|kids)/i.exec(t)
	if (g) out.guests = Number(g[1].replace(/,/g, ""))
	const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(t)
	if (iso) out.date = iso[0]
	else {
		const dm = /(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i.exec(t) || /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})/i.exec(t)
		if (dm) {
			const day = Number(/\d/.test(dm[1]) ? dm[1] : dm[2])
			const mon = MONTHS.indexOf((/\d/.test(dm[1]) ? dm[2] : dm[1]).slice(0, 3).toLowerCase())
			const now = new Date()
			let d = new Date(now.getFullYear(), mon, day)
			if (d < now) d = new Date(now.getFullYear() + 1, mon, day)
			out.date = isoOf(d)
		} else if (/tomorrow/i.test(t)) out.date = addDays(todayISO(), 1)
		else if (/next week/i.test(t)) out.date = addDays(todayISO(), 7)
		else if (/next month/i.test(t)) out.date = addDays(todayISO(), 30)
		else {
			const inDays = /in (\d+) (day|week)s?/i.exec(t)
			if (inDays) out.date = addDays(todayISO(), Number(inDays[1]) * (inDays[2].startsWith("w") ? 7 : 1))
		}
	}
	const range = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to|till|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(t)
	if (range) {
		out.startTime = time24(range[1], range[2], range[3] || range[6])
		out.endTime = time24(range[4], range[5], range[6])
	}
	if (/outdoor|open[- ]air|lawn|garden|beach|terrace|rooftop/i.test(t)) out.setting = "outdoor"
	if (/hybrid|online and offline|streamed/i.test(t)) out.setting = "hybrid"
	const city = /\b(?:in|at)\s+([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)?)/.exec(t)
	if (city && !MONTHS.includes(city[1].slice(0, 3).toLowerCase())) out.city = city[1]
	const theme = /(?:theme[d]?|themed)\s*(?:is|:)?\s*["“]?([\w\s'-]{3,30}?)["”]?(?:[,.]|$| with| for)/i.exec(t)
	if (theme) out.theme = theme[1].trim()
	const must = /(?:must[- ]haves?|must have|needs?|wants?|with)\b\s*:?\s*([^.]{4,120})/i.exec(t)
	if (must) out.mustHaves = must[1].trim()
	if (!(out.budget > 0)) delete out.budget
	return out
}

export async function parseBrief(text) {
	const guess = parseHeuristic(text)
	if (!geminiLive()) return { brief: guess, source: "house" }
	try {
		const j = await askGemini("You extract event planning briefs from a sentence.", `Today is ${todayISO()}. Sentence: "${String(text).slice(0, 600)}"
Return JSON with only the fields you can infer: {"type": "fest"|"workshop"|"birthday"|"wedding"|"meetup"|"conference"|"custom", "name": string, "date": "YYYY-MM-DD", "budget": number, "currency": "INR"|"USD"|"EUR", "guests": number, "city": string, "setting": "indoor"|"outdoor"|"hybrid", "startTime": "HH:MM", "endTime": "HH:MM", "theme": string, "mustHaves": string}`, { timeoutMs: 25000, retry: false })
		return { brief: { ...guess, ...Object.fromEntries(Object.entries(j || {}).filter(([, v]) => v !== null && v !== "" && v !== undefined)) }, source: "gemini" }
	} catch {
		return { brief: guess, source: "house" }
	}
}
