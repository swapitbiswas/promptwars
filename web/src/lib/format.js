export const SYMBOL = { INR: "₹", USD: "$", EUR: "€" }

export function money(n, cur = "INR") {
	const v = Math.round(Number(n) || 0)
	return (SYMBOL[cur] || "") + v.toLocaleString(cur === "INR" ? "en-IN" : "en-US")
}

export function compactMoney(n, cur = "INR") {
	const v = Number(n) || 0
	const s = SYMBOL[cur] || ""
	if (cur === "INR") {
		if (v >= 1e7) return `${s}${(v / 1e7).toFixed(v % 1e7 ? 1 : 0)} Cr`
		if (v >= 1e5) return `${s}${(v / 1e5).toFixed(v % 1e5 ? 1 : 0)} L`
		if (v >= 1e3) return `${s}${Math.round(v / 1e3)}k`
		return s + v
	}
	if (v >= 1e6) return `${s}${(v / 1e6).toFixed(1)}M`
	if (v >= 1e3) return `${s}${(v / 1e3).toFixed(v % 1e3 ? 1 : 0)}k`
	return s + v
}

export function toMin(hhmm) {
	const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "")
	return m ? Number(m[1]) * 60 + Number(m[2]) : 0
}

export function clock(hhmm) {
	const t = toMin(hhmm)
	const h = Math.floor(t / 60) % 24
	const m = t % 60
	const ap = h >= 12 ? "PM" : "AM"
	return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${ap}`
}

export function longDate(iso) {
	if (!iso) return ""
	const [y, m, d] = iso.split("-").map(Number)
	return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
}

export function shortDate(iso) {
	if (!iso) return ""
	const [y, m, d] = iso.split("-").map(Number)
	return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}

export function isoToday(offset = 0) {
	const d = new Date()
	d.setDate(d.getDate() + offset)
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function nextWeekday(day) {
	const d = new Date()
	const add = (day - d.getDay() + 7) % 7 || 7
	return isoToday(add)
}

export function duration(mins) {
	const h = Math.floor(mins / 60)
	const m = mins % 60
	return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`
}

export const AGENTS = {
	mastermind: { name: "Mastermind", role: "breaks it down & assigns", color: "var(--mastermind)" },
	workhorse: { name: "Workhorse", role: "does every step", color: "var(--workhorse)" },
	devil: { name: "Devil's Advocate", role: "finds what's wrong", color: "var(--devil)" },
}

export const CARD_META = {
	day: { n: "01", title: "Shape the day", key: "runOfShow" },
	money: { n: "02", title: "Split the money", key: "budget" },
	source: { n: "03", title: "Book & source", key: "quantities" },
	list: { n: "04", title: "Make the list", key: "checklist" },
	planB: { n: "05", title: "Plan B", key: "planB" },
}

export function preview(card, data, cur) {
	if (!data || !data.length) return ""
	if (card === "day") return `${data.length} segments · ${clock(data[0].start)} → ${clock(data[data.length - 1].end)}`
	if (card === "money") return `${data.length} lines · ${money(data.reduce((a, l) => a + (Number(l.amount) || 0), 0), cur)}`
	if (card === "source") {
		const food = data.find(q => /food|plate|portion/i.test(q.item))
		const water = data.find(q => /water/i.test(q.item))
		return [food && `${food.qty} plates`, water && `${water.qty} L water`, `${data.length} items`].filter(Boolean).join(" · ")
	}
	if (card === "list") return `${data.length} tasks · ${new Set(data.map(i => i.owner)).size} owners`
	return `${data.length} contingencies`
}
