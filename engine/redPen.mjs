// The Devil's Advocate's red pen: deterministic checks that never get tired.

import { toMinutes, pretty, todayISO, daysBetween } from "./clock.mjs"
import { templateFor, windowOf, mustHavesFor, fromInr, money } from "./playbook.mjs"

const note = (card, severity, stamp, title, fix, extra = {}) => ({ card, severity, stamp, title, fix, ...extra })

export function checkRunOfShow(plan) {
	const { brief, runOfShow } = plan
	const notes = []
	const { start, end } = windowOf(brief)
	const segs = [...runOfShow].sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
	if (!segs.length) return [note("day", "blocker", "EMPTY DAY", "There is no run of show at all.", "Draft the day segment by segment.")]
	for (let i = 1; i < segs.length; i++) {
		const prev = segs[i - 1], cur = segs[i]
		if (toMinutes(cur.start) < toMinutes(prev.end)) {
			notes.push(note("day", "blocker", `CLASH ${pretty(cur.start)}`, `"${cur.title}" starts at ${pretty(cur.start)} while "${prev.title}" runs until ${pretty(prev.end)}.`, "Re-sequence so nothing overlaps."))
		}
	}
	const last = segs[segs.length - 1]
	const over = toMinutes(last.end) - end
	if (over > 0) notes.push(note("day", "blocker", `RUNS ${over} MIN LATE`, `The day ends at ${pretty(last.end)}, ${over} minutes past your ${pretty(brief.endTime)} finish.`, "Trim flexible segments to fit the window."))
	if (toMinutes(segs[0].start) < start) notes.push(note("day", "concern", "STARTS EARLY", `"${segs[0].title}" begins before the doors open at ${pretty(brief.startTime)}.`, "Move setup to the checklist, start the show on time."))
	const rests = segs.filter(s => s.kind === "break" || s.kind === "meal")
	if (end - start > 180 && rests.length === 0) notes.push(note("day", "concern", "NO BREAKS", `${Math.round((end - start) / 60)} hours with no break — people will drift.`, "Add at least one break or meal."))
	else if (end - start > 300 && rests.length < 2) notes.push(note("day", "concern", "ONE BREAK ONLY", `A ${Math.round((end - start) / 60)}-hour day with a single break.`, "Restore a short tea break in the second half."))
	let tight = 0
	for (let i = 1; i < segs.length; i++) if (toMinutes(segs[i].start) - toMinutes(segs[i - 1].end) <= 0) tight++
	if (segs.length > 3 && tight >= segs.length - 2) notes.push(note("day", "concern", "NO BREATHING ROOM", "Every segment is back-to-back. One late mic and the whole day slides.", "Leave 5–10 minute buffers between segments."))
	return notes
}

export function checkBudget(plan) {
	const { brief, budget } = plan
	const tpl = templateFor(brief.type)
	const cur = brief.currency
	const total = Number(brief.budget) || 0
	const guests = Number(brief.guests) || 1
	const sum = budget.reduce((a, l) => a + (Number(l.amount) || 0), 0)
	const notes = []
	if (sum > total) notes.push(note("money", "blocker", `OVER BY ${money(sum - total, cur)}`, `Lines add up to ${money(sum, cur)} against a ${money(total, cur)} budget.`, "Rebalance so the total fits."))
	const reserve = budget.find(l => l.category === "reserve" || /reserve|contingen|buffer/i.test(l.label))
	if (!reserve || reserve.amount < total * 0.05) notes.push(note("money", "concern", "NO SAFETY NET", "No reserve fund. The first surprise comes out of the food.", "Hold back 5–10% as a reserve."))
	const food = budget.filter(l => /^food/.test(l.category || "") || /food|catering|snack/i.test(l.label)).reduce((a, l) => a + l.amount, 0)
	const perHead = food / guests
	const want = fromInr(tpl.foodPerHead, cur)
	const cannot = total * 0.55 < want * guests * 0.95
	if (perHead < want * 0.6) notes.push(note("money", cannot ? "concern" : "blocker", `${money(perHead, cur)}/HEAD FOR FOOD?`, `${money(perHead, cur)} per guest won't feed anyone well at a ${tpl.label.toLowerCase()}.`, `Aim for at least ${money(want, cur)} per head.`, { unfixable: cannot && perHead >= total * 0.5 / guests }))
	else if (perHead < want * 0.95) notes.push(note("money", "concern", `THIN PLATES`, `Food works out to ${money(perHead, cur)} a head; ${money(want, cur)} is the comfortable floor.`, "Shift money into food from decor or merch.", { unfixable: cannot && perHead >= total * 0.5 / guests }))
	if (sum < total * 0.85 && sum <= total) notes.push(note("money", "nitpick", `${money(total - sum, cur)} IDLE`, "Part of the budget isn't allocated to anything.", "Park it in the reserve."))
	const minTotal = fromInr(tpl.minPerHead, cur) * guests
	if (total < minTotal * 0.7) notes.push(note("money", "concern", "TIGHT BUDGET", `${money(total / guests, cur)} per guest is lean for a ${tpl.label.toLowerCase()} — the plan works, but with no frills.`, "Consider sponsors, a ticket price, or trimming the guest list.", { unfixable: true }))
	return notes
}

