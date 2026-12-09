// Show Runner: the Devil's Advocate re-times the rest of the day when the room runs late

import { toMinutes, toHHMM, pretty } from "./clock.mjs"

const FIXED = /chief|keynote|cake|prize|award|ceremony|inaugurat|lamp|vows|valedictory|closing/i
const MIN_SHARE = 0.6 // flexible segments may shrink to 60% of their length
const MIN_LEN = 10

function isFixed(s) {
	return Boolean(s.anchor) || FIXED.test(s.title || "")
}

// segments: full run of show; from: index of the segment running now; late: minutes behind
export function retime(segments, brief, from = 0, late = 10) {
	const list = segments.map(s => ({ ...s, s: toMinutes(s.start), e: toMinutes(s.end) }))
	const endWindow = toMinutes(brief?.endTime) ?? list.at(-1)?.e ?? 0
	const notes = []
	const idx = Math.max(0, Math.min(list.length - 1, Number(from) || 0))
	const lateBy = Math.max(0, Math.round(Number(late) || 0))

	const before = list.slice(idx).map(({ s, e, ...rest }) => rest)
	// the current segment overruns by `lateBy`
	const cur = list[idx]
	cur.e += lateBy
	let cursor = cur.e
	let needed = lateBy

	const rest = list.slice(idx + 1)
	// 1. soak up changeover gaps first (keep 5 min between segments)
	let gapAbsorbed = 0
	let prevEnd = list[idx].e - lateBy
	for (const seg of rest) {
		seg.gap = Math.max(0, seg.s - prevEnd)
		prevEnd = seg.e
	}
	for (const seg of rest) {
		if (needed <= 0) break
		const spare = Math.max(0, seg.gap - 5)
		const take = Math.min(spare, needed)
		seg.gap -= take
		needed -= take
		gapAbsorbed += take
	}
	if (gapAbsorbed) notes.push(`Soaked up ${gapAbsorbed} min from changeovers (kept 5 min between segments).`)

	// 2. would we still overrun the window? trim flexible segments, shortest-impact first
	const lastEnd = () => {
		let c = cursor
		for (const seg of rest) c += seg.gap + (seg.e - seg.s)
		return c
	}
	let overflow = Math.max(0, lastEnd() - endWindow)
	const trims = []
	if (overflow > 0) {
		const flex = rest.filter(s => !isFixed(s)).sort((a, b) => (b.e - b.s) - (a.e - a.s))
		for (const seg of flex) {
			if (overflow <= 0) break
			const len = seg.e - seg.s
			const floor = Math.max(MIN_LEN, Math.ceil(len * MIN_SHARE))
			const cut = Math.min(len - floor, overflow)
			if (cut <= 0) continue
			seg.e -= cut
			overflow -= cut
			trims.push(`${seg.title} −${cut} min`)
		}
		if (trims.length) notes.push(`Trimmed flexible segments: ${trims.join(", ")}.`)
	}

	// 3. lay the rest of the day back down
	for (const seg of rest) {
		const len = seg.e - seg.s
		seg.s = cursor + seg.gap
		seg.e = seg.s + len
		cursor = seg.e
	}
	const finish = rest.length ? rest.at(-1).e : cur.e
	const fits = finish <= endWindow
	const fixedKept = rest.filter(isFixed).map(s => s.title)
	if (fixedKept.length) notes.push(`Never cut: ${fixedKept.join(", ")} — kept at full length.`)
	if (!fits) notes.push(`Still ${finish - endWindow} min past ${pretty(toHHMM(endWindow))}. Ask the venue for an extension now, or drop one flexible segment.`)
	else notes.push(`Back inside the window — last segment ends ${pretty(toHHMM(finish))}.`)

	const after = list.slice(idx).map(({ s, e, gap, ...r }) => ({ ...r, start: toHHMM(s), end: toHHMM(e) }))
	const runOfShow = [...segments.slice(0, idx), ...after]
	const headline = lateBy === 0
		? "Nothing to fix — you're on time."
		: fits
			? `${lateBy} min late, absorbed. The day still ends on time.`
			: `${lateBy} min late is more than the day can hide.`
	return { from: idx, late: lateBy, before, after, runOfShow, notes, fits, finish: toHHMM(finish), headline }
}
