// The table read: Mastermind deals, Workhorse drafts, Devil's Advocate sends it back.

import { askGemini, geminiLive, MODEL } from "./gemini.mjs"
import { addDays, todayISO, toMinutes, toHHMM, sleep, uid, groupFor } from "./clock.mjs"
import {
	templateFor, windowOf, money, roundMoney, withQty, checklistItem,
	draftRunOfShow, draftBudget, draftQuantities, draftChecklist, draftPlanB,
	fixRunOfShow, fixBudget, fixQuantities, fixChecklist, fixPlanB,
} from "./playbook.mjs"
import { CHECKS, redPen, grade } from "./redPen.mjs"

export const CARDS = [
	{ id: "day", key: "runOfShow", title: "Shape the day", ask: "Lay out the run of show, minute by minute." },
	{ id: "money", key: "budget", title: "Split the money", ask: "Divide the budget into lines that add up." },
	{ id: "source", key: "quantities", title: "Book & source", ask: "Work out quantities per head — food, water, chairs, helpers." },
	{ id: "list", key: "checklist", title: "Make the list", ask: "Every task, an owner and a due date counted back from the event." },
	{ id: "planB", key: "planB", title: "Plan B", ask: "What goes wrong, and what we do when it does." },
]

const OWNERS = ["Lead", "Finance", "Logistics", "Hospitality", "Tech", "Volunteers", "Comms"]

export function normalizeBrief(raw = {}) {
	const type = templateFor(raw.type) === templateFor("custom") && raw.type !== "custom" ? "custom" : raw.type || "custom"
	const tpl = templateFor(type)
	const currency = ["INR", "USD", "EUR"].includes(raw.currency) ? raw.currency : "INR"
	const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date || "") ? raw.date : addDays(todayISO(), 30)
	const startTime = toMinutes(raw.startTime) != null ? toHHMM(toMinutes(raw.startTime)) : tpl.start
	let endTime = toMinutes(raw.endTime) != null ? toHHMM(toMinutes(raw.endTime)) : tpl.end
	if (toMinutes(endTime) <= toMinutes(startTime)) endTime = toHHMM(toMinutes(startTime) + (toMinutes(tpl.end) - toMinutes(tpl.start)))
	return {
		type,
		typeLabel: tpl.label,
		name: String(raw.name || "").slice(0, 80),
		date,
		budget: Math.max(0, Number(raw.budget) || 50000),
		currency,
		guests: Math.max(1, Math.round(Number(raw.guests) || 50)),
		city: String(raw.city || "").slice(0, 60),
		setting: ["indoor", "outdoor", "hybrid"].includes(raw.setting) ? raw.setting : "indoor",
		startTime,
		endTime,
		theme: String(raw.theme || "").slice(0, 80),
		mustHaves: String(raw.mustHaves || "").slice(0, 300),
	}
}

function titleFor(brief) {
	if (brief.name) return brief.name
	if (brief.theme) return `${brief.theme}`
	return `The ${brief.typeLabel}`
}

const clone = v => JSON.parse(JSON.stringify(v))

// ————————————————————————————— Gemini-side workers (normalised hard)

const SYS = {
	mastermind: "You are MASTERMIND, the calm director of a three-agent event planning team. You break work into cards and sign off on plans. Reply only with JSON. Keep lines under 30 words, warm and decisive.",
	workhorse: "You are WORKHORSE, a practical, meticulous event planner who does the actual drafting. Be realistic about prices in the given currency and city. Reply only with JSON matching the schema exactly.",
	devil: "You are DEVIL'S ADVOCATE, a sharp, dry event-risk reviewer. Find real mistakes and risks a human organiser would regret. Reply only with JSON.",
}

const SCHEMAS = {
	day: `{"say": string, "segments": [{"start": "HH:MM", "end": "HH:MM", "title": string, "kind": "core"|"break"|"meal", "anchor": boolean, "note": string}]}`,
	money: `{"say": string, "lines": [{"label": string, "category": "food"|"venue"|"production"|"decor"|"marketing"|"people"|"merch"|"logistics"|"materials"|"media"|"prizes"|"reserve", "amount": number, "note": string}]}`,
	source: `{"say": string, "items": [{"item": string, "unit": string, "perHead": number, "fixed": number, "note": string}]}`,
	list: `{"say": string, "items": [{"title": string, "owner": "Lead"|"Finance"|"Logistics"|"Hospitality"|"Tech"|"Volunteers"|"Comms", "daysBefore": number, "note": string}]}`,
	planB: `{"say": string, "items": [{"risk": string, "response": string, "owner": string}]}`,
}

