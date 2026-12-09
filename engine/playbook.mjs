// The house playbook: event templates, the Workhorse's naive first drafts,
// and the deterministic repairs it falls back on when sent back.

import { toMinutes, toHHMM, addDays, groupFor, todayISO, daysBetween, uid } from "./clock.mjs"

export const RATES = { INR: 1, USD: 85, EUR: 92 }
export const SYMBOL = { INR: "₹", USD: "$", EUR: "€" }

export function fromInr(amount, currency) {
	return amount / (RATES[currency] || 1)
}

export function money(amount, currency) {
	const sym = SYMBOL[currency] || ""
	const n = Math.round(Number(amount) || 0)
	return sym + n.toLocaleString(currency === "INR" ? "en-IN" : "en-US")
}

export function roundMoney(amount, currency) {
	const step = currency === "INR" ? 10 : 1
	return Math.max(0, Math.round(amount / step) * step)
}

const MUST = {
	permission: { title: "Get written permission from the venue / authorities", owner: "Lead", days: 30, kw: ["permission", "noc"] },
	venue: { title: "Book the venue and pay the deposit", owner: "Lead", days: 28, kw: ["venue"] },
	caterer: { title: "Confirm final headcount with the caterer", owner: "Hospitality", days: 3, kw: ["caterer", "headcount"] },
	firstAid: { title: "Set up a first-aid kit and an on-call medic", owner: "Volunteers", days: 1, kw: ["first-aid", "first aid", "medic"] },
	soundCheck: { title: "Run a full sound check and mic test", owner: "Tech", days: 0, kw: ["sound check", "mic test"] },
	security: { title: "Brief security and volunteers on entry and exits", owner: "Volunteers", days: 1, kw: ["security"] },
	cleanup: { title: "Clean-up crew and waste segregation", owner: "Volunteers", days: 0, kw: ["clean-up", "clean up", "cleanup"] },
	thanks: { title: "Send thank-you notes to guests, sponsors and helpers", owner: "Comms", days: -2, kw: ["thank"] },
	invites: { title: "Send the invitations", owner: "Comms", days: 21, kw: ["invit"] },
	rsvp: { title: "Chase RSVPs and lock the guest list", owner: "Comms", days: 7, kw: ["rsvp", "guest list"] },
	wifi: { title: "Test Wi-Fi, projector and power points", owner: "Tech", days: 1, kw: ["wi-fi", "wifi", "projector"] },
	feedback: { title: "Send a feedback form", owner: "Comms", days: -1, kw: ["feedback"] },
	speakers: { title: "Confirm speakers and collect their slides", owner: "Lead", days: 7, kw: ["speaker"] },
	cake: { title: "Order the cake (flavour, size, message)", owner: "Hospitality", days: 4, kw: ["cake"] },
	photo: { title: "Book a photographer or assign a photo buddy", owner: "Comms", days: 10, kw: ["photograph", "photo buddy"] },
}

const seg = (title, min, kind = "core", extra = {}) => ({ title, min, kind, ...extra })

