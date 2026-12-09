<script>
	import { clock, toMin, duration } from "../lib/format.js"

	let { segments = [], brief } = $props()

	const sorted = $derived([...segments].sort((a, b) => toMin(a.start) - toMin(b.start)))
	const clashes = $derived(sorted.filter((s, i) => i > 0 && toMin(s.start) < toMin(sorted[i - 1].end)).length)
	const fits = $derived(sorted.length && toMin(sorted[0].start) >= toMin(brief.startTime) && toMin(sorted[sorted.length - 1].end) <= toMin(brief.endTime))
	const span = $derived(Math.max(1, toMin(brief.endTime) - toMin(brief.startTime)))
	const KIND = { core: "Programme", break: "Break", meal: "Meal" }
</script>

<div class="badges">
	<span class="badge" class:bad={clashes}>{clashes ? `${clashes} clash${clashes > 1 ? "es" : ""}` : "Clash-free"} {clashes ? "✕" : "✓"}</span>
	<span class="badge" class:bad={!fits}>{fits ? "Fits the window" : "Spills over"} {fits ? "✓" : "✕"}</span>
	<span class="badge plain">{sorted.length} segments · {duration(span)}</span>
</div>

<div class="ribbon" aria-hidden="true">
	{#each sorted as s}
		<span class="r {s.kind}" style="left:{((toMin(s.start) - toMin(brief.startTime)) / span) * 100}%; width:{((toMin(s.end) - toMin(s.start)) / span) * 100}%" title={s.title}></span>
	{/each}
</div>
<div class="ends mono"><span>{clock(brief.startTime)}</span><span>{clock(brief.endTime)}</span></div>

<ol class="timeline">
	{#each sorted as s, i (s.id || i)}
		{@const len = toMin(s.end) - toMin(s.start)}
		{@const gap = i < sorted.length - 1 ? toMin(sorted[i + 1].start) - toMin(s.end) : 0}
		<li class={s.kind} style="--h:{Math.max(64, Math.min(150, len * 1.1))}px; --i:{i}">
			<div class="time mono">
				<span>{clock(s.start)}</span>
				<span class="dur">{duration(len)}</span>
			</div>
			<div class="rail"><span class="knot"></span></div>
			<div class="seg">
				<p class="kind">{KIND[s.kind] || "Programme"}{s.anchor ? " · the big moment" : ""}</p>
				<h4>{s.title}</h4>
				{#if s.note}<p class="note">{s.note}</p>{/if}
			</div>
		</li>
		{#if gap > 0}
			<li class="gap"><div class="time"></div><div class="rail dashed"></div><p class="buf hand">{gap} min buffer</p></li>
		{/if}
	{/each}
</ol>

<style>
	.badges {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin-bottom: 22px;
	}

	.badge {
		font-family: var(--mono);
		font-size: 12px;
		padding: 6px 12px;
		border-radius: 999px;
		background: var(--sage);
		color: var(--workhorse);
	}

	.badge.bad {
		background: var(--blush);
		color: var(--devil);
	}

	.badge.plain {
		background: var(--paper-2);
		color: var(--ink-2);
	}

	.ribbon {
		position: relative;
		height: 18px;
		border-radius: 9px;
		background: var(--paper-2);
		overflow: hidden;
	}

	.r {
		position: absolute;
		top: 0;
		bottom: 0;
		background: var(--mastermind);
		border-right: 2px solid var(--paper);
	}

	.r.break { background: var(--mustard); }
	.r.meal { background: var(--workhorse); }

	.ends {
		display: flex;
		justify-content: space-between;
		font-size: 11px;
		color: var(--ink-3);
		margin: 6px 0 26px;
	}

	.timeline {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	li {
		display: grid;
		grid-template-columns: 92px 28px 1fr;
		min-height: var(--h);
	}

	li.gap {
		min-height: 30px;
	}

	.time {
		display: grid;
		align-content: start;
		font-size: 13px;
		padding-top: 2px;
	}

	.dur {
		color: var(--ink-3);
		font-size: 11px;
	}

	.rail {
		position: relative;
		display: flex;
		justify-content: center;
	}

	.rail::before {
		content: "";
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2px;
		background: var(--ink);
	}

	.rail.dashed::before {
		background: repeating-linear-gradient(var(--ink-3) 0 4px, transparent 4px 8px);
	}

	.knot {
		position: relative;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--paper);
		border: 2.5px solid var(--mastermind);
		margin-top: 4px;
	}

	.break .knot { border-color: var(--mustard); }
	.meal .knot { border-color: var(--workhorse); background: var(--workhorse); }

	.seg {
		padding: 0 0 18px 14px;
	}

	.kind {
		font-family: var(--mono);
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--ink-3);
	}

	.seg h4 {
		font-size: 28px;
		margin: 2px 0 4px;
	}

	.break .seg h4, .meal .seg h4 {
		font-style: italic;
	}

	.note {
		font-size: 14px;
		color: var(--ink-2);
	}

	.buf {
		font-size: 19px;
		color: var(--ink-3);
		padding-left: 14px;
		align-self: center;
	}
</style>
