<script>
	import { onMount } from "svelte"
	import { fade, fly } from "svelte/transition"
	import Home from "./components/Home.svelte"
	import Intake from "./components/Intake.svelte"
	import TableRead from "./components/TableRead.svelte"
	import Playbook from "./components/Playbook.svelte"
	import { TableRead as Run } from "./lib/rehearsal.svelte.js"
	import { loadArchive, saveToArchive, removeFromArchive } from "./lib/archive.js"
	import { longDate, compactMoney } from "./lib/format.js"

	let phase = $state("home")
	let intakeMode = $state("steps")
	let run = $state(null)
	let playbook = $state(null)
	let archive = $state([])
	let drawer = $state(false)
	let engine = $state({ mode: null, model: null })

	onMount(async () => {
		archive = loadArchive()
		try {
			engine = await (await fetch("/api/health")).json()
		} catch {
			engine = { mode: "offline" }
		}
	})

	function go(p) {
		phase = p
		window.scrollTo({ top: 0, behavior: "instant" })
	}

	function startIntake(mode = "steps") {
		intakeMode = mode
		go("intake")
	}

	async function begin(brief) {
		const r = new Run()
		run = r
		go("read")
		const pb = await r.start("/api/rehearse", { brief })
		if (pb) {
			playbook = pb
			archive = saveToArchive($state.snapshot(pb))
		}
	}

	function openPlaybook() {
		if (!run?.playbook) return
		playbook = run.playbook
		go("playbook")
	}

	function openFromArchive(p) {
		playbook = p
		drawer = false
		go("playbook")
	}

	function save(p) {
		archive = saveToArchive($state.snapshot(p))
	}

	function onKey(e) {
		if (e.target.closest("input, textarea, select, [contenteditable]")) return
		if (e.metaKey || e.ctrlKey || e.altKey) return
		if (e.key === "a" || e.key === "A") drawer = !drawer
		if ((e.key === "n" || e.key === "N") && phase !== "read") startIntake()
		if (e.key === "Escape" && drawer) drawer = false
		if (e.key === "p" && phase === "playbook") window.print()
	}
</script>

<svelte:window onkeydown={onKey} />

