<script>
	import { fly, fade, scale } from "svelte/transition"
	import { flip } from "svelte/animate"
	import Portrait from "./Portrait.svelte"
	import { AGENTS, preview } from "../lib/format.js"

	let { run, onOpen, onAbort, compact = false, label = "The table read" } = $props()

	let scriptEl = $state()
	const cur = $derived(run.brief?.currency || "INR")
	const tally = $derived({
		blocker: run.notes.filter(n => n.severity === "blocker").length,
		concern: run.notes.filter(n => n.severity === "concern").length,
		nitpick: run.notes.filter(n => n.severity === "nitpick").length,
	})

	const status = $derived({
		mastermind: run.signoff ? "signed off" : run.cards.length < 5 ? "dealing the cards" : "watching",
		workhorse: run.cards.some(c => c.state === "working") ? "drafting" : run.cards.some(c => c.state === "returned") ? "revising" : run.cards.length ? "on standby" : "waiting for cards",
		devil: run.pass ? `red pen · pass ${run.pass}` : "waiting to pounce",
	})

	$effect(() => {
		run.transcript.length
		if (scriptEl) requestAnimationFrame(() => scriptEl.scrollTo({ top: scriptEl.scrollHeight, behavior: "smooth" }))
	})

	function typewriter(node, { speed = 16 } = {}) {
		const text = node.textContent
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return { duration: 0 }
		return {
			duration: Math.min(1500, text.length * speed),
			tick: t => {
				node.textContent = text.slice(0, Math.trunc(text.length * t))
			},
		}
	}

	function deal(node, { i = 0 } = {}) {
		return {
			delay: 60,
			duration: 750,
			css: (t, u) => `transform: translate(${-u * 420}px, ${-u * 240}px) rotate(${u * -24}deg) scale(${0.7 + t * 0.3}); opacity: ${Math.min(1, t * 2)}`,
		}
	}

	const STATE_LABEL = { dealt: "dealt", working: "drafting…", done: "drafted", returned: "sent back ↩", revised: "revised ✓" }
</script>