export const TEMPLATES = {
	fest: {
		label: "College fest",
		start: "10:00", end: "18:00",
		foodPerHead: 180, minPerHead: 350, seatRatio: 0.6,
		segments: [
			seg("Gates open & registration", 45),
			seg("Inauguration & lamp lighting", 30, "core", { anchor: true, note: "Chief guest on stage" }),
			seg("Competitions — round one", 90),
			seg("Lunch break", 45, "meal"),
			seg("Cultural performances", 90),
			seg("Tea & stall break", 20, "break"),
			seg("Competition finals", 60),
			seg("Prize distribution", 30, "core", { anchor: true }),
			seg("Closing DJ set", 45),
		],
		split: [
			["Stage, sound & lights", 25, "production"],
			["Food & refreshments", 22, "food"],
			["Decor & branding", 12, "decor"],
			["Prizes & certificates", 14, "prizes"],
			["Marketing & printing", 8, "marketing"],
			["Security & volunteers", 7, "people"],
			["Logistics & transport", 6, "logistics"],
			["Merch & goodies", 6, "merch"],
		],
		must: ["permission", "venue", "firstAid", "soundCheck", "security", "cleanup", "thanks", "caterer"],
		tasks: [
			["Lock the poster and social media calendar", "Comms", 21],
			["Open online registrations", "Comms", 20],
			["Confirm judges for every competition", "Lead", 14],
			["Collect sponsor payments", "Finance", 12],
			["Order trophies and certificates", "Finance", 10],
			["Print schedules, maps and signage", "Comms", 4],
			["Share the volunteer roster and shifts", "Volunteers", 3],
			["Charge walkie-talkies and power banks", "Tech", 1],
			["Settle vendor bills and close the books", "Finance", -3],
		],
		extras: [["Entry wristbands", "pcs", 1.05, 0]],
	},
	workshop: {
		label: "Workshop",
		start: "10:00", end: "16:00",
		foodPerHead: 250, minPerHead: 450, seatRatio: 1,
		segments: [
			seg("Registration & coffee", 30),
			seg("Welcome & introductions", 20, "core", { anchor: true, note: "Host + lead instructor" }),
			seg("Session one — the fundamentals", 75),
			seg("Lunch", 45, "meal"),
			seg("Session two — hands-on lab", 90),
			seg("Tea break", 15, "break"),
			seg("Show & tell demos", 40),
			seg("Wrap-up & certificates", 20),
		],
		split: [
			["Venue & AV", 30, "venue"],
			["Food & refreshments", 25, "food"],
			["Instructor honorarium", 20, "people"],
			["Kits & materials", 12, "materials"],
			["Printing & certificates", 6, "marketing"],
			["Promotion", 7, "marketing"],
		],
		must: ["venue", "wifi", "caterer", "firstAid", "speakers", "cleanup", "feedback", "thanks"],
		tasks: [
			["Publish the registration page", "Comms", 18],
			["Finalise the session outline", "Lead", 14],
			["Order kits and handouts", "Logistics", 9],
			["Send joining instructions to attendees", "Comms", 3],
			["Print name badges and certificates", "Comms", 2],
			["Arrange extension boards at every table", "Tech", 1],
			["Share slides and resources with attendees", "Comms", -1],
		],
		extras: [["Name badges", "pcs", 1.05, 2], ["Workshop kits", "kits", 1.05, 0], ["Extension boards", "pcs", 1 / 6, 1]],
	},
	birthday: {
		label: "Birthday party",
		start: "18:00", end: "22:00",
		foodPerHead: 450, minPerHead: 700, seatRatio: 0.8,
		segments: [
			seg("Guests arrive & welcome drinks", 30),
			seg("Games & icebreakers", 40),
			seg("Cake cutting", 20, "core", { anchor: true, note: "The big moment — phones out" }),
			seg("Dinner", 60, "meal"),
			seg("Music & dancing", 60),
			seg("Return gifts & goodbyes", 20),
		],
		split: [
			["Food & drinks", 40, "food"],
			["Cake", 10, "food2"],
			["Decor & balloons", 18, "decor"],
			["Venue", 15, "venue"],
			["Music & entertainment", 9, "production"],
			["Return gifts", 8, "merch"],
		],
		must: ["venue", "invites", "rsvp", "cake", "caterer", "cleanup", "thanks", "photo"],
		tasks: [
			["Pick the theme and colour palette", "Lead", 20],
			["Build the party playlist", "Tech", 5],
			["Buy decorations and balloons", "Logistics", 4],
			["Pack the return gifts", "Hospitality", 2],
			["Decorate the venue", "Volunteers", 0],
		],
		extras: [["Cake", "kg", 1 / 8, 0.5], ["Return gifts", "pcs", 1.05, 0], ["Balloons", "pcs", 2, 20]],
	},
	wedding: {
		label: "Wedding",
		start: "16:00", end: "23:00",
		foodPerHead: 900, minPerHead: 1800, seatRatio: 0.9,
		segments: [
			seg("Guest arrival & welcome", 45),
			seg("Procession", 45),
			seg("Ceremony", 90, "core", { anchor: true, note: "Officiant + families" }),
			seg("Family photographs", 45),
			seg("Dinner", 75, "meal"),
			seg("Dance floor opens", 90),
			seg("Send-off", 30),
		],
		split: [
			["Catering", 38, "food"],
			["Venue", 22, "venue"],
			["Decor & flowers", 15, "decor"],
			["Photo & video", 10, "media"],
			["Music & DJ", 7, "production"],
			["Attire & styling", 8, "people"],
		],
		must: ["venue", "permission", "invites", "rsvp", "caterer", "photo", "firstAid", "soundCheck", "cleanup", "thanks"],
		tasks: [
			["Shortlist and lock the decorator", "Lead", 45],
			["Finalise the menu tasting", "Hospitality", 20],
			["Arrange guest transport and parking", "Logistics", 10],
			["Plan the seating chart", "Hospitality", 5],
			["Prepare cash envelopes for vendors", "Finance", 1],
		],
		extras: [["Plates & cutlery sets", "sets", 1.2, 0], ["Welcome drinks", "glasses", 1.5, 0]],
	},
	meetup: {
		label: "Community meetup",
		start: "18:00", end: "21:00",
		foodPerHead: 150, minPerHead: 250, seatRatio: 0.8,
		segments: [
			seg("Doors & check-in", 30),
			seg("Opening talk", 20, "core", { anchor: true }),
			seg("Lightning talks", 45),
			seg("Snacks break", 20, "break"),
			seg("Panel & open AMA", 40),
			seg("Networking", 45),
		],
		split: [
			["Snacks & drinks", 40, "food"],
			["Venue", 25, "venue"],
			["Swag & stickers", 15, "merch"],
			["AV & streaming", 12, "production"],
			["Promotion", 8, "marketing"],
		],
		must: ["venue", "speakers", "rsvp", "wifi", "cleanup", "feedback", "thanks"],
		tasks: [
			["Publish the event page", "Comms", 14],
			["Line up lightning talk speakers", "Lead", 10],
			["Order stickers and swag", "Logistics", 7],
			["Post a reminder the day before", "Comms", 1],
			["Upload talk recordings", "Tech", -3],
		],
		extras: [["Name stickers", "pcs", 1.1, 0]],
	},
	conference: {
		label: "Conference",
		start: "09:00", end: "18:00",
		foodPerHead: 500, minPerHead: 1200, seatRatio: 1,
		segments: [
			seg("Registration & breakfast", 60),
			seg("Opening keynote", 45, "core", { anchor: true, note: "Chief guest / keynote speaker" }),
			seg("Track talks — block A", 120),
			seg("Lunch & expo", 60, "meal"),
			seg("Track talks — block B", 105),
			seg("Coffee break", 20, "break"),
			seg("Closing panel", 45),
			seg("Awards & close", 30),
		],
		split: [
			["Venue & halls", 28, "venue"],
			["Catering", 24, "food"],
			["AV & production", 16, "production"],
			["Speaker travel & stay", 12, "people"],
			["Badges, print & signage", 7, "marketing"],
			["Marketing", 8, "marketing2"],
			["Swag bags", 5, "merch"],
		],
		must: ["venue", "permission", "speakers", "wifi", "caterer", "firstAid", "soundCheck", "security", "cleanup", "feedback", "thanks"],
		tasks: [
			["Open the call for speakers", "Lead", 45],
			["Launch ticketing", "Comms", 35],
			["Book speaker travel and hotels", "Logistics", 20],
			["Print badges and lanyards", "Comms", 3],
			["Run a full rehearsal of the keynote", "Tech", 1],
			["Publish slides and recordings", "Comms", -5],
		],
		extras: [["Badges & lanyards", "sets", 1.05, 5], ["Swag bags", "bags", 1.0, 5]],
	},
	custom: {
		label: "Event",
		start: "10:00", end: "14:00",
		foodPerHead: 250, minPerHead: 500, seatRatio: 0.9,
		segments: [
			seg("Arrival & welcome", 30),
			seg("Opening", 20, "core", { anchor: true }),
			seg("Main programme", 90),
			seg("Break & refreshments", 30, "break"),
			seg("Activities", 60),
			seg("Closing", 20),
		],
		split: [
			["Venue", 28, "venue"],
			["Food & refreshments", 30, "food"],
			["Decor", 14, "decor"],
			["AV & music", 14, "production"],
			["Printing & promotion", 8, "marketing"],
			["Supplies", 6, "materials"],
		],
		must: ["venue", "invites", "caterer", "firstAid", "cleanup", "thanks"],
		tasks: [
			["Fix the agenda and hosts", "Lead", 14],
			["Buy supplies", "Logistics", 4],
			["Share directions and parking info", "Comms", 2],
		],
		extras: [],
	},
}