function briefText(brief) {
	return `Event: ${brief.typeLabel}${brief.theme ? ` (theme: ${brief.theme})` : ""}${brief.name ? ` called "${brief.name}"` : ""}
Date: ${brief.date}. Window: ${brief.startTime}–${brief.endTime}. Setting: ${brief.setting}${brief.city ? `, in ${brief.city}` : ""}.
Guests: ${brief.guests}. Total budget: ${brief.budget} ${brief.currency}. Today is ${todayISO()}.
Must-haves from the organiser: ${brief.mustHaves || "none stated"}.`
}

function normalizeCard(card, json, brief) {
	if (!json) return null
	if (card === "day") {
		const segs = (json.segments || []).filter(s => toMinutes(s.start) != null && toMinutes(s.end) != null && s.title)
		if (segs.length < 3) return null
		return segs.map(s => ({ id: uid("s"), start: toHHMM(toMinutes(s.start)), end: toHHMM(toMinutes(s.end)), title: String(s.title).slice(0, 80), kind: ["break", "meal"].includes(s.kind) ? s.kind : "core", anchor: !!s.anchor, note: String(s.note || "").slice(0, 120) }))
	}
	if (card === "money") {
		const lines = (json.lines || []).filter(l => l.label && Number(l.amount) >= 0)
		if (lines.length < 3) return null
		return lines.map(l => ({ id: uid("b"), label: String(l.label).slice(0, 60), category: String(l.category || "other"), amount: roundMoney(Number(l.amount), brief.currency), note: String(l.note || "").slice(0, 120), locked: false }))
	}
	if (card === "source") {
		const items = (json.items || []).filter(i => i.item && Number(i.perHead) >= 0)
		if (items.length < 3) return null
		return withQty(items.map(i => ({ id: uid("q"), item: String(i.item).slice(0, 60), unit: String(i.unit || "pcs").slice(0, 20), perHead: Number(i.perHead) || 0, fixed: Number(i.fixed) || 0, note: String(i.note || "").slice(0, 120) })), brief.guests)
	}
	if (card === "list") {
		const items = (json.items || []).filter(i => i.title)
		if (items.length < 4) return null
		return items.map(i => checklistItem(String(i.title).slice(0, 100), OWNERS.includes(i.owner) ? i.owner : "Lead", Math.round(Number(i.daysBefore) || 0), brief.date, { note: String(i.note || "").slice(0, 120) }))
	}
	if (card === "planB") {
		const items = (json.items || []).filter(i => i.risk && i.response)
		if (items.length < 2) return null
		return items.map(i => ({ id: uid("p"), risk: String(i.risk).slice(0, 80), response: String(i.response).slice(0, 200), owner: String(i.owner || "Lead").slice(0, 20) }))
	}
	return null
}

async function liveDraftAll(brief) {
	const schema = `{${CARDS.map(c => `"${c.id}": ${SCHEMAS[c.id]}`).join(", ")}}`
	const json = await askGemini(SYS.workhorse, `${briefText(brief)}

Draft all five cards for this event:
${CARDS.map(c => `- ${c.id}: ${c.title} — ${c.ask}`).join("\n")}
Rules: run of show inside ${brief.startTime}–${brief.endTime}; budget lines in ${brief.currency} summing to at most ${brief.budget}; checklist 10–16 items; quantities 5–9 items; planB 3–5 items. "say" is one short in-character line about that card.

Also include "title": a short evocative event title (max 5 words), and "line": one warm sentence from MASTERMIND to the team about this event.

Return JSON: {"title": string, "line": string, ${schema.slice(1)}`, { timeoutMs: 50000 })
	const out = { title: typeof json?.title === "string" ? json.title.slice(0, 60) : null, line: typeof json?.line === "string" ? json.line.slice(0, 240) : null }
	for (const c of CARDS) out[c.id] = { data: normalizeCard(c.id, json?.[c.id], brief), say: typeof json?.[c.id]?.say === "string" ? json[c.id].say.slice(0, 220) : null }
	return out
}