<section class="read" class:compact>
	<header class="bar">
		<div>
			<p class="kicker">{label}{run.mode ? ` · ${run.mode === "gemini" ? "live on Gemini" : "house playbook"}` : ""}</p>
			<h2>{run.title || "Reading the brief…"}</h2>
		</div>
		<div class="pass">
			{#if run.pass}
				{#key run.pass}
					<span class="serif italic big" in:fly={{ y: 20, duration: 500 }}>Pass {run.pass}</span>
				{/key}
				<span class="of">of {run.passOf}</span>
			{:else}
				<span class="serif italic big muted">Drafting</span>
			{/if}
			<div class="dots">
				{#each Array(run.passOf) as _, i}<span class:on={i < run.pass}></span>{/each}
			</div>
		</div>
	</header>

	<div class="cast">
		{#each Object.entries(AGENTS) as [id, a]}
			<div class="actor {id}" class:active={run.speaking === id}>
				<Portrait agent={id} size={compact ? 46 : 60} active={run.speaking === id} />
				<div>
					<p class="name">{a.name}</p>
					<p class="state">
						{#if run.speaking === id && run.running}<span class="live"></span>{/if}
						{status[id]}
					</p>
				</div>
			</div>
		{/each}
	</div>

	<div class="grid">
		<div class="script" bind:this={scriptEl} aria-live="polite">
			<p class="slug">INT. PLANNING ROOM — {run.running ? "NOW" : "LATER"}</p>
			{#each run.transcript as line, i (line.id)}
				{@const showName = i === 0 || run.transcript[i - 1].agent !== line.agent}
				<div class="beat {line.agent}" in:fade={{ duration: 200 }}>
					{#if showName}<p class="who">{AGENTS[line.agent]?.name.toUpperCase()}</p>{/if}
					{#if line.aside}
						<p class="paren" in:typewriter>({line.text})</p>
					{:else}
						<p class="say" in:typewriter>{line.text}</p>
					{/if}
				</div>
			{/each}
			{#if run.running}
				<p class="cursor">▍</p>
			{/if}
		</div>

		<div class="table">
			<div class="felt">
				{#each run.cards as c, i (c.id)}
					<article class="card s-{c.state}" in:deal={{ i }} animate:flip style="--r:{(i % 2 ? 1 : -1) * (1 + (i % 3))}deg">
						<header>
							<span class="n mono">{c.n}</span>
							<span class="tag">{STATE_LABEL[c.state]}</span>
						</header>
						<h3>{c.title}</h3>
						<p class="ask">{c.ask}</p>
						<div class="body">
							{#if c.state === "working" || c.state === "dealt"}
								<div class="pencil"><span></span><span></span><span></span></div>
							{:else if c.before}
								<p class="old">{preview(c.id, c.before, cur)}</p>
								<p class="new" in:fly={{ y: 8, duration: 500 }}>{preview(c.id, c.data, cur)}</p>
							{:else}
								<p class="new">{preview(c.id, c.data, cur)}</p>
							{/if}
						</div>
						{#if c.source === "gemini"}<span class="src">Gemini</span>{/if}
						<div class="stamps">
							{#each c.stamps.slice(-2) as s, j (s.id)}
								<span class="stamp st" class:fixed={s.fixed} class:blocker={s.severity === "blocker"} style="--rot:{(s.rot / 2).toFixed(1)}deg; --x:{Math.round(s.x / 2)}px; --y:{j * 32}px">{s.text}</span>
							{/each}
						</div>
					</article>
				{/each}
				{#if !run.cards.length}
					<div class="empty serif italic">The Mastermind is reading the brief…</div>
				{/if}
			</div>

			<div class="margin">
				<div class="tally">
					<span><i class="dot blocker"></i>{tally.blocker} blockers</span>
					<span><i class="dot concern"></i>{tally.concern} concerns</span>
					<span><i class="dot nitpick"></i>{tally.nitpick} nitpicks</span>
				</div>
				<ul>
					{#each run.notes.slice(-4).reverse() as n (n.id)}
						<li animate:flip={{ duration: 300 }} in:fly={{ x: 30, duration: 400 }} class:resolved={n.resolved}>
							<span class="sev {n.severity}">{n.severity}</span>
							<span class="nt">{n.title}</span>
							{#if n.source === "gemini"}<span class="g">AI</span>{/if}
						</li>
					{/each}
				</ul>
			</div>
		</div>
	</div>

	{#if run.error}
		<div class="error" transition:fade>
			<p><strong>The read-through stopped:</strong> {run.error}</p>
			<button class="btn small ghost" onclick={onAbort}>Back to the brief</button>
		</div>
	{/if}

	{#if run.signoff && !compact}
		<div class="signoff" transition:fade={{ duration: 400 }}>
			<div class="sheet" in:scale={{ start: 0.85, duration: 700, delay: 150 }}>
				<div class="seal">
					<svg viewBox="0 0 200 200" width="190" height="190" aria-hidden="true">
						<defs><path id="circ" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" /></defs>
						<circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" stroke-width="3" />
						<circle cx="100" cy="100" r="62" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 4" />
						<text font-family="Geist Mono, monospace" font-size="13" letter-spacing="5" fill="currentColor"><textPath href="#circ">READINESS · SIGNED OFF · READINESS · SIGNED OFF ·</textPath></text>
					</svg>
					<span class="grade serif">{run.signoff.grade.letter}</span>
				</div>
				<p class="kicker">Mastermind signs off · {run.signoff.passes} passes · {run.signoff.fixedCount} fixes</p>
				<p class="verdict serif">“{run.signoff.verdict}”</p>
				<button class="btn go" onclick={onOpen} disabled={!run.playbook}>{run.playbook ? "Open the playbook" : "Binding the playbook…"} <span class="arrow">→</span></button>
			</div>
		</div>
	{/if}
</section>

<style>
	.read {
		max-width: 1320px;
		margin: 0 auto;
		padding: 18px 28px 40px;
		position: relative;
	}

	.bar {
		display: flex;
		align-items: end;
		justify-content: space-between;
		gap: 20px;
		border-bottom: 1.5px solid var(--ink);
		padding-bottom: 14px;
	}

	.bar h2 {
		font-size: clamp(34px, 4.4vw, 58px);
		font-style: italic;
		margin-top: 4px;
	}

	.pass {
		text-align: right;
		display: grid;
		justify-items: end;
	}

	.pass .big {
		font-size: 40px;
		line-height: 1;
		color: var(--devil);
	}

	.muted {
		color: var(--ink-3) !important;
	}

	.of {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--ink-3);
	}

	.dots {
		display: flex;
		gap: 5px;
		margin-top: 6px;
	}

	.dots span {
		width: 22px;
		height: 4px;
		border-radius: 2px;
		background: var(--rule);
		transition: background 0.4s;
	}

	.dots span.on {
		background: var(--devil);
	}

	.cast {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 14px;
		margin: 18px 0;
	}

	.actor {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 12px 16px;
		border-radius: 16px;
		background: var(--card);
		box-shadow: var(--shadow-sm);
		transition: transform 0.5s var(--spring), box-shadow 0.4s;
		opacity: 0.8;
	}

	.actor.active {
		opacity: 1;
		transform: translateY(-3px);
		box-shadow: var(--shadow);
	}

	.name {
		font-family: var(--serif);
		font-size: 24px;
		line-height: 1.1;
	}

	.state {
		font-size: 13px;
		color: var(--ink-3);
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.live {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: currentColor;
		animation: pulseDot 1s infinite;
	}

	.mastermind .state { color: var(--mastermind); }
	.workhorse .state { color: var(--workhorse); }
	.devil .state { color: var(--devil); }

	.grid {
		display: grid;
		grid-template-columns: minmax(320px, 0.85fr) 1.15fr;
		gap: 22px;
		align-items: start;
	}

	.script {
		background: #fffdf8;
		border-radius: 6px;
		box-shadow: var(--shadow), 6px 6px 0 -1px var(--paper-2), 6px 6px 0 0 var(--rule);
		padding: 30px 34px 40px;
		height: min(62vh, 640px);
		overflow-y: auto;
		font-family: var(--script);
		font-size: 14.5px;
		line-height: 1.55;
		position: relative;
		background-image: linear-gradient(90deg, transparent 22px, rgba(226, 65, 43, 0.25) 22px, rgba(226, 65, 43, 0.25) 23px, transparent 23px);
		scrollbar-width: thin;
	}

	.slug {
		font-weight: 700;
		margin-bottom: 18px;
	}

	.beat {
		margin: 0 auto 10px;
		max-width: 400px;
	}

	.who {
		text-align: center;
		font-weight: 700;
		letter-spacing: 0.04em;
		margin-top: 14px;
	}

	.mastermind .who { color: var(--mastermind); }
	.workhorse .who { color: var(--workhorse); }
	.devil .who { color: var(--devil); }

	.paren {
		text-align: center;
		color: var(--ink-3);
		font-style: italic;
		padding: 0 30px;
	}

	.cursor {
		text-align: center;
		animation: pulseDot 0.9s steps(2) infinite;
	}

	.table {
		display: grid;
		gap: 16px;
	}

	.felt {
		position: relative;
		background: radial-gradient(circle at 30% 20%, #efe6d6, #e3d6bf);
		border-radius: 22px;
		padding: 22px;
		min-height: 420px;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 16px;
		box-shadow: inset 0 2px 12px rgba(28, 25, 23, 0.12);
	}

	.empty {
		grid-column: 1 / -1;
		place-self: center;
		font-size: 26px;
		color: var(--ink-3);
	}

	.card {
		position: relative;
		background: var(--card);
		border-radius: 12px;
		padding: 14px 16px 16px;
		box-shadow: var(--shadow);
		transform: rotate(var(--r));
		transition: transform 0.6s var(--spring), box-shadow 0.4s, opacity 0.4s;
		border-top: 6px solid var(--ink-3);
		min-height: 228px;
		overflow: visible;
	}

	.card:hover {
		transform: rotate(0) translateY(-4px);
	}

	.card.s-working, .card.s-dealt { border-top-color: var(--mastermind); }
	.card.s-done { border-top-color: var(--workhorse); }
	.card.s-returned {
		border-top-color: var(--devil);
		transform: translate(-10px, 14px) rotate(calc(var(--r) * -3));
		opacity: 0.82;
		animation: shake 0.5s;
	}
	.card.s-revised {
		border-top-color: var(--workhorse);
		animation: settle 0.7s var(--spring);
	}

	@keyframes shake {
		20% { transform: translateX(-8px) rotate(-3deg); }
		40% { transform: translateX(8px) rotate(2deg); }
		60% { transform: translateX(-5px) rotate(-2deg); }
	}

	@keyframes settle {
		from { transform: translateY(-24px) rotate(4deg) scale(1.04); }
	}

	.card header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.n {
		font-size: 12px;
		color: var(--ink-3);
	}

	.tag {
		font-family: var(--mono);
		font-size: 10.5px;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		padding: 3px 8px;
		border-radius: 999px;
		background: var(--paper-2);
	}

	.s-returned .tag { background: var(--devil); color: white; }
	.s-revised .tag, .s-done .tag { background: var(--sage); color: var(--workhorse); }

	.card h3 {
		font-size: 27px;
		margin: 8px 0 4px;
	}

	.ask {
		font-size: 12.5px;
		color: var(--ink-3);
		line-height: 1.4;
	}

	.body {
		margin-top: 12px;
		font-size: 13.5px;
	}

	.old {
		text-decoration: line-through;
		text-decoration-color: var(--devil);
		text-decoration-thickness: 2px;
		color: var(--ink-3);
	}

	.new {
		font-weight: 500;
		color: var(--ink);
	}

	.src {
		position: absolute;
		right: 14px;
		top: 42px;
		font-family: var(--mono);
		font-size: 10px;
		color: var(--mastermind);
		letter-spacing: 0.08em;
	}

	.pencil {
		display: grid;
		gap: 7px;
	}

	.pencil span {
		height: 7px;
		border-radius: 4px;
		background: linear-gradient(90deg, var(--paper-3) 0%, var(--paper-2) 50%, var(--paper-3) 100%);
		background-size: 200% 100%;
		animation: shimmer 1.2s linear infinite;
	}

	.pencil span:nth-child(2) { width: 80%; }
	.pencil span:nth-child(3) { width: 55%; }

	@keyframes shimmer {
		to { background-position: -200% 0; }
	}

	.stamps {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.st {
		position: absolute;
		right: calc(8px + var(--x));
		bottom: calc(12px + var(--y));
		font-size: 19px;
		max-width: calc(100% - 20px);
		overflow: hidden;
		text-overflow: ellipsis;
		background: rgba(251, 248, 242, 0.75);
		--final: rotate(var(--rot));
		transform: var(--final);
		animation: stampIn2 0.45s var(--ease) both;
		white-space: nowrap;
	}

	.st.blocker {
		font-size: 21px;
		border-width: 3px;
	}

	.st.fixed {
		opacity: 0.35;
		text-decoration: line-through;
		transition: opacity 0.6s;
	}

	@keyframes stampIn2 {
		0% { opacity: 0; transform: scale(2.6) rotate(calc(var(--rot) - 12deg)); }
		70% { opacity: 1; transform: scale(0.94) var(--final); }
		100% { opacity: 1; transform: var(--final); }
	}

	.margin {
		background: var(--card);
		border-radius: 16px;
		padding: 14px 18px;
		box-shadow: var(--shadow-sm);
	}

	.tally {
		display: flex;
		gap: 18px;
		font-size: 13px;
		color: var(--ink-2);
		margin-bottom: 8px;
	}

	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-right: 6px;
	}

	.dot.blocker { background: var(--devil); }
	.dot.concern { background: var(--mustard); }
	.dot.nitpick { background: var(--ink-3); }

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
		min-height: 120px;
	}

	li {
		display: flex;
		gap: 10px;
		align-items: baseline;
		font-size: 14px;
		padding: 6px 0;
		border-top: 1px dashed var(--rule);
	}

	li.resolved .nt {
		text-decoration: line-through;
		color: var(--ink-3);
	}

	.sev {
		font-family: var(--hand);
		font-size: 19px;
		min-width: 70px;
		font-weight: 700;
	}

	.sev.blocker { color: var(--devil); }
	.sev.concern { color: #b07f0c; }
	.sev.nitpick { color: var(--ink-3); }

	.g {
		font-family: var(--mono);
		font-size: 10px;
		color: var(--mastermind);
		border: 1px solid currentColor;
		border-radius: 4px;
		padding: 0 4px;
	}

	.error {
		margin-top: 18px;
		padding: 16px 18px;
		border-radius: 14px;
		background: var(--blush);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
	}

	.signoff {
		position: fixed;
		inset: 0;
		z-index: 50;
		background: rgba(245, 239, 228, 0.78);
		backdrop-filter: blur(6px);
		display: grid;
		place-items: center;
		padding: 20px;
	}

	.sheet {
		background: var(--card);
		border-radius: 22px;
		box-shadow: var(--shadow-lg);
		padding: 36px 40px 34px;
		max-width: 560px;
		text-align: center;
		display: grid;
		justify-items: center;
		gap: 14px;
	}

	.seal {
		position: relative;
		color: var(--devil);
		display: grid;
		place-items: center;
		animation: sealIn 1.1s var(--ease) both 0.25s;
	}

	.seal svg {
		animation: spin 22s linear infinite;
	}

	.grade {
		position: absolute;
		font-size: 76px;
		line-height: 1;
		color: var(--devil);
	}

	@keyframes sealIn {
		from { opacity: 0; transform: scale(2.2) rotate(-50deg); }
		to { opacity: 1; transform: scale(1) rotate(-8deg); }
	}

	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	.verdict {
		font-size: 26px;
		font-style: italic;
		line-height: 1.25;
	}

	.btn.go {
		background: var(--mastermind);
		animation: nudge 2s 1.5s infinite;
	}

	@keyframes nudge {
		0%, 100% { transform: none; }
		50% { transform: translateY(-3px); }
	}

	.compact .bar {
		padding-right: 56px;
	}

	.compact .script {
		height: 300px;
	}

	.compact .felt {
		min-height: 0;
	}

	@media (max-width: 960px) {
		.grid {
			grid-template-columns: 1fr;
		}
		.cast {
			grid-template-columns: 1fr;
		}
		.script {
			height: 46vh;
		}
	}
</style>