export function templateFor(type) {
	return TEMPLATES[type] || TEMPLATES.custom
}

export function windowOf(brief) {
	const tpl = templateFor(brief.type)
	const start = toMinutes(brief.startTime) ?? toMinutes(tpl.start)
	let end = toMinutes(brief.endTime) ?? toMinutes(tpl.end)
	if (end <= start) end = start + (toMinutes(tpl.end) - toMinutes(tpl.start))
	return { start, end }
}

export function mustHavesFor(brief) {
	const tpl = templateFor(brief.type)
	return tpl.must.map(k => ({ key: k, ...MUST[k] }))
}

// ————————————————————————————— first drafts (deliberately naive)

export function draftRunOfShow(brief) {
	const tpl = templateFor(brief.type)
	const { start } = windowOf(brief)
	let cursor = start
	const out = []
	// Naive: skips the short breaks, no buffers, squeezes the third item in early
	tpl.segments.filter(s => s.kind !== "break").forEach((s, i) => {
		let begin = cursor
		if (i === 2) begin = cursor - 15
		out.push({ id: uid("s"), start: toHHMM(begin), end: toHHMM(begin + s.min), title: s.title, kind: s.kind, anchor: !!s.anchor, note: s.note || "" })
		cursor = begin + s.min
	})
	return out
}

