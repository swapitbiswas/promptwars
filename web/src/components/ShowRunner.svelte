<script>
	import { onMount } from "svelte"
	import { fade, fly, scale } from "svelte/transition"
	import { clock, toMin } from "../lib/format.js"

	let { playbook = $bindable(), onClose } = $props()

	const b = $derived(playbook.brief)
	const segs = $derived(playbook.runOfShow)
	const dayStart = $derived(toMin(segs[0]?.start || b.startTime))
	const dayEnd = $derived(Math.max(toMin(b.endTime), toMin(segs.at(-1)?.end || b.endTime)))

	const isToday = () => {
		const d = new Date()
		const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
		return iso === b.date
	}
	const realMin = () => {
		const d = new Date()
		return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60
	}

	let live = $state(isToday())
	let simMin = $state(toMin(playbook.runOfShow[0]?.start || "09:00"))
	let speed = $state(30) // show-minutes per real second in rehearsal mode
	let playing = $state(true)
	let banked = $state(0)
	let skipped = $state({})
	let fix = $state(null)
	let busy = $state(false)
	let realNow = $state(realMin())

	const now = $derived(live ? realNow : simMin)
	const idx = $derived.by(() => {
		const i = segs.findIndex(s => now >= toMin(s.start) && now < toMin(s.end))
		return i
	})
	const nextIdx = $derived.by(() => {
		const i = segs.findIndex(s => toMin(s.start) > now)
		return i
	})
	const cur = $derived(idx >= 0 ? segs[idx] : null)
	const next = $derived(nextIdx >= 0 ? segs[nextIdx] : null)
	const leftInSeg = $derived(cur ? toMin(cur.end) - now : 0)
	const toNext = $derived(next ? toMin(next.start) - now : 0)
	const segPct = $derived(cur ? Math.min(100, ((now - toMin(cur.start)) / Math.max(1, toMin(cur.end) - toMin(cur.start))) * 100) : 0)
	const dayPct = $derived(Math.max(0, Math.min(100, ((now - dayStart) / Math.max(1, dayEnd - dayStart)) * 100)))
	const phase = $derived(now < dayStart ? "before" : now >= dayEnd ? "after" : cur ? "on" : "gap")

	const OWNERS = [
		[/regist|check-in|arrival|welcome drinks/i, "Front desk lead"],
		[/lunch|dinner|breakfast|meal|tea|coffee|snack|food|buffet/i, "Hospitality lead"],
		[/keynote|chief|inaugurat|ceremony|speech|welcome|address/i, "Host / emcee"],
		[/music|band|dj|perform|cultural|act|dance|show/i, "Stage & sound"],
		[/prize|award|certificate/i, "Host + prizes desk"],
		[/cake|gift/i, "Family lead"],
		[/game|activity|workshop|hands-on|session|talk|track|panel|competition|round|quiz|hackathon|final/i, "Session moderator"],
		[/break|breather|changeover/i, "Floor manager"],
		[/close|wrap|clean|thank/i, "Logistics lead"],
	]
	const owner = s => (OWNERS.find(([re]) => re.test(s?.title || "")) || [null, "Stage manager"])[1]

	const mmss = mins => {
		const t = Math.max(0, Math.round(mins * 60))
		const h = Math.floor(t / 3600)
		const m = Math.floor((t % 3600) / 60)
		const s = t % 60
		return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`
	}
	const hhmm = mins => {
		const t = ((Math.floor(mins) % 1440) + 1440) % 1440
		return clock(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`)
	}

	onMount(() => {
		let last = performance.now()
		let raf
		const tick = t => {
			const dt = (t - last) / 1000
			last = t
			if (!live && playing && !fix) simMin = Math.min(dayEnd + 5, simMin + (dt * speed) / 60)
			realNow = realMin()
			raf = requestAnimationFrame(tick)
		}
		raf = requestAnimationFrame(tick)
		const key = e => {
			if (e.target.closest?.("input, textarea")) return
			if (e.key === "Escape") {
				if (fix) fix = null
				else onClose?.()
			}
			if (e.key === " ") {
				e.preventDefault()
				advance()
			}
		}
		window.addEventListener("keydown", key)
		document.body.style.overflow = "hidden"
		return () => {
			cancelAnimationFrame(raf)
			window.removeEventListener("keydown", key)
			document.body.style.overflow = ""
		}
	})

	function jumpTo(i) {
		live = false
		simMin = toMin(segs[i].start) + 0.01
	}

	function advance() {
		if (nextIdx < 0) return
		live = false
		simMin = toMin(segs[nextIdx].start) + 0.01
	}

	function doneEarly() {
		if (!cur) return advance()
		banked += Math.max(0, Math.round(leftInSeg))
		advance()
	}

	function skip() {
		if (!cur) return advance()
		skipped = { ...skipped, [cur.id]: true }
		banked += Math.max(0, Math.round(leftInSeg))
		advance()
	}

	async function runLate(mins) {
		if (busy) return
		const from = idx >= 0 ? idx : Math.max(0, nextIdx - 1)
		const owed = Math.max(0, mins - banked)
		busy = true
		try {
			const res = await fetch("/api/retime", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ runOfShow: $state.snapshot(segs), brief: $state.snapshot(b), from, late: owed }),
			})
			const out = await res.json()
			if (!res.ok) throw new Error(out.error || "Re-time failed")
			fix = { ...out, asked: mins, usedBank: Math.min(mins, banked) }
		} catch (err) {
			fix = { error: err.message }
		} finally {
			busy = false
		}
	}

	function apply() {
		if (!fix?.runOfShow) return (fix = null)
		banked = Math.max(0, banked - fix.usedBank)
		playbook.runOfShow = fix.runOfShow
		fix = null
	}