async function liveRevise(plan, byCard) {
	const ids = Object.keys(byCard)
	const schema = `{${ids.map(id => `"${id}": ${SCHEMAS[id]}`).join(", ")}}`
	const body = ids.map(id => {
		const c = CARDS.find(x => x.id === id)
		return `Card ${id} (${c.title}) — your draft:\n${JSON.stringify(plan[c.key]).slice(0, 4000)}\nNotes to fix:\n${byCard[id].map(n => `- [${n.severity}] ${n.title} Fix: ${n.fix}`).join("\n")}`
	}).join("\n\n")
	const json = await askGemini(SYS.workhorse, `${briefText(plan.brief)}

The Devil's Advocate sent these cards back. Revise each one completely, fixing every note. Budget must sum to at most ${plan.brief.budget} and include a reserve; run of show must fit ${plan.brief.startTime}–${plan.brief.endTime} with no overlaps.

${body}

Return JSON: ${schema}`, { timeoutMs: 45000, retry: false })
	const out = {}
	for (const id of ids) out[id] = { data: normalizeCard(id, json?.[id], plan.brief), say: typeof json?.[id]?.say === "string" ? json[id].say.slice(0, 220) : null }
	return out
}

// Keeps the table talking while a model call is in flight
async function withChatter(promise, emit, agent, lines, every = 3800) {
	let i = 0
	const timer = setInterval(() => {
		if (i < lines.length) emit({ type: "speak", agent, text: lines[i++], aside: true })
	}, every)
	try {
		return await promise
	} finally {
		clearInterval(timer)
	}
}

const CHATTER = {
	workhorse: ["Pulling vendor rates for the city…", "Counting heads, then plates…", "Working the dates backwards from the event…", "Cross-checking the totals…", "Pencilling in buffers… mostly.", "Nearly there — formatting the cards."],
	devil: ["Reading the small print…", "Checking local quirks a robot would miss…", "Hmm. Interesting choice…", "Still reading. Don't get comfortable."],
	revise: ["Rewriting the returned cards…", "Taking the red pen seriously this time…", "Re-checking my own maths…", "Almost — one more pass over the numbers."],
}

async function liveReview(plan) {
	const compact = { runOfShow: plan.runOfShow.map(s => `${s.start}-${s.end} ${s.title}`), budget: plan.budget.map(l => `${l.label}: ${l.amount}`), quantities: plan.quantities.map(q => `${q.item}: ${q.qty} ${q.unit}`), checklist: plan.checklist.map(i => `${i.due} ${i.title} (${i.owner})`), planB: plan.planB.map(p => p.risk) }
	const json = await askGemini(SYS.devil, `${briefText(plan.brief)}\n\nPlan:\n${JSON.stringify(compact)}\n\nList up to 3 genuine risks a checklist robot would miss (cultural, local, practical). Return JSON: {"notes": [{"card": "day"|"money"|"source"|"list"|"planB", "severity": "concern"|"nitpick", "stamp": "2-4 WORD STAMP", "title": string, "fix": string}]}`, { timeoutMs: 40000, retry: false })
	return (json?.notes || []).filter(n => CARDS.some(c => c.id === n.card) && n.title).slice(0, 3).map(n => ({ card: n.card, severity: n.severity === "concern" ? "concern" : "nitpick", stamp: String(n.stamp || "LOOK AGAIN").toUpperCase().slice(0, 24), title: String(n.title).slice(0, 200), fix: String(n.fix || "").slice(0, 200), source: "gemini" }))
}

// ————————————————————————————— house lines