export function draftBudget(brief) {
	const tpl = templateFor(brief.type)
	const total = Number(brief.budget) || 0
	// Naive: generic percentages, rounded *up* to vendor quotes, no reserve
	return tpl.split.map(([label, pct, category]) => ({
		id: uid("b"), label, category, amount: roundMoney(total * pct / 100 * 1.08, brief.currency), locked: false,
	}))
}

export function quantitySpec(brief, careful) {
	const tpl = templateFor(brief.type)
	const outdoor = brief.setting === "outdoor" || brief.setting === "hybrid"
	const { start, end } = windowOf(brief)
	const long = end - start > 240
	const base = [
		["Food portions", "plates", careful ? 1.1 : 1, 0, careful ? "10% buffer for walk-ins and seconds" : ""],
		["Drinking water", "litres", careful ? (outdoor || long ? 1.5 : 1) : 0.75, careful ? 10 : 0, careful ? "Higher for long or outdoor days" : ""],
		["Chairs", "chairs", careful ? Math.max(tpl.seatRatio, 1) * 1.05 : tpl.seatRatio * 0.85, 0, careful ? "Everyone can sit at least once" : ""],
	]
	if (careful) {
		base.push(["Volunteers / helpers", "people", 1 / 25, 2, "One per 25 guests, plus two floaters"])
		base.push(["Dustbins (wet + dry)", "bins", 1 / 30, 2, "Segregated pairs"])
		base.push(["First-aid kits", "kits", 1 / 150, 1, ""])
	}
	for (const [item, unit, per, fixed] of tpl.extras) base.push([item, unit, per, fixed, ""])
	return base.map(([item, unit, perHead, fixed, note]) => ({ id: uid("q"), item, unit, perHead, fixed, note }))
}

export function withQty(list, guests) {
	return list.map(q => ({ ...q, qty: Math.ceil((q.perHead || 0) * guests + (q.fixed || 0)) }))
}

export function draftQuantities(brief) {
	return withQty(quantitySpec(brief, false), Number(brief.guests) || 0)
}

export function draftChecklist(brief) {
	const tpl = templateFor(brief.type)
	const must = mustHavesFor(brief)
	// Naive: forgets the first-aid, clean-up and thank-you items
	const forgotten = new Set(["firstAid", "cleanup", "thanks"])
	const rows = []
	for (const m of must) if (!forgotten.has(m.key)) rows.push([m.title, m.owner, m.days])
	for (const t of tpl.tasks) rows.push(t)
	for (const want of mustList(brief)) rows.push([`Arrange ${want}`, "Lead", 10])
	return rows.map(([title, owner, days]) => checklistItem(title, owner, days, brief.date))
}

export function checklistItem(title, owner, daysBefore, eventIso, extra = {}) {
	const due = addDays(eventIso, -daysBefore)
	return { id: uid("c"), title, owner, due, group: groupFor(due, eventIso), done: false, ...extra }
}

function mustList(brief) {
	return String(brief.mustHaves || "").split(/,|;|\n| and /i).map(s => s.trim()).filter(s => s.length > 2).slice(0, 8)
}

export function draftPlanB(brief) {
	return [
		{ id: uid("p"), risk: "A performer or speaker cancels", response: "Keep a backup act on call", owner: "Lead" },
		{ id: uid("p"), risk: "More guests than expected", response: "Ask the caterer about extra portions", owner: "Hospitality" },
	]
}

// ————————————————————————————— repairs the Workhorse applies when sent back