<div class="app">
	<nav class="masthead no-print">
		<button class="brand" onclick={() => go("home")} aria-label="Rehearsal home">
			<span class="mark" aria-hidden="true"><i class="m"></i><i class="w"></i><i class="d"></i></span>
			<span class="word serif">Rehearsal<em>.</em></span>
		</button>
		<div class="right">
			{#if phase === "read" && run?.running}
				<span class="rec mono"><i></i> table read in progress</span>
			{/if}
			<button class="link" onclick={() => (drawer = true)}>Archive <span class="count">{archive.length}</span></button>
			{#if phase !== "intake"}
				<button class="btn small" onclick={() => startIntake()}>New rehearsal</button>
			{/if}
		</div>
	</nav>

	<main>
		{#if phase === "home"}
			<div in:fade={{ duration: 400 }}>
				<Home onStart={() => startIntake("steps")} onDescribe={() => startIntake("describe")} />
			</div>
		{:else if phase === "intake"}
			<div in:fade={{ duration: 300 }}>
				<Intake startMode={intakeMode} onSubmit={begin} onCancel={() => go("home")} />
			</div>
		{:else if phase === "read" && run}
			<div in:fade={{ duration: 300 }}>
				<TableRead {run} onOpen={openPlaybook} onAbort={() => go("intake")} />
			</div>
		{:else if phase === "playbook" && playbook}
			{#key playbook.id}
				<div in:fly={{ y: 30, duration: 600 }}>
					<Playbook bind:playbook onNew={() => startIntake()} onSave={save} />
				</div>
			{/key}
		{/if}
	</main>

	<footer class="foot no-print">
		<span class="serif italic">Rehearsal — your event, rehearsed by three AIs before it happens.</span>
		<span class="mono engine" class:live={engine.mode === "gemini"}>
			<i></i>{engine.mode === "gemini" ? `Running on Gemini · ${engine.model}` : engine.mode === "house" ? "Running on the house playbook" : engine.mode === "offline" ? "Engine offline" : "Connecting…"}
		</span>
	</footer>
</div>

{#if drawer}
	<div class="scrim no-print" transition:fade={{ duration: 200 }} onclick={() => (drawer = false)} role="presentation"></div>
	<aside class="drawer no-print" transition:fly={{ x: 420, duration: 450 }} aria-label="Archive">
		<header>
			<div>
				<p class="kicker">The archive</p>
				<h3>Past rehearsals</h3>
			</div>
			<button class="x" onclick={() => (drawer = false)} aria-label="Close archive">✕</button>
		</header>
		{#if !archive.length}
			<p class="empty serif italic">Nothing here yet. Every finished rehearsal is filed here automatically.</p>
		{/if}
		<ul>
			{#each archive as p (p.id)}
				<li transition:fly={{ x: 30, duration: 250 }}>
					<button class="item" onclick={() => openFromArchive(p)}>
						<span class="g serif">{p.grade?.letter}</span>
						<span class="meta">
							<span class="t serif">{p.title}</span>
							<span class="s">{p.brief.typeLabel} · {longDate(p.brief.date)} · {p.brief.guests} guests · {compactMoney(p.brief.budget, p.brief.currency)}</span>
						</span>
					</button>
					<button class="del" onclick={() => (archive = removeFromArchive(p.id))} aria-label="Delete {p.title}">✕</button>
				</li>
			{/each}
		</ul>
	</aside>
{/if}

<style>
	.app {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
	}

	main {
		flex: 1;
	}

	.masthead {
		position: sticky;
		top: 0;
		z-index: 40;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 14px 32px;
		background: rgba(245, 239, 228, 0.82);
		backdrop-filter: blur(10px) saturate(1.2);
		border-bottom: 1px solid var(--rule);
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.mark {
		position: relative;
		width: 30px;
		height: 30px;
	}

	.mark i {
		position: absolute;
		transition: transform 0.5s var(--spring);
	}

	.mark .m {
		left: 0;
		top: 2px;
		width: 15px;
		height: 15px;
		border-radius: 50%;
		background: var(--mastermind);
	}

	.mark .w {
		right: 0;
		top: 0;
		width: 13px;
		height: 13px;
		border-radius: 3px;
		background: var(--workhorse);
	}

	.mark .d {
		left: 7px;
		bottom: 0;
		width: 0;
		height: 0;
		border-left: 9px solid transparent;
		border-right: 9px solid transparent;
		border-bottom: 13px solid var(--devil);
	}

	.brand:hover .m { transform: translate(2px, -2px); }
	.brand:hover .w { transform: rotate(45deg); }
	.brand:hover .d { transform: translateY(-3px); }

	.word {
		font-size: 30px;
		letter-spacing: -0.02em;
	}

	.word em {
		color: var(--devil);
	}

	.right {
		display: flex;
		align-items: center;
		gap: 18px;
	}

	.rec {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 12px;
		color: var(--devil);
	}

	.rec i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--devil);
		animation: pulseDot 1s infinite;
	}

	.link {
		font-size: 14px;
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.count {
		font-family: var(--mono);
		font-size: 11px;
		background: var(--paper-2);
		border-radius: 999px;
		padding: 1px 7px;
	}

	.foot {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding: 20px 32px;
		border-top: 1px solid var(--rule);
		font-size: 15px;
		color: var(--ink-2);
		flex-wrap: wrap;
	}

	.engine {
		font-size: 12px;
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--ink-3);
	}

	.engine i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--mustard);
	}

	.engine.live {
		color: var(--workhorse);
	}

	.engine.live i {
		background: var(--workhorse);
		animation: pulseDot 2s infinite;
	}

	.scrim {
		position: fixed;
		inset: 0;
		background: rgba(28, 25, 23, 0.3);
		z-index: 80;
	}

	.drawer {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		width: min(420px, 92vw);
		z-index: 81;
		background: var(--paper);
		box-shadow: var(--shadow-lg);
		padding: 24px;
		overflow-y: auto;
	}

	.drawer header {
		display: flex;
		justify-content: space-between;
		align-items: start;
		border-bottom: 1.5px solid var(--ink);
		padding-bottom: 14px;
		margin-bottom: 14px;
	}

	.drawer h3 {
		font-size: 36px;
	}

	.x {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: var(--card);
	}

	.empty {
		font-size: 20px;
		color: var(--ink-3);
	}

	.drawer ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 10px;
	}

	.drawer li {
		display: flex;
		align-items: stretch;
		background: var(--card);
		border-radius: 14px;
		box-shadow: var(--shadow-sm);
		overflow: hidden;
	}

	.item {
		flex: 1;
		display: flex;
		gap: 14px;
		align-items: center;
		padding: 14px;
		text-align: left;
		transition: background 0.2s;
	}

	.item:hover {
		background: var(--paper-2);
	}

	.g {
		font-size: 30px;
		color: var(--devil);
		width: 44px;
		text-align: center;
	}

	.meta {
		display: grid;
	}

	.t {
		font-size: 22px;
		line-height: 1.1;
	}

	.s {
		font-size: 12px;
		color: var(--ink-3);
	}

	.del {
		padding: 0 14px;
		color: var(--ink-3);
	}

	.del:hover {
		color: var(--devil);
	}

	@media (max-width: 640px) {
		.masthead {
			padding: 12px 16px;
		}
		.rec {
			display: none;
		}
	}
</style>