const LINES = {
	open: b => `Right. A ${b.typeLabel.toLowerCase()} for ${b.guests}, ${money(b.budget, b.currency)}, ${b.startTime} to ${b.endTime}. Five cards. Workhorse drafts, Devil's Advocate tears it up, we fix it before anyone else sees it.`,
	deal: {
		day: "Card one: shape the day. Every minute accounted for.",
		money: "Card two: split the money. It has to add up — to the rupee.",
		source: "Card three: book and source. Count heads, then count plates.",
		list: "Card four: the list. Owners and dates, counted back from the day.",
		planB: "Card five: Plan B. Assume something breaks.",
	},
	work: {
		day: "Laying it out from the top… registration, the big moment, the close. Done.",
		money: "Using the usual split for this kind of event. Rounded to real vendor quotes.",
		source: "One plate per guest, chairs for most, some water. Should cover it.",
		list: "Working backwards from the date. Got the essentials in.",
		planB: "A backup act and extra portions. That's the main stuff.",
	},
	devilOpen: [
		"My turn. Let's see what you've broken.",
		"Second read. Same red pen.",
		"Final pass. Prove me wrong.",
	],
	clean: "I have nothing left to complain about. Which, frankly, annoys me.",
	revise: {
		day: "Fair. Re-sequenced, breaks back in, buffers between everything, trimmed to fit the window.",
		money: "Rebalanced. Food funded per head, a reserve set aside, the rest scaled to fit.",
		source: "Added a ten-percent buffer, chairs for everyone, helpers and bins.",
		list: "Added what I missed and pulled the late ones forward as urgent.",
		planB: "Rain, power, medical, late arrivals — all covered now.",
	},
}

function changeSummary(card, before, after, brief) {
	if (card === "money") {
		const sb = before.reduce((a, l) => a + l.amount, 0), sa = after.reduce((a, l) => a + l.amount, 0)
		return `Total ${money(sb, brief.currency)} → ${money(sa, brief.currency)}`
	}
	if (card === "day") return `${before.length} → ${after.length} segments, ends ${before.at(-1)?.end || "?"} → ${after.at(-1)?.end || "?"}`
	if (card === "source") return `${before.length} → ${after.length} line items`
	if (card === "list") return `${before.length} → ${after.length} tasks`
	return `${before.length} → ${after.length} contingencies`
}

const HOUSE_FIX = {
	day: (p, b) => fixRunOfShow(p.runOfShow, b),
	money: (p, b) => fixBudget(p.budget, b),
	source: (p, b) => fixQuantities(p.quantities, b),
	list: (p, b) => fixChecklist(p.checklist, b),
	planB: (p, b, notes) => fixPlanB(p.planB, b, notes),
}

const HOUSE_DRAFT = { day: draftRunOfShow, money: draftBudget, source: draftQuantities, list: draftChecklist, planB: draftPlanB }

// ————————————————————————————— the table read