export function fixRunOfShow(segments, brief, { keepOrder = false } = {}) {
	const tpl = templateFor(brief.type)
	const { start, end } = windowOf(brief)
	const windowLen = end - start
	let list = [...segments]
		.map(s => ({ ...s, min: Math.max(10, (toMinutes(s.end) ?? 0) - (toMinutes(s.start) ?? 0) || s.min || 30) }))
	if (!keepOrder) list.sort((a, b) => (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0))
	// We lay buffers in ourselves, so drop short "buffer"/"transition" filler segments
	list = list.filter(s => !(/buffer|transition|changeover/i.test(s.title) && s.min <= 20 && !s.anchor))
	// The sort can't recover the original intent of an item squeezed in early, so keep template order where titles match
	const order = tpl.segments.map(s => s.title)
	if (!keepOrder) list.sort((a, b) => {
		const ia = order.indexOf(a.title), ib = order.indexOf(b.title)
		if (ia >= 0 && ib >= 0) return ia - ib
		return (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0)
	})
	// Restore the breaks that were skipped
	const hasRest = list.some(s => s.kind === "break" || s.kind === "meal")
	if (windowLen > 180) {
		for (const t of tpl.segments.filter(s => s.kind === "break")) {
			if (!list.some(s => s.title === t.title)) {
				const at = order.indexOf(t.title)
				const after = list.findIndex(s => order.indexOf(s.title) > at)
				const item = { id: uid("s"), title: t.title, kind: "break", min: t.min, note: "Breather — restored by the Workhorse" }
				if (after < 0) list.push(item)
				else list.splice(after, 0, item)
			}
		}
		if (!hasRest && !list.some(s => s.kind === "break")) {
			list.splice(Math.floor(list.length / 2), 0, { id: uid("s"), title: "Breather", kind: "break", min: 15, note: "" })
		}
	}
	let buffer = 10
	const total = () => list.reduce((a, s) => a + s.min, 0) + buffer * (list.length - 1)
	if (total() > windowLen) {
		const flex = list.filter(s => !s.anchor && s.kind === "core")
		const fixed = list.filter(s => !flex.includes(s)).reduce((a, s) => a + s.min, 0)
		const room = windowLen - fixed - buffer * (list.length - 1)
		const flexSum = flex.reduce((a, s) => a + s.min, 0)
		if (flexSum > 0) {
			const k = Math.max(0.3, room / flexSum)
			for (const s of flex) s.min = Math.max(15, Math.floor((s.min * k) / 5) * 5)
		}
	}
	if (total() > windowLen) buffer = 5
	if (total() > windowLen) {
		for (const s of list) if (s.kind === "break" || s.kind === "meal") s.min = Math.max(15, s.min - 15)
	}
	if (total() > windowLen) buffer = 0
	let cursor = start
	const out = list.map((s, i) => {
		const item = { id: s.id || uid("s"), start: toHHMM(cursor), end: toHHMM(cursor + s.min), title: s.title, kind: s.kind || "core", anchor: !!s.anchor, note: s.note || "" }
		cursor += s.min + (i < list.length - 1 ? buffer : 0)
		return item
	})
	// Last resort: clip whatever still spills past the end
	const last = out[out.length - 1]
	if (last && toMinutes(last.end) > end) last.end = toHHMM(end)
	return out
}

export function fixBudget(lines, brief) {
	const tpl = templateFor(brief.type)
	const cur = brief.currency
	const total = Number(brief.budget) || 0
	const guests = Number(brief.guests) || 0
	let list = lines.map(l => ({ ...l, amount: Number(l.amount) || 0 }))
	let reserve = list.find(l => l.category === "reserve")
	if (!reserve) {
		reserve = { id: uid("b"), label: "Reserve fund", category: "reserve", amount: 0, locked: false, note: "For the surprises nobody plans" }
		list.push(reserve)
	}
	reserve.amount = roundMoney(total * 0.08, cur)
	let food = list.find(l => l.category === "food")
	if (!food) {
		food = { id: uid("b"), label: "Food & refreshments", category: "food", amount: 0, locked: false }
		list.unshift(food)
	}
	const needFood = roundMoney(fromInr(tpl.foodPerHead, cur) * guests, cur)
	const foodCap = roundMoney(total * 0.55, cur)
	if (food.amount < needFood) food.amount = Math.min(needFood, foodCap)
	const others = list.filter(l => l !== food && l !== reserve)
	const locked = others.filter(l => l.locked)
	const free = others.filter(l => !l.locked)
	const room = total - food.amount - reserve.amount - locked.reduce((a, l) => a + l.amount, 0)
	const freeSum = free.reduce((a, l) => a + l.amount, 0)
	if (freeSum > room || freeSum < room * 0.85) {
		const k = freeSum > 0 ? Math.max(0, room) / freeSum : 0
		for (const l of free) l.amount = roundMoney(l.amount * k, cur)
	}
	// Mop up rounding drift into the reserve, never above the total
	const sum = list.reduce((a, l) => a + l.amount, 0)
	reserve.amount = Math.max(0, reserve.amount + (total - sum))
	return list
}