</script>

<div class="runner" transition:fade={{ duration: 300 }} role="dialog" aria-label="Show runner">
	<header>
		<div class="brand">
			<span class="dot" class:live={phase === "on"}></span>
			<span class="kicker">Show runner · {playbook.title}</span>
		</div>
		<div class="clockbox">
			<span class="mono k">{live ? "Live clock" : "Rehearsal clock"}</span>
			<span class="big mono">{hhmm(now)}</span>
		</div>
		<div class="mode">
			<button class="chip" class:on={!live} onclick={() => (live = false)}>Rehearse it</button>
			<button class="chip" class:on={live} onclick={() => (live = true)} title={isToday() ? "" : "Event isn't today — live clock shows real time"}>Live</button>
			<button class="x" onclick={onClose} aria-label="Exit show runner">✕</button>
		</div>
	</header>

	<div class="track" aria-hidden="true">
		{#each segs as s, i (s.id)}
			<button
				class="tk {s.kind}"
				class:past={toMin(s.end) <= now}
				class:now={i === idx}
				class:skip={skipped[s.id]}
				style="left:{((toMin(s.start) - dayStart) / (dayEnd - dayStart)) * 100}%; width:{((toMin(s.end) - toMin(s.start)) / (dayEnd - dayStart)) * 100}%"
				onclick={() => jumpTo(i)}
				title="{clock(s.start)} {s.title}"
			></button>
		{/each}
		<span class="needle" style="left:{dayPct}%"></span>
	</div>

	<main>
		<section class="cue">
			{#key cur?.id || phase}
				<div in:fly={{ y: 40, duration: 600 }}>
					{#if phase === "on" && cur}
						<p class="kicker red">Now · {clock(cur.start)} – {clock(cur.end)}{cur.anchor ? " · fixed moment" : ""}</p>
						<h1>{cur.title}</h1>
						{#if cur.note}<p class="note serif italic">{cur.note}</p>{/if}
						<div class="bar"><span style="width:{segPct}%"></span></div>
						<div class="meta">
							<div><span class="kicker">Time left</span><span class="mono v" class:warn={leftInSeg < 5}>{mmss(leftInSeg)}</span></div>
							<div><span class="kicker">On duty</span><span class="serif v sm">{owner(cur)}</span></div>
							<div><span class="kicker">Banked</span><span class="mono v">{banked} min</span></div>
						</div>
					{:else if phase === "before"}
						<p class="kicker red">Doors open at {clock(segs[0].start)}</p>
						<h1>Places, everyone.</h1>
						<p class="note serif italic">First up in {mmss(toNext)}: {next?.title}</p>
					{:else if phase === "gap"}
						<p class="kicker red">Changeover</p>
						<h1>Reset the room.</h1>
						<p class="note serif italic">{next?.title} starts in {mmss(toNext)}.</p>
					{:else}
						<p class="kicker red">That's a wrap</p>
						<h1>Curtain down.</h1>
						<p class="note serif italic">Thank the crew. Then the clean-up list.</p>
					{/if}
				</div>
			{/key}
		</section>

		<aside class="side">
			<div class="nextup paper-card">
				<p class="kicker">Next up {next ? `· in ${mmss(toNext)}` : ""}</p>
				{#if next}
					{#key next.id}
						<h3 in:fly={{ x: 30, duration: 400 }}>{next.title}</h3>
					{/key}
					<p class="mono s">{clock(next.start)} – {clock(next.end)} · {owner(next)}</p>
				{:else}
					<h3>Nothing — last segment.</h3>
				{/if}
			</div>

			<div class="late paper-card">
				<p class="kicker">Running late?</p>
				<p class="hand red">the Devil's Advocate will re-time the rest</p>
				<div class="row">
					{#each [10, 20, 30] as m}
						<button class="btn small ghost" disabled={busy} onclick={() => runLate(m)}>+{m} min</button>
					{/each}
				</div>
				<div class="row">
					<button class="btn small ghost" onclick={skip} disabled={!cur}>Skip segment</button>
					<button class="btn small ghost" onclick={doneEarly}>Done early</button>
				</div>
			</div>

			{#if !live}
				<div class="sim paper-card">
					<p class="kicker">Rehearsal clock</p>
					<input type="range" min={dayStart - 10} max={dayEnd + 5} step="1" bind:value={simMin} aria-label="Scrub through the day" />
					<div class="row">
						<button class="chip" onclick={() => (playing = !playing)}>{playing ? "Pause" : "Play"}</button>
						{#each [1, 30, 120] as s}
							<button class="chip" class:on={speed === s} onclick={() => (speed = s)}>{s === 1 ? "Real time" : `${s}×`}</button>
						{/each}
					</div>
				</div>
			{/if}
			<p class="keys mono">space = next segment · esc = exit</p>
		</aside>
	</main>

	{#if fix}
		<div class="fix" transition:fade={{ duration: 200 }}>
			<div class="fixcard" in:scale={{ start: 0.94, duration: 350 }}>
				{#if fix.error}
					<p class="serif">Couldn't re-time: {fix.error}</p>
					<button class="btn small" onclick={() => (fix = null)}>Close</button>
				{:else}
					<p class="kicker red">Devil's Advocate · re-timed</p>
					<h2>{fix.headline}</h2>
					{#if fix.usedBank}<p class="hand green">used {fix.usedBank} banked min first</p>{/if}
					<ol class="diff">
						{#each fix.after as s, i (s.id)}
							{@const was = fix.before[i]}
							{@const moved = was && (was.start !== s.start || was.end !== s.end)}
							<li in:fly={{ x: -20, delay: i * 70, duration: 350 }} class:moved>
								<span class="t">{s.title}</span>
								{#if moved}<span class="old mono">{clock(was.start)}–{clock(was.end)}</span>{/if}
								<span class="new mono">{clock(s.start)}–{clock(s.end)}</span>
							</li>
						{/each}
					</ol>
					<ul class="notes">
						{#each fix.notes as n}<li>{n}</li>{/each}
					</ul>
					<div class="row">
						<button class="btn" onclick={apply}>Apply to the run of show</button>
						<button class="btn ghost" onclick={() => (fix = null)}>Discard</button>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.runner {
		position: fixed;
		inset: 0;
		z-index: 90;
		background: var(--ink);
		color: var(--paper);
		display: grid;
		grid-template-rows: auto auto 1fr;
		padding: 22px 34px 26px;
		overflow: auto;
	}

	header {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 20px;
	}

	.kicker {
		color: rgba(245, 239, 228, 0.6);
	}

	.red {
		color: #ff7a63;
	}

	.green {
		color: #7fd1a8;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: rgba(245, 239, 228, 0.3);
	}

	.dot.live {
		background: #ff5a43;
		box-shadow: 0 0 0 0 rgba(255, 90, 67, 0.6);
		animation: pulse 1.6s infinite;
	}

	@keyframes pulse {
		to { box-shadow: 0 0 0 12px rgba(255, 90, 67, 0); }
	}

	.clockbox {
		text-align: center;
		display: grid;
	}

	.clockbox .k {
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		opacity: 0.6;
	}

	.big {
		font-size: 34px;
		letter-spacing: 0.02em;
	}

	.mode {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		align-items: center;
	}

	.chip {
		background: transparent;
		color: var(--paper);
		border-color: rgba(245, 239, 228, 0.3);
	}

	.chip.on {
		background: var(--paper);
		color: var(--ink);
	}

	.x {
		background: none;
		border: 1px solid rgba(245, 239, 228, 0.3);
		color: var(--paper);
		width: 36px;
		height: 36px;
		border-radius: 50%;
		cursor: pointer;
		margin-left: 6px;
	}

	.track {
		position: relative;
		height: 26px;
		margin: 22px 0 6px;
		border-radius: 6px;
		background: rgba(245, 239, 228, 0.06);
	}

	.tk {
		position: absolute;
		top: 4px;
		bottom: 4px;
		border: 0;
		padding: 0;
		border-radius: 4px;
		background: rgba(245, 239, 228, 0.28);
		cursor: pointer;
		transition: background 0.3s, transform 0.3s;
	}

	.tk.meal { background: rgba(127, 209, 168, 0.45); }
	.tk.break { background: rgba(217, 162, 27, 0.45); }
	.tk.past { opacity: 0.35; }
	.tk.now { background: #ff7a63; transform: scaleY(1.35); }
	.tk.skip { background: repeating-linear-gradient(45deg, transparent 0 4px, rgba(245, 239, 228, 0.3) 4px 6px); }

	.needle {
		position: absolute;
		top: -6px;
		bottom: -6px;
		width: 2px;
		background: var(--paper);
		transform: translateX(-1px);
		transition: left 0.2s linear;
	}

	main {
		display: grid;
		grid-template-columns: 1fr 360px;
		gap: 40px;
		align-items: center;
		min-height: 0;
	}

	.cue h1 {
		font-size: clamp(56px, 8.5vw, 140px);
		line-height: 0.92;
		font-style: italic;
		letter-spacing: -0.03em;
		margin: 14px 0 14px;
		color: var(--paper);
	}

	.note {
		font-size: 26px;
		color: rgba(245, 239, 228, 0.75);
	}

	.bar {
		height: 6px;
		border-radius: 3px;
		background: rgba(245, 239, 228, 0.12);
		margin: 28px 0 22px;
		max-width: 760px;
		overflow: hidden;
	}

	.bar span {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, var(--mustard), #ff7a63);
		transition: width 0.25s linear;
	}

	.meta {
		display: flex;
		gap: 44px;
		flex-wrap: wrap;
	}

	.meta div {
		display: grid;
		gap: 4px;
	}

	.v {
		font-size: 40px;
		line-height: 1;
	}

	.v.sm {
		font-size: 30px;
	}

	.v.warn {
		color: #ff7a63;
	}

	.side {
		display: grid;
		gap: 14px;
	}

	.side .paper-card {
		background: rgba(245, 239, 228, 0.06);
		border: 1px solid rgba(245, 239, 228, 0.12);
		box-shadow: none;
		padding: 16px 18px;
		border-radius: 14px;
		color: var(--paper);
	}

	.nextup h3 {
		font-size: 32px;
		margin: 6px 0;
	}

	.s {
		font-size: 12px;
		opacity: 0.7;
	}

	.hand {
		font-family: var(--hand);
		font-size: 22px;
		line-height: 1.1;
		margin: 2px 0 8px;
	}

	.row {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin-top: 8px;
	}

	.side .btn.ghost {
		color: var(--paper);
		border-color: rgba(245, 239, 228, 0.35);
		background: transparent;
	}

	.side .btn.ghost:hover:not(:disabled) {
		background: var(--paper);
		color: var(--ink);
	}

	input[type="range"] {
		width: 100%;
		accent-color: #ff7a63;
	}

	.keys {
		font-size: 11px;
		opacity: 0.5;
		text-align: center;
	}

	.fix {
		position: fixed;
		inset: 0;
		background: rgba(10, 9, 8, 0.6);
		backdrop-filter: blur(4px);
		display: grid;
		place-items: center;
		z-index: 95;
		padding: 20px;
	}

	.fixcard {
		background: var(--paper);
		color: var(--ink);
		border-radius: 18px;
		padding: 28px 30px;
		width: min(640px, 100%);
		max-height: 88vh;
		overflow: auto;
		box-shadow: var(--shadow-lg);
	}

	.fixcard .kicker.red {
		color: var(--devil);
	}

	.fixcard h2 {
		font-size: 38px;
		font-style: italic;
		margin: 8px 0 6px;
	}

	.fixcard .hand.green {
		color: var(--workhorse);
	}

	.diff {
		list-style: none;
		padding: 0;
		margin: 14px 0;
		border-top: 1px solid var(--rule);
	}

	.diff li {
		display: grid;
		grid-template-columns: 1fr auto auto;
		gap: 12px;
		align-items: baseline;
		padding: 8px 0;
		border-bottom: 1px solid var(--rule);
		font-size: 14px;
	}

	.diff .old {
		text-decoration: line-through;
		text-decoration-color: var(--devil);
		color: var(--ink-3);
		font-size: 12px;
	}

	.diff .new {
		font-size: 12.5px;
	}

	.diff li.moved .new {
		color: var(--workhorse);
		font-weight: 600;
	}

	.notes {
		margin: 0 0 16px;
		padding-left: 18px;
		font-size: 13.5px;
		color: var(--ink-2);
		display: grid;
		gap: 4px;
	}

	@media (max-width: 900px) {
		.runner { padding: 16px; }
		header { grid-template-columns: 1fr auto; }
		.clockbox { display: none; }
		main { grid-template-columns: 1fr; gap: 20px; }
	}
</style>