export async function rehearse(raw, emit) {
	const brief = normalizeBrief(raw)
	let live = geminiLive()
	const beat = ms => sleep(live ? Math.round(ms * 0.6) : ms)
	emit({ type: "mode", mode: live ? "gemini" : "house", model: live ? MODEL : null, brief })

	const plan = { id: uid("r"), createdAt: new Date().toISOString(), brief, title: titleFor(brief), runOfShow: [], budget: [], quantities: [], checklist: [], planB: [] }
	let opening = LINES.open(brief)
	// Fire the model calls early so the dealing theatre covers their latency
	const draftCall = live ? liveDraftAll(brief).catch(err => (console.warn("[workhorse] batch fell back:", err.message), null)) : null
	emit({ type: "speak", agent: "mastermind", text: opening })
	emit({ type: "title", title: plan.title })
	await beat(900)

	for (const c of CARDS) {
		emit({ type: "card_dealt", card: { id: c.id, title: c.title, ask: c.ask }, from: "mastermind", to: "workhorse" })
		emit({ type: "speak", agent: "mastermind", text: LINES.deal[c.id] })
		await sleep(live ? 450 : 550)
	}

	let drafts = null
	if (draftCall) {
		emit({ type: "working", card: "day" })
		drafts = await withChatter(draftCall, emit, "workhorse", CHATTER.workhorse)
		if (drafts?.title) {
			plan.title = drafts.title
			emit({ type: "title", title: plan.title })
			if (drafts.line) emit({ type: "speak", agent: "mastermind", text: drafts.line })
		}
		if (!drafts) emit({ type: "mode", mode: "house", model: null, brief, note: "Gemini stalled — the Workhorse finished from the house playbook" })
	}
	for (const c of CARDS) {
		emit({ type: "working", card: c.id })
		const got = drafts?.[c.id]
		const data = got?.data || HOUSE_DRAFT[c.id](brief)
		plan[c.key] = data
		await sleep(live ? 450 : 700)
		emit({ type: "speak", agent: "workhorse", text: got?.say || LINES.work[c.id] })
		emit({ type: "card_done", card: c.id, data: clone(data), source: got?.data ? "gemini" : "house" })
		await sleep(350)
	}

	const redLog = []
	let fixedCount = 0
	let passes = 0
	for (let pass = 1; pass <= 3; pass++) {
		passes = pass
		emit({ type: "pass", n: pass, of: 3 })
		emit({ type: "speak", agent: "devil", text: LINES.devilOpen[pass - 1] })
		await beat(800)
		let notes = redPen(plan)
		if (live && pass === 1 && geminiLive()) {
			try {
				notes = notes.concat(await withChatter(liveReview(plan), emit, "devil", CHATTER.devil))
			} catch (err) {
				console.warn("[devil] review fell back:", err.message)
			}
		}
		notes = notes.map(n => ({ ...n, id: uid("n"), pass }))
		for (const n of notes) {
			emit({ type: "note", note: n })
			redLog.push(n)
			await beat(n.severity === "nitpick" ? 250 : 520)
		}
		const back = notes.filter(n => n.severity !== "nitpick" && !n.unfixable)
		if (!back.length) {
			emit({ type: "speak", agent: "devil", text: notes.length ? "Only nitpicks left. I'll allow it." : LINES.clean })
			break
		}
		const cards = [...new Set(back.map(n => n.card))]
		emit({ type: "speak", agent: "devil", text: `${back.length} problem${back.length > 1 ? "s" : ""} worth fixing. ${cards.length} card${cards.length > 1 ? "s go" : " goes"} back.` })
		await beat(500)
		let revisions = null
		if (live && pass < 3 && geminiLive()) {
			const byCard = Object.fromEntries(cards.map(id => [id, back.filter(n => n.card === id)]))
			for (const card of cards) emit({ type: "returned", card, notes: byCard[card].map(n => n.id) })
			revisions = await withChatter(liveRevise(plan, byCard).catch(err => (console.warn("[workhorse] revise fell back:", err.message), null)), emit, "workhorse", CHATTER.revise)
		}
		for (const card of cards) {
			const c = CARDS.find(x => x.id === card)
			const cardNotes = back.filter(n => n.card === card)
			if (!revisions) emit({ type: "returned", card, notes: cardNotes.map(n => n.id) })
			await beat(650)
			const before = clone(plan[c.key])
			const got = revisions?.[card]
			// The house repairs run as a safety net over any revision
			let after = HOUSE_FIX[card]({ ...plan, [c.key]: got?.data || before }, brief, cardNotes)
			if (card === "source") after = withQty(after, brief.guests)
			plan[c.key] = after
			fixedCount += cardNotes.length
			for (const n of cardNotes) n.resolved = true
			emit({ type: "speak", agent: "workhorse", text: got?.say || LINES.revise[card] })
			emit({ type: "revised", card, before, after: clone(after), summary: changeSummary(card, before, after, brief), resolved: cardNotes.map(n => n.id) })
			await beat(600)
		}
	}

	const remaining = redPen(plan)
	for (const n of redLog) if (!n.resolved && !remaining.some(r => r.stamp === n.stamp)) n.resolved = true
	const g = grade(remaining, fixedCount)
	let verdict = verdictFor(g, remaining, fixedCount, passes)
	emit({ type: "speak", agent: "mastermind", text: verdict })
	emit({ type: "signoff", grade: g, verdict, passes, fixedCount })
	await beat(400)
	const playbook = { ...plan, grade: g, verdict, passes, redLog, remaining, mode: live ? "gemini" : "house" }
	emit({ type: "playbook", playbook })
	return playbook
}

function verdictFor(g, remaining, fixed, passes) {
	if (g.score >= 92) return `Signed off. ${fixed} problems caught and fixed in ${passes} pass${passes > 1 ? "es" : ""} — this plan is ready to use.`
	if (g.score >= 78) return `Signed off with notes. ${fixed} fixes made; ${remaining.length} thing${remaining.length > 1 ? "s" : ""} to keep an eye on.`
	return `Usable, but tight. ${fixed} fixes made — read the red pen before you spend a rupee.`
}

// ————————————————————————————— stress tests