const KINDS = [
	["Food portions", /food|plate|meal|portion|buffet|dinner|lunch|snack/i],
	["Drinking water", /water/i],
	["Chairs", /chair|seat/i],
	["Volunteers / helpers", /volunteer|helper|staff|crew/i],
	["Dustbins (wet + dry)", /dustbin|bin\b|bins\b|waste/i],
	["First-aid kits", /first[- ]aid|medical/i],
]

export function fixQuantities(list, brief) {
	const guests = Number(brief.guests) || 0
	const careful = quantitySpec(brief, true)
	const out = list.map(q => ({ ...q }))
	for (const [name, re] of KINDS) {
		const want = careful.find(c => c.item === name)
		if (!want) continue
		const wantQty = Math.ceil(want.perHead * guests + want.fixed)
		const matches = out.filter(q => re.test(q.item) && !/jar|can|bottle/i.test(q.unit || ""))
		const have = matches.reduce((a, q) => a + Math.ceil((q.perHead || 0) * guests + (q.fixed || 0)), 0)
		if (!matches.length) out.push({ ...want, note: want.note || "Added by the red pen" })
		else if (have < wantQty) {
			const main = matches[0]
			main.perHead = Math.max(main.perHead || 0, want.perHead)
			main.fixed = Math.max(main.fixed || 0, want.fixed)
			main.note = want.note || main.note
		}
	}
	return withQty(out, guests)
}

export function fixChecklist(items, brief) {
	const today = todayISO()
	const eventIso = brief.date
	const list = items.map(i => ({ ...i }))
	for (const m of mustHavesFor(brief)) {
		const hit = list.some(i => m.kw.some(k => i.title.toLowerCase().includes(k)))
		if (!hit) list.push(checklistItem(m.title, m.owner, m.days, eventIso, { added: true }))
	}
	for (const want of mustList(brief)) {
		const words = want.toLowerCase().split(/\s+/).filter(w => w.length > 3)
		const hay = JSON.stringify(list).toLowerCase()
		if (words.length && !words.some(w => hay.includes(w))) list.push(checklistItem(`Arrange ${want}`, "Lead", 7, eventIso, { added: true }))
	}
	const eventAhead = daysBetween(today, eventIso) >= 0
	for (const i of list) {
		if (eventAhead && i.due < today && i.due <= eventIso) {
			i.was = i.due
			i.due = today
			i.title = i.title.replace(/^(Urgent: )?/, "Urgent: ")
		}
		i.group = groupFor(i.due, eventIso)
	}
	return list.sort((a, b) => a.due.localeCompare(b.due))
}

export function fixPlanB(items, brief, notes = []) {
	const list = items.map(i => ({ ...i }))
	const has = kw => list.some(i => (i.risk + " " + i.response).toLowerCase().includes(kw))
	const outdoor = brief.setting === "outdoor" || brief.setting === "hybrid"
	if (outdoor && !has("rain")) list.push({ id: uid("p"), risk: "Rain on the day", response: "Book a covered fallback space or canopies 7 days out; move seating under cover in 20 minutes", owner: "Logistics" })
	if (!has("power")) list.push({ id: uid("p"), risk: "Power cut", response: "Generator or UPS for sound, lights and the registration desk", owner: "Tech" })
	if (!has("medical") && !has("injur")) list.push({ id: uid("p"), risk: "Medical emergency", response: "Named first-aider on the floor, nearest hospital route printed at the desk", owner: "Volunteers" })
	if (!has("late") && !has("delay")) list.push({ id: uid("p"), risk: "Key guest running late", response: "Swap the next flexible segment forward; MC keeps a 10-minute filler ready", owner: "Lead" })
	for (const n of notes) {
		if (n.planB && !has(n.planB.risk.toLowerCase().slice(0, 8))) list.push({ id: uid("p"), ...n.planB })
	}
	return list
}
