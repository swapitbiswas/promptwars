import { money, clock, longDate } from "./format.js"

function download(name, text, type) {
	const blob = new Blob([text], { type })
	const a = document.createElement("a")
	a.href = URL.createObjectURL(blob)
	a.download = name
	document.body.appendChild(a)
	a.click()
	a.remove()
	setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

const slug = s => String(s || "event").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

export function toMarkdown(pb) {
	const b = pb.brief
	const cur = b.currency
	const lines = []
	lines.push(`# ${pb.title}`, "")
	lines.push(`*${b.typeLabel} · ${longDate(b.date)} · ${clock(b.startTime)}–${clock(b.endTime)}${b.city ? ` · ${b.city}` : ""}*`, "")
	lines.push(`**Guests:** ${b.guests} · **Budget:** ${money(b.budget, cur)} · **Readiness:** ${pb.grade?.letter}`, "")
	lines.push(`> ${pb.verdict}`, "")
	lines.push("## Run of show", "")
	for (const s of pb.runOfShow) lines.push(`- **${clock(s.start)} – ${clock(s.end)}** ${s.title}${s.note ? ` — ${s.note}` : ""}`)
	lines.push("", "## Budget", "", "| Line | Amount |", "|---|---:|")
	for (const l of pb.budget) lines.push(`| ${l.label} | ${money(l.amount, cur)} |`)
	lines.push(`| **Total** | **${money(pb.budget.reduce((a, l) => a + l.amount, 0), cur)}** |`, "")
	lines.push("## Quantities", "")
	for (const q of pb.quantities) lines.push(`- ${q.item}: **${q.qty} ${q.unit}**${q.note ? ` (${q.note})` : ""}`)
	lines.push("", "## Checklist", "")
	const groups = ["Weeks before", "Week of", "Day before", "On the day", "After"]
	for (const g of groups) {
		const items = pb.checklist.filter(i => i.group === g)
		if (!items.length) continue
		lines.push(`### ${g}`)
		for (const i of items) lines.push(`- [ ] ${i.title} — *${i.owner}, due ${i.due}*`)
		lines.push("")
	}
	lines.push("## Plan B", "")
	for (const p of pb.planB) lines.push(`- **${p.risk}:** ${p.response} (${p.owner})`)
	lines.push("", "## Caught by the Devil's Advocate", "")
	for (const n of pb.redLog || []) lines.push(`- [${n.severity}] ${n.stamp} — ${n.title}${n.resolved ? " ✔ fixed" : ""}`)
	lines.push("", "_Rehearsed by Mastermind, Workhorse & Devil's Advocate._")
	return lines.join("\n")
}

export function downloadMarkdown(pb) {
	download(`${slug(pb.title)}-playbook.md`, toMarkdown(pb), "text/markdown")
}

function icsDate(iso, hhmm) {
	return iso.replace(/-/g, "") + "T" + hhmm.replace(":", "") + "00"
}

function esc(s) {
	return String(s || "").replace(/[\\,;]/g, m => "\\" + m).replace(/\n/g, "\\n")
}

export function downloadIcs(pb) {
	const b = pb.brief
	const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "")
	const ev = []
	ev.push(["BEGIN:VEVENT", `UID:${pb.id}-main@rehearsal`, `DTSTAMP:${stamp}`, `DTSTART:${icsDate(b.date, b.startTime)}`, `DTEND:${icsDate(b.date, b.endTime)}`, `SUMMARY:${esc(pb.title)}`, `DESCRIPTION:${esc(pb.runOfShow.map(s => `${s.start} ${s.title}`).join("\n"))}`, b.city ? `LOCATION:${esc(b.city)}` : "", "END:VEVENT"].filter(Boolean).join("\r\n"))
	for (const i of pb.checklist) {
		if (i.due === b.date) continue
		ev.push(["BEGIN:VEVENT", `UID:${i.id}@rehearsal`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${i.due.replace(/-/g, "")}`, `SUMMARY:${esc(`[${i.owner}] ${i.title}`)}`, "END:VEVENT"].join("\r\n"))
	}
	const cal = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Rehearsal//Event Playbook//EN", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].join("\r\n")
	download(`${slug(pb.title)}.ics`, cal, "text/calendar")
}