export const SCENARIOS = {
	rain: { label: "Rain on the day", line: "It's pouring at 9 AM. What happens to your plan?" },
	crowd: { label: "+30% guests", line: "Thirty percent more people just showed up. Count again." },
	cut: { label: "Budget cut 20%", line: "Finance just took a fifth of your money. Live with it." },
	late: { label: "Chief guest 1 hr late", line: "The chief guest is an hour late. The room is waiting." },
}

export async function stressTest(playbook, scenario, emit) {
	const sc = SCENARIOS[scenario]
	if (!sc) throw new Error("Unknown scenario")
	const plan = clone(playbook)
	const brief = (plan.brief = normalizeBrief(plan.brief))
	const cur = brief.currency
	const beat = ms => sleep(ms)
	emit({ type: "pass", n: 1, of: 1, scenario })
	emit({ type: "speak", agent: "devil", text: sc.line })
	await beat(700)
	const events = []
	const changed = new Set()

	if (scenario === "rain") {
		const outdoor = brief.setting !== "indoor"
		if (outdoor) {
			const reserve = plan.budget.find(l => l.category === "reserve")
			const cost = roundMoney(brief.budget * 0.06, cur)
			const take = Math.min(cost, reserve ? reserve.amount : 0)
			if (reserve) reserve.amount -= take
			plan.budget.push({ id: uid("b"), label: "Canopies & rain cover", category: "logistics", amount: cost, locked: false, note: "Stress test: rain" })
			changed.add("money")
			const idx = Math.min(1, plan.runOfShow.length - 1)
			plan.runOfShow.splice(idx + 1, 0, { id: uid("s"), start: plan.runOfShow[idx].end, end: toHHMM(toMinutes(plan.runOfShow[idx].end) + 20), title: "Move under cover", kind: "core", anchor: false, note: "Volunteers shift seating + sound" })
			plan.runOfShow = fixRunOfShow(plan.runOfShow, brief, { keepOrder: true })
			changed.add("day")
			events.push({ card: "money", severity: "blocker", stamp: "SOAKED", title: `Outdoor ${brief.typeLabel.toLowerCase()} in the rain needs cover — ${money(cost, cur)} for canopies, ${money(take, cur)} of it from the reserve.`, fix: "Canopies booked; 20-minute move under cover added to the day." })
		} else {
			events.push({ card: "source", severity: "concern", stamp: "WET FLOORS", title: "Indoors, but guests arrive soaked — slippery entrance, wet umbrellas everywhere.", fix: "Umbrella stand, floor mats and a mop crew at the door." })
			plan.quantities.push({ id: uid("q"), item: "Floor mats & umbrella bags", unit: "pcs", perHead: 0.3, fixed: 4, note: "Stress test: rain" })
			plan.quantities = withQty(plan.quantities, brief.guests)
			changed.add("source")
		}
		plan.planB = plan.planB.filter(p => !/rain/i.test(p.risk))
		plan.planB.unshift({ id: uid("p"), risk: "Rain on the day", response: outdoor ? "Canopies up by T-3h; call it at 8 AM; move seating in 20 minutes; announce on WhatsApp" : "Mats, umbrella stand and a mop crew at the entrance; delay start 10 minutes", owner: "Logistics" })
		changed.add("planB")
		plan.checklist.push(checklistItem("Check the weather forecast and make the rain call", "Lead", 1, brief.date, { added: true }))
		changed.add("list")
	}

	if (scenario === "crowd") {
		const extra = Math.ceil(brief.guests * 0.3)
		brief.guests += extra
		events.push({ card: "source", severity: "blocker", stamp: `+${extra} HEADS`, title: `${brief.guests} guests now. Every quantity is short.`, fix: "Recount food, water, chairs and helpers." })
		plan.quantities = fixQuantities(withQty(plan.quantities, brief.guests), brief)
		changed.add("source")
		const before = plan.budget.reduce((a, l) => a + l.amount, 0)
		plan.budget = fixBudget(plan.budget, brief)
		events.push({ card: "money", severity: "concern", stamp: "SAME MONEY, MORE MOUTHS", title: `Food per head drops with ${extra} extra guests on a fixed ${money(brief.budget, cur)}.`, fix: "Food line rebalanced per head; decor and merch trimmed." })
		if (before !== plan.budget.reduce((a, l) => a + l.amount, 0) || true) changed.add("money")
		plan.checklist.push(checklistItem(`Tell the caterer: +${extra} guests`, "Hospitality", 2, brief.date, { added: true }))
		changed.add("list")
		plan.planB.push({ id: uid("p"), risk: "Overcrowding at the entrance", response: "Open a second registration desk; volunteers manage the queue", owner: "Volunteers" })
		changed.add("planB")
	}

	if (scenario === "cut") {
		const old = brief.budget
		brief.budget = roundMoney(old * 0.8, cur)
		events.push({ card: "money", severity: "blocker", stamp: `−${money(old - brief.budget, cur)}`, title: `Budget is now ${money(brief.budget, cur)}. The lines still add up to ${money(plan.budget.reduce((a, l) => a + l.amount, 0), cur)}.`, fix: "Cut decor, merch and marketing first; protect food and safety." })
		for (const l of plan.budget) if (/decor|merch|marketing|media|prizes/.test(l.category)) l.amount = roundMoney(l.amount * 0.6, cur)
		plan.budget = fixBudget(plan.budget, brief)
		changed.add("money")
		plan.planB.push({ id: uid("p"), risk: "Further budget squeeze", response: "Pre-agreed cut list: merch → decor upgrades → printed material. Food and safety are untouchable.", owner: "Finance" })
		changed.add("planB")
	}

	if (scenario === "late") {
		const list = [...plan.runOfShow]
		const ai = list.findIndex(s => s.anchor)
		const at = ai >= 0 ? ai : Math.min(1, list.length - 1)
		const anchor = list[at]
		let delay = 0, j = at + 1
		while (j < list.length && delay < 60 && list[j].kind === "core" && !list[j].anchor) {
			delay += toMinutes(list[j].end) - toMinutes(list[j].start)
			j++
		}
		list.splice(at, 1)
		list.splice(j - 1, 0, { ...anchor, note: "Moved: chief guest arrives an hour late" })
		events.push({ card: "day", severity: "blocker", stamp: "LATE +60 MIN", title: `"${anchor.title}" can't start at ${anchor.start}.`, fix: j - 1 > at ? `Pulled the next segment forward; "${anchor.title}" now follows it.` : "Shifted the moment later and compressed the rest." })
		plan.runOfShow = fixRunOfShow(list, brief, { keepOrder: true })
		changed.add("day")
		plan.planB.push({ id: uid("p"), risk: "Chief guest delayed again", response: "MC holds a 10-minute filler (quiz, video, crowd game); a senior host can open on their behalf", owner: "Lead" })
		changed.add("planB")
	}

	for (const e of events) {
		const n = { ...e, id: uid("n"), pass: "stress", scenario }
		emit({ type: "note", note: n })
		plan.redLog = [...(plan.redLog || []), { ...n, resolved: true }]
		await beat(600)
	}
	emit({ type: "speak", agent: "workhorse", text: "Adjusting. Give me a second." })
	await beat(500)
	for (const card of changed) {
		const c = CARDS.find(x => x.id === card)
		emit({ type: "revised", card, before: clone(playbook[c.key]), after: clone(plan[c.key]), summary: changeSummary(card, playbook[c.key], plan[c.key], brief) })
		await beat(350)
	}
	// Re-run the whole red pen over the stressed plan, repairing anything still broken
	for (const [card, check] of Object.entries(CHECKS)) {
		const notes = check(plan).filter(n => n.severity !== "nitpick" && !n.unfixable)
		if (notes.length) {
			const c = CARDS.find(x => x.id === card)
			plan[c.key] = HOUSE_FIX[card](plan, brief, notes)
		}
	}
	for (const i of plan.checklist) i.group = groupFor(i.due, brief.date)
	const remaining = redPen(plan)
	const g = grade(remaining, (playbook.grade?.fixedCount || 0) + events.length)
	const verdict = `Survived "${sc.label}". ${events.length} change${events.length > 1 ? "s" : ""} made; readiness ${g.letter}.`
	emit({ type: "speak", agent: "mastermind", text: verdict })
	const out = { ...plan, grade: g, remaining, verdict, stress: [...(playbook.stress || []), { scenario, label: sc.label, at: new Date().toISOString(), notes: events.map(e => e.title) }] }
	emit({ type: "playbook", playbook: out })
	return out
}
