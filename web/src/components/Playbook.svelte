<script>
	import { onMount } from "svelte"
	import { fade, fly } from "svelte/transition"
	import RunOfShow from "./RunOfShow.svelte"
	import Money from "./Money.svelte"
	import Quantities from "./Quantities.svelte"
	import TheList from "./TheList.svelte"
	import RedPen from "./RedPen.svelte"
	import PlanB from "./PlanB.svelte"
	import TableRead from "./TableRead.svelte"
	import Portrait from "./Portrait.svelte"
	import ShowRunner from "./ShowRunner.svelte"
	import { TableRead as Run } from "../lib/rehearsal.svelte.js"
	import { money, compactMoney, clock, longDate, CARD_META } from "../lib/format.js"
	import { downloadMarkdown, downloadIcs } from "../lib/exports.js"

	let { playbook = $bindable(), onNew, onSave } = $props()

	const b = $derived(playbook.brief)
	const cur = $derived(b.currency)
	let active = $state("cover")
	let now = $state(Date.now())
	let stressRun = $state(null)
	let running = $state(false)
	let flash = $state({})
	let toast = $state("")
	let signedBudget = $state(JSON.parse(JSON.stringify(playbook.budget)))

	const SECTIONS = [
		["day", "01", "Run of show"],
		["money", "02", "The money"],
		["source", "03", "Quantities"],
		["list", "04", "The list"],
		["redpen", "05", "The red pen"],
		["planB", "06", "Plan B"],
		["stress", "07", "Stress test"],
	]

	const SCEN = [
		{ id: "rain", label: "Rain on the day", sub: "Outdoor? Wet floors?", glyph: "☂" },
		{ id: "crowd", label: "+30% guests", sub: "More mouths, same money", glyph: "⁂" },
		{ id: "cut", label: "Budget cut 20%", sub: "Finance strikes", glyph: "✂" },
		{ id: "late", label: "Chief guest 1 hr late", sub: "The room is waiting", glyph: "⧗" },
	]

	const eventAt = $derived(new Date(`${b.date}T${b.startTime}:00`).getTime())
	const countdown = $derived.by(() => {
		const ms = eventAt - now
		if (ms <= 0) return null
		const d = Math.floor(ms / 86400000)
		const h = Math.floor((ms % 86400000) / 3600000)
		const m = Math.floor((ms % 3600000) / 60000)
		const s = Math.floor((ms % 60000) / 1000)
		return { d, h, m, s }
	})
	const spend = $derived(playbook.budget.reduce((a, l) => a + l.amount, 0))
	const caught = $derived((playbook.redLog || []).length)

	onMount(() => {
		const t = setInterval(() => (now = Date.now()), 1000)
		const io = new IntersectionObserver(
			entries => {
				for (const e of entries) if (e.isIntersecting) active = e.target.id
			},
			{ rootMargin: "-40% 0px -55% 0px" },
		)
		document.querySelectorAll("[data-section]").forEach(el => io.observe(el))
		return () => {
			clearInterval(t)
			io.disconnect()
		}
	})

	function notify(msg) {
		toast = msg
		setTimeout(() => (toast = ""), 2600)
	}

	async function stress(id) {
		if (stressRun?.running) return
		const run = new Run()
		run.brief = b
		run.title = SCEN.find(s => s.id === id).label
		run.mode = "house"
		run.passOf = 1
		for (const [cid, meta] of Object.entries(CARD_META)) run.cards.push({ id: cid, ...meta, ask: "", state: "done", stamps: [], data: $state.snapshot(playbook[meta.key]), before: null, summary: "" })
		stressRun = run
		const out = await run.start("/api/stress", { playbook: $state.snapshot(playbook), scenario: id })
		if (out) {
			const touched = Object.fromEntries(run.revisions.map(r => [r.card, true]))
			setTimeout(() => {
				playbook = { ...out, revisions: [...(playbook.revisions || []), ...$state.snapshot(run.revisions).map(r => ({ ...r, pass: "stress" }))] }
				signedBudget = JSON.parse(JSON.stringify(out.budget))
				onSave?.(playbook)
				flash = touched
				setTimeout(() => (flash = {}), 2600)
			}, 900)
		}
	}

	function closeStress() {
		stressRun?.stop()
		stressRun = null
	}

	function share() {
		downloadMarkdown(playbook)
		notify("Playbook saved as Markdown")
	}
