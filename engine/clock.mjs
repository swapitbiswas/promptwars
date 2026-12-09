// Small time + date helpers shared by the trio

export function toMinutes(hhmm) {
	const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || "").trim())
	if (!m) return null
	return Number(m[1]) * 60 + Number(m[2])
}

export function toHHMM(mins) {
	const t = ((Math.round(mins) % 1440) + 1440) % 1440
	const h = Math.floor(t / 60)
	const m = t % 60
	return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

export function pretty(hhmm) {
	const mins = toMinutes(hhmm)
	if (mins == null) return hhmm
	const h = Math.floor(mins / 60) % 24
	const m = mins % 60
	const suffix = h >= 12 ? "PM" : "AM"
	const h12 = h % 12 === 0 ? 12 : h % 12
	return `${h12}:${String(m).padStart(2, "0")} ${suffix}`
}

export function todayISO() {
	const d = new Date()
	return isoOf(d)
}

export function isoOf(d) {
	const y = d.getFullYear()
	const m = String(d.getMonth() + 1).padStart(2, "0")
	const day = String(d.getDate()).padStart(2, "0")
	return `${y}-${m}-${day}`
}

export function addDays(iso, n) {
	const [y, m, d] = iso.split("-").map(Number)
	const dt = new Date(y, m - 1, d)
	dt.setDate(dt.getDate() + n)
	return isoOf(dt)
}

export function daysBetween(fromIso, toIso) {
	const [a, b, c] = fromIso.split("-").map(Number)
	const [x, y, z] = toIso.split("-").map(Number)
	const d1 = Date.UTC(a, b - 1, c)
	const d2 = Date.UTC(x, y - 1, z)
	return Math.round((d2 - d1) / 86400000)
}

export function groupFor(dueIso, eventIso) {
	const gap = daysBetween(dueIso, eventIso)
	if (gap < 0) return "After"
	if (gap === 0) return "On the day"
	if (gap === 1) return "Day before"
	if (gap <= 7) return "Week of"
	return "Weeks before"
}

export const GROUP_ORDER = ["Weeks before", "Week of", "Day before", "On the day", "After"]

export function sleep(ms) {
	return new Promise(r => setTimeout(r, ms))
}

let counter = 0
export function uid(prefix = "x") {
	counter += 1
	return `${prefix}${Date.now().toString(36).slice(-4)}${counter.toString(36)}`
}