export function checkQuantities(plan) {
	const { brief, quantities } = plan
	const guests = Number(brief.guests) || 0
	const tpl = templateFor(brief.type)
	const notes = []
	const find = re => quantities.find(q => re.test(q.item))
	const food = find(/food|plate|meal|portion|buffet|dinner|lunch|snack|catering/i)
	if (!food || food.qty < Math.ceil(guests * 1.05)) notes.push(note("source", "concern", "SHORT ON FOOD", `${food ? food.qty : 0} portions for ${guests} guests leaves zero room for walk-ins.`, "Order 10% extra portions."))
	const water = find(/water/i)
	if (!water || water.qty < guests * 1) notes.push(note("source", "concern", "THIRSTY CROWD", `${water ? water.qty : 0} litres of water for ${guests} people.`, "Plan 1–1.5 litres per head."))
	const chairs = find(/chair|seat/i)
	if (!chairs || chairs.qty < Math.ceil(guests * tpl.seatRatio)) notes.push(note("source", "concern", "STANDING ROOM ONLY", `${chairs ? chairs.qty : 0} chairs for ${guests} guests.`, "Seat everyone who needs to sit."))
	if (guests > 40 && !find(/volunteer|helper|staff/i)) notes.push(note("source", "concern", "WHO'S ON THE DOOR?", `No helpers planned for ${guests} guests.`, "One volunteer per 25 guests."))
	return notes
}

export function checkChecklist(plan) {
	const { brief, checklist } = plan
	const notes = []
	const today = todayISO()
	for (const m of mustHavesFor(brief)) {
		const hit = checklist.some(i => m.kw.some(k => i.title.toLowerCase().includes(k)))
		if (!hit) notes.push(note("list", m.key === "venue" || m.key === "permission" ? "blocker" : "concern", `FORGOT: ${m.key === "firstAid" ? "FIRST AID" : m.key.toUpperCase()}`, `Nothing on the list covers "${m.title.toLowerCase()}".`, `Add: ${m.title}.`))
	}
	for (const want of userMustHaves(brief)) {
		const words = want.toLowerCase().split(/\s+/).filter(w => w.length > 3)
		const hay = JSON.stringify([checklist, plan.budget, plan.quantities, plan.planB]).toLowerCase()
		if (words.length && !words.some(w => hay.includes(w))) notes.push(note("list", "concern", "YOU ASKED FOR IT", `You said "${want}" is a must — it's nowhere in the plan.`, `Add a task to arrange ${want}.`))
	}
	const late = checklist.filter(i => i.due < today && daysBetween(today, brief.date) >= 0 && i.due <= brief.date)
	if (late.length) notes.push(note("list", "concern", `${late.length} ALREADY LATE`, `${late.length} task${late.length > 1 ? "s were" : " was"} due before today (e.g. "${late[0].title}").`, "Pull them forward to today and flag them urgent."))
	return notes
}

export function userMustHaves(brief) {
	return String(brief.mustHaves || "").split(/,|;|\n| and /i).map(s => s.trim()).filter(s => s.length > 2).slice(0, 8)
}

export function checkPlanB(plan) {
	const { brief, planB } = plan
	const notes = []
	const text = planB.map(p => (p.risk + " " + p.response).toLowerCase()).join(" ")
	const outdoor = brief.setting === "outdoor" || brief.setting === "hybrid"
	if (outdoor && !text.includes("rain")) notes.push(note("planB", "blocker", "NO RAIN PLAN", `It's an ${brief.setting} event with no plan for rain.`, "Name a covered fallback and who calls it."))
	if (!text.includes("power")) notes.push(note("planB", "concern", "LIGHTS OUT?", "Nothing covers a power cut — sound, lights and payments all die.", "Generator or UPS on standby."))
	if (!text.includes("medical") && !text.includes("injur")) notes.push(note("planB", "nitpick", "MEDICAL?", "No medical response named.", "Name a first-aider."))
	return notes
}

export const CHECKS = { day: checkRunOfShow, money: checkBudget, source: checkQuantities, list: checkChecklist, planB: checkPlanB }

export function redPen(plan) {
	return Object.values(CHECKS).flatMap(fn => fn(plan))
}

export function grade(notes, fixedCount) {
	let score = 100
	for (const n of notes) score -= n.severity === "blocker" ? 15 : n.severity === "concern" ? 7 : 2
	score = Math.max(40, score)
	const bands = [[97, "A+"], [92, "A"], [88, "A−"], [84, "B+"], [78, "B"], [72, "B−"], [66, "C+"]]
	const letter = (bands.find(([min]) => score >= min) || [0, "C"])[1]
	return { score, letter, fixedCount }
}