</script>

<article class="playbook">
	<!-- COVER -->
	<header class="cover" id="cover" data-section>
		<div class="mast">
			<span class="kicker">Rehearsal · The Playbook</span>
			<span class="kicker">No. {playbook.id.slice(-4).toUpperCase()} · {new Date(playbook.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</span>
		</div>
		<div class="cover-grid">
			<div>
				<p class="kicker type">{b.typeLabel}{b.city ? ` · ${b.city}` : ""} · {b.setting}</p>
				<h1 in:fly={{ y: 40, duration: 900 }}>{playbook.title}</h1>
				<p class="date serif italic">{longDate(b.date)}, {clock(b.startTime)} – {clock(b.endTime)}</p>
				<blockquote class="verdict serif">“{playbook.verdict}”<cite>— Mastermind, signing off</cite></blockquote>
			</div>
			<div class="seal-wrap">
				<div class="seal" title="Readiness grade">
					<svg viewBox="0 0 200 200" width="230" height="230" aria-hidden="true">
						<defs><path id="circ2" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" /></defs>
						<circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" stroke-width="3" />
						<circle cx="100" cy="100" r="66" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 4" />
						<text font-family="Geist Mono, monospace" font-size="12.5" letter-spacing="5" fill="currentColor"><textPath href="#circ2">READINESS · CHECKED · SIGNED OFF · READY TO USE ·</textPath></text>
					</svg>
					<span class="grade serif">{playbook.grade.letter}</span>
				</div>
				<p class="hand under">{playbook.grade.fixedCount} fixes in {playbook.passes || 1} passes</p>
			</div>
		</div>

		<div class="stats">
			<div><span class="kicker">Guests</span><span class="serif v">{b.guests}</span></div>
			<div><span class="kicker">Budget</span><span class="serif v">{compactMoney(b.budget, cur)}</span><span class="s">{money(b.budget / b.guests, cur)} / head</span></div>
			<div><span class="kicker">Segments</span><span class="serif v">{playbook.runOfShow.length}</span></div>
			<div><span class="kicker">Tasks</span><span class="serif v">{playbook.checklist.length}</span></div>
			<div><span class="kicker">Caught</span><span class="serif v red">{caught}</span></div>
			<div class="cd">
				<span class="kicker">Curtain up in</span>
				{#if countdown}
					<span class="serif v">{countdown.d}<small>d</small> {countdown.h}<small>h</small> {countdown.m}<small>m</small> <span class="sec">{String(countdown.s).padStart(2, "0")}s</span></span>
				{:else}
					<span class="serif v">Showtime</span>
				{/if}
			</div>
		</div>

		<div class="tools no-print">
			<button class="btn small" onclick={() => (running = true)}>▶ Run the show</button>
			<button class="btn small ghost" onclick={() => window.print()}>Print the playbook</button>
			<button class="btn small ghost" onclick={share}>Markdown</button>
			<button class="btn small ghost" onclick={() => (downloadIcs(playbook), notify("Calendar file downloaded"))}>Add to calendar (.ics)</button>
			<button class="btn small ghost" onclick={() => document.getElementById("stress").scrollIntoView()}>Stress-test it</button>
			<button class="btn small ghost" onclick={onNew}>New rehearsal</button>
			<span class="mode mono">{playbook.mode === "gemini" ? "● Rehearsed live on Gemini" : "● Rehearsed on the house playbook"}</span>
		</div>
	</header>

	<div class="body">
		<nav class="toc no-print" aria-label="Sections">
			<p class="kicker">Contents</p>
			{#each SECTIONS as [id, n, label]}
				<a href="#{id}" class:on={active === id}><span class="mono">{n}</span> {label}</a>
			{/each}
		</nav>

		<div class="sections">
			<section id="day" data-section class:flash={flash.day}>
				<div class="sh"><span class="mono">01</span><h2>Run of <em>show</em></h2><p>Every minute, in order, with room to breathe.</p></div>
				<RunOfShow segments={playbook.runOfShow} brief={b} />
			</section>

			<section id="money" data-section class:flash={flash.money}>
				<div class="sh"><span class="mono">02</span><h2>The <em>money</em></h2><p>{money(spend, cur)} across {playbook.budget.length} lines — food funded per head, a reserve held back.</p></div>
				<Money bind:lines={playbook.budget} brief={b} original={signedBudget} />
			</section>

			<section id="source" data-section class:flash={flash.source}>
				<div class="sh"><span class="mono">03</span><h2><em>Quantities</em></h2><p>Guest maths — drag the headcount and watch every order recount.</p></div>
				<Quantities items={playbook.quantities} brief={b} />
			</section>

			<section id="list" data-section class:flash={flash.list}>
				<div class="sh"><span class="mono">04</span><h2>The <em>list</em></h2><p>Owners and due dates, counted back from {longDate(b.date)}.</p></div>
				<TheList items={playbook.checklist} playbookId={playbook.id} />
			</section>

			<section id="redpen" data-section>
				<div class="sh"><span class="mono">05</span><h2>The red <em>pen</em></h2><p>Everything the Devil's Advocate caught — and what the Workhorse changed.</p></div>
				<RedPen notes={playbook.redLog || []} revisions={playbook.revisions || []} currency={cur} />
			</section>

			<section id="planB" data-section class:flash={flash.planB}>
				<div class="sh"><span class="mono">06</span><h2>Plan <em>B</em></h2><p>If this happens, then that. Pinned where everyone can see it.</p></div>
				<PlanB items={playbook.planB} />
			</section>

			<section id="stress" data-section class="no-print">
				<div class="sh"><span class="mono">07</span><h2>Stress <em>test</em></h2><p>Throw a bad day at the plan. The trio re-reads it live and patches what breaks.</p></div>
				<div class="scen">
					{#each SCEN as s}
						<button class="sc" onclick={() => stress(s.id)} disabled={stressRun?.running}>
							<span class="glyph serif">{s.glyph}</span>
							<span class="serif t">{s.label}</span>
							<span class="sub">{s.sub}</span>
							{#if (playbook.stress || []).some(x => x.scenario === s.id)}<span class="done hand">survived ✓</span>{/if}
						</button>
					{/each}
				</div>
				{#if (playbook.stress || []).length}
					<ul class="hist">
						{#each playbook.stress as h}
							<li><span class="mono">{new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span> <strong>{h.label}</strong> — {h.notes.join(" ")}</li>
						{/each}
					</ul>
				{/if}
			</section>

			<footer class="colophon">
				<div class="trio">
					<Portrait agent="mastermind" size={40} still /><Portrait agent="workhorse" size={40} still /><Portrait agent="devil" size={40} still />
				</div>
				<p class="serif italic">Rehearsed by Mastermind, Workhorse &amp; Devil's Advocate.</p>
			</footer>
		</div>
	</div>
</article>

{#if stressRun}
	<div class="modal no-print" transition:fade={{ duration: 250 }}>
		<div class="panel" in:fly={{ y: 40, duration: 500 }}>
			<button class="close" onclick={closeStress} aria-label="Close">✕</button>
			<TableRead run={stressRun} compact label="Stress test" onAbort={closeStress} />
			{#if !stressRun.running && stressRun.playbook}
				<div class="after" in:fly={{ y: 10 }}>
					<p class="serif italic">Patched. Readiness {stressRun.playbook.grade.letter}.</p>
					<button class="btn" onclick={closeStress}>Back to the playbook <span class="arrow">→</span></button>
				</div>
			{/if}
		</div>
	</div>
{/if}

{#if running}
	<ShowRunner bind:playbook onClose={() => ((running = false), onSave?.(playbook))} />
{/if}

{#if toast}
	<div class="toast" transition:fly={{ y: 20 }}>{toast}</div>
{/if}

<style>
	.playbook {
		max-width: 1320px;
		margin: 0 auto;
		padding: 0 28px 80px;
	}

	.cover {
		padding: 18px 0 30px;
		border-bottom: 3px double var(--ink);
	}

	.mast {
		display: flex;
		justify-content: space-between;
		border-bottom: 1.5px solid var(--ink);
		padding-bottom: 10px;
	}

	.cover-grid {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 40px;
		align-items: center;
		padding: 36px 0 28px;
	}

	.type {
		color: var(--devil);
	}

	h1 {
		font-size: clamp(64px, 10vw, 150px);
		line-height: 0.9;
		font-style: italic;
		letter-spacing: -0.03em;
		margin: 14px 0 18px;
	}

	.date {
		font-size: 28px;
		color: var(--ink-2);
	}

	.verdict {
		margin: 26px 0 0;
		font-size: 26px;
		line-height: 1.3;
		max-width: 720px;
		border-left: 3px solid var(--devil);
		padding-left: 20px;
	}

	cite {
		display: block;
		font-family: var(--sans);
		font-style: normal;
		font-size: 13px;
		color: var(--ink-3);
		margin-top: 8px;
	}

	.seal-wrap {
		display: grid;
		justify-items: center;
		gap: 4px;
	}

	.seal {
		position: relative;
		color: var(--devil);
		display: grid;
		place-items: center;
		animation: sealIn 1.2s var(--ease) both 0.3s;
	}

	.seal svg {
		animation: spin 26s linear infinite;
	}

	.grade {
		position: absolute;
		font-size: 92px;
		line-height: 1;
	}

	.under {
		font-size: 22px;
		color: var(--devil);
		transform: rotate(-3deg);
	}

	@keyframes sealIn {
		from { opacity: 0; transform: scale(2.4) rotate(-60deg); }
		to { opacity: 1; transform: scale(1) rotate(-8deg); }
	}

	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(5, auto) 1.6fr;
		border-top: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
	}

	.stats > div {
		display: grid;
		padding: 14px 18px;
		border-right: 1px solid var(--rule);
	}

	.stats > div:last-child {
		border-right: 0;
	}

	.v {
		font-size: 40px;
		line-height: 1.1;
	}

	.v small {
		font-size: 18px;
		color: var(--ink-3);
		margin-right: 4px;
	}

	.sec {
		font-family: var(--mono);
		font-size: 14px;
		color: var(--devil);
	}

	.red {
		color: var(--devil);
	}

	.s {
		font-size: 12px;
		color: var(--ink-3);
	}

	.tools {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		align-items: center;
		margin-top: 20px;
	}

	.mode {
		margin-left: auto;
		font-size: 12px;
		color: var(--workhorse);
	}

	.body {
		display: grid;
		grid-template-columns: 200px 1fr;
		gap: 48px;
		margin-top: 40px;
	}

	.toc {
		position: sticky;
		top: 90px;
		align-self: start;
		display: grid;
		gap: 2px;
	}

	.toc .kicker {
		margin-bottom: 10px;
	}

	.toc a {
		text-decoration: none;
		font-family: var(--serif);
		font-size: 21px;
		padding: 5px 0 5px 12px;
		border-left: 2px solid var(--rule);
		color: var(--ink-3);
		transition: all 0.3s var(--ease);
	}

	.toc a span {
		font-size: 11px;
		margin-right: 6px;
	}

	.toc a:hover {
		color: var(--ink);
	}

	.toc a.on {
		color: var(--ink);
		border-left-color: var(--devil);
		padding-left: 18px;
	}

	.sections {
		min-width: 0;
	}

	section {
		padding: 10px 0 64px;
		scroll-margin-top: 80px;
		border-radius: 20px;
		transition: background 0.8s;
	}

	section.flash {
		animation: flash 2.4s var(--ease);
	}

	@keyframes flash {
		0%, 60% { background: rgba(217, 162, 27, 0.16); box-shadow: 0 0 0 16px rgba(217, 162, 27, 0.16); }
		100% { background: transparent; box-shadow: 0 0 0 16px transparent; }
	}

	.sh {
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: 18px;
		align-items: baseline;
		border-top: 1.5px solid var(--ink);
		padding-top: 14px;
		margin-bottom: 26px;
	}

	.sh .mono {
		font-size: 13px;
		color: var(--devil);
	}

	.sh h2 {
		font-size: clamp(44px, 5.4vw, 72px);
	}

	.sh h2 em {
		font-style: italic;
	}

	.sh p {
		grid-column: 2;
		color: var(--ink-2);
		margin-top: 6px;
		font-size: 16px;
	}

	.scen {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 14px;
	}

	.sc {
		position: relative;
		text-align: left;
		background: var(--card);
		border-radius: 18px;
		padding: 20px;
		box-shadow: var(--shadow-sm), inset 0 0 0 1px var(--rule);
		display: grid;
		gap: 4px;
		transition: transform 0.45s var(--spring), box-shadow 0.3s, background 0.3s;
	}

	.sc:hover {
		transform: translateY(-5px) rotate(-1.2deg);
		box-shadow: var(--shadow);
		background: var(--blush);
	}

	.sc:disabled {
		opacity: 0.5;
	}

	.glyph {
		font-size: 44px;
		line-height: 1;
		color: var(--devil);
	}

	.sc .t {
		font-size: 25px;
		line-height: 1.1;
		margin-top: 8px;
	}

	.sc .sub {
		font-size: 13px;
		color: var(--ink-3);
	}

	.sc .done {
		position: absolute;
		top: 14px;
		right: 16px;
		color: var(--workhorse);
		font-size: 20px;
		transform: rotate(-6deg);
	}

	.hist {
		list-style: none;
		padding: 0;
		margin: 20px 0 0;
		font-size: 14px;
		color: var(--ink-2);
		display: grid;
		gap: 6px;
	}

	.hist .mono {
		font-size: 11px;
		color: var(--ink-3);
	}

	.colophon {
		display: flex;
		align-items: center;
		gap: 16px;
		border-top: 3px double var(--ink);
		padding-top: 20px;
		font-size: 20px;
	}

	.trio {
		display: flex;
		gap: 4px;
	}

	.modal {
		position: fixed;
		inset: 0;
		z-index: 60;
		background: rgba(28, 25, 23, 0.35);
		backdrop-filter: blur(5px);
		display: grid;
		place-items: center;
		padding: 20px;
	}

	.panel {
		position: relative;
		background: var(--paper);
		border-radius: 24px;
		width: min(1200px, 100%);
		max-height: 92vh;
		overflow: auto;
		box-shadow: var(--shadow-lg);
	}

	.close {
		position: absolute;
		top: 16px;
		right: 18px;
		z-index: 2;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: var(--card);
		box-shadow: var(--shadow-sm);
	}

	.after {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0 28px 26px;
		font-size: 26px;
	}

	.toast {
		position: fixed;
		bottom: 26px;
		left: 50%;
		transform: translateX(-50%);
		background: var(--ink);
		color: var(--paper);
		padding: 12px 20px;
		border-radius: 999px;
		z-index: 70;
		font-size: 14px;
	}

	@media (max-width: 1000px) {
		.body {
			grid-template-columns: 1fr;
		}
		.toc {
			display: none;
		}
		.stats {
			grid-template-columns: repeat(3, 1fr);
		}
		.scen {
			grid-template-columns: 1fr 1fr;
		}
		.cover-grid {
			grid-template-columns: 1fr;
		}
	}

	@media print {
		.playbook {
			padding: 0;
		}
		.body {
			display: block;
		}
		section {
			break-inside: avoid-page;
			padding-bottom: 24px;
		}
		.seal svg {
			animation: none;
		}
	}
</style>
