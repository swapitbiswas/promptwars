<script>
	import { fly, fade } from "svelte/transition"
	import { money, compactMoney, isoToday, nextWeekday, longDate, SYMBOL } from "../lib/format.js"

	let { startMode = "steps", onSubmit, onCancel } = $props()

	const TYPES = [
		{ id: "fest", label: "College fest", blurb: "Stages, competitions, crowds", tint: "#f6e3a8", start: "10:00", end: "18:00", ph: [350, 700, 1200] },
		{ id: "workshop", label: "Workshop", blurb: "Sessions, kits, laptops", tint: "#d7e4d6", start: "10:00", end: "16:00", ph: [450, 900, 1500] },
		{ id: "birthday", label: "Birthday party", blurb: "Cake, games, a playlist", tint: "#f3d5c8", start: "18:00", end: "22:00", ph: [700, 1200, 2500] },
		{ id: "wedding", label: "Wedding", blurb: "Ceremony, dinner, dance", tint: "#ead7ef", start: "16:00", end: "23:00", ph: [1800, 3500, 7000] },
		{ id: "meetup", label: "Meetup", blurb: "Talks, snacks, networking", tint: "#d9def8", start: "18:00", end: "21:00", ph: [250, 500, 900] },
		{ id: "conference", label: "Conference", blurb: "Keynotes, tracks, badges", tint: "#dfe9e9", start: "09:00", end: "18:00", ph: [1200, 2500, 5000] },
		{ id: "custom", label: "Something else", blurb: "We'll adapt the playbook", tint: "#efe6d6", start: "10:00", end: "14:00", ph: [500, 1000, 2000] },
	]
	const RATES = { INR: 1, USD: 85, EUR: 92 }
	const MUST_IDEAS = ["photo booth", "live music", "vegetarian menu", "wheelchair access", "parking", "sponsor stalls", "live stream", "kids' corner"]

	let mode = $state(startMode)
	let step = $state(0)
	let dir = $state(1)
	let describeText = $state("")
	let parsing = $state(false)
	let parseNote = $state("")

	let brief = $state({
		type: "",
		date: isoToday(21),
		startTime: "10:00",
		endTime: "18:00",
		guests: 120,
		budget: 150000,
		currency: "INR",
		setting: "indoor",
		city: "",
		theme: "",
		name: "",
		mustHaves: "",
	})

	const steps = ["type", "when", "guests", "budget", "place", "must", "review"]
	const tpl = $derived(TYPES.find(t => t.id === brief.type) || TYPES[6])
	const suggestions = $derived(tpl.ph.map((ph, i) => ({ label: ["Lean", "Comfortable", "Lavish"][i], value: roundNice((ph * brief.guests) / RATES[brief.currency]) })))
	const perHead = $derived(brief.guests ? brief.budget / brief.guests : 0)
	const canNext = $derived(step === 0 ? !!brief.type : step === 1 ? !!brief.date && brief.date >= isoToday() : step === 2 ? brief.guests > 0 : step === 3 ? brief.budget > 0 : true)

	function roundNice(v) {
		const mag = Math.pow(10, Math.max(2, Math.floor(Math.log10(Math.max(v, 1))) - 1))
		return Math.round(v / mag) * mag
	}

	function pickType(t) {
		brief.type = t.id
		brief.startTime = t.start
		brief.endTime = t.end
		brief.budget = roundNice((t.ph[1] * brief.guests) / RATES[brief.currency])
		setTimeout(() => go(1), 260)
	}

	function go(d) {
		if (d > 0 && !canNext) return
		dir = d
		step = Math.max(0, Math.min(steps.length - 1, step + d))
	}

	function setCurrency(c) {
		brief.budget = roundNice((brief.budget * RATES[brief.currency]) / RATES[c])
		brief.currency = c
	}

	function addMust(m) {
		const list = brief.mustHaves.split(",").map(s => s.trim()).filter(Boolean)
		if (!list.includes(m)) list.push(m)
		brief.mustHaves = list.join(", ")
	}

	async function readBack() {
		if (!describeText.trim()) return
		parsing = true
		parseNote = ""
		try {
			const res = await fetch("/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: describeText }) })
			const { brief: got, source } = await res.json()
			const t = TYPES.find(x => x.id === got.type)
			if (t && !got.startTime) {
				got.startTime = t.start
				got.endTime = t.end
			}
			Object.assign(brief, Object.fromEntries(Object.entries(got).filter(([, v]) => v !== null && v !== undefined && v !== "")))
			if (!brief.type) brief.type = "custom"
			if (brief.date < isoToday()) brief.date = isoToday(14)
			parseNote = source === "gemini" ? "Read by Gemini — check it over." : "Read by the house parser — check it over."
			mode = "steps"
			dir = 1
			step = 6
		} catch {
			parseNote = "Couldn't read that — let's go step by step."
			mode = "steps"
		} finally {
			parsing = false
		}
	}

	function submit() {
		onSubmit($state.snapshot(brief))
	}

	function onKey(e) {
		if (mode !== "steps") return
		const tag = e.target.tagName
		if (e.key === "Enter" && !e.shiftKey && tag !== "BUTTON") {
			if (tag === "TEXTAREA" && !(e.metaKey || e.ctrlKey)) return
			e.preventDefault()
			if (step === 6) submit()
			else go(1)
		}
		if (e.key === "Escape") {
			if (step === 0) onCancel()
			else go(-1)
		}
	}

	const quickDates = [
		["This Saturday", () => nextWeekday(6)],
		["In 2 weeks", () => isoToday(14)],
		["In a month", () => isoToday(30)],
		["In 3 months", () => isoToday(90)],
	]
</script>

<svelte:window onkeydown={onKey} />

<div class="intake">
	<header class="top no-print">
		<button class="back" onclick={() => (step === 0 || mode === "describe" ? onCancel() : go(-1))}>← {step === 0 || mode === "describe" ? "Home" : "Back"}</button>
		<div class="modes" role="tablist">
			<button role="tab" aria-selected={mode === "steps"} class:on={mode === "steps"} onclick={() => (mode = "steps")}>Step by step</button>
			<button role="tab" aria-selected={mode === "describe"} class:on={mode === "describe"} onclick={() => (mode = "describe")}>Just describe it</button>
		</div>
		<span class="kicker count">{mode === "steps" ? `${String(step + 1).padStart(2, "0")} / 0${steps.length}` : "free text"}</span>
	</header>
	{#if mode === "steps"}
		<div class="progress"><span style="width:{((step + 1) / steps.length) * 100}%"></span></div>
	{/if}

	<div class="stage">
		{#if mode === "describe"}
			<section class="q" in:fly={{ y: 30, duration: 500 }}>
				<p class="kicker">In your own words</p>
				<h2>Describe the event <em>like you'd text a friend.</em></h2>
				<textarea
					bind:value={describeText}
					rows="4"
					placeholder="A tech fest at our college on 14 Feb, 300 students, budget 2 lakh, outdoor on the main lawn, 10am to 6pm, must have a DJ and food stalls"
					onkeydown={e => e.key === "Enter" && (e.metaKey || e.ctrlKey) && readBack()}
				></textarea>
				<div class="row">
					<button class="btn" onclick={readBack} disabled={parsing || !describeText.trim()}>
						{parsing ? "Reading it back…" : "Read it back to me"} <span class="arrow">→</span>
					</button>
					<span class="hint">⌘ + Enter</span>
				</div>
				<div class="examples">
					{#each ["Birthday dinner for my sister on 28 Dec, 40 friends, ₹50k, rooftop, 7pm to 11pm, needs a cake and a photo booth", "Two-day-style Python workshop next month, 60 participants, $3000 budget, needs laptops and lunch", "Community meetup in 2 weeks, 80 people, ₹40,000, 6pm-9pm, pizza and lightning talks"] as ex}
						<button class="example" onclick={() => (describeText = ex)}>“{ex}”</button>
					{/each}
				</div>
			</section>
		{:else}
			{#key step}
				<section class="q" in:fly={{ y: 50 * dir, duration: 560, delay: 140, opacity: 0 }} out:fly={{ y: -40 * dir, duration: 220, opacity: 0 }}>
					{#if steps[step] === "type"}
						<p class="kicker">Question one</p>
						<h2>What are we <em>rehearsing?</em></h2>
						<div class="tiles">
							{#each TYPES as t, i}
								<button class="tile" class:on={brief.type === t.id} style="--tint:{t.tint}; --i:{i}" onclick={() => pickType(t)}>
									<span class="art">
										<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
											{#if t.id === "fest"}
												<path d="M8 52 L32 14 L56 52 Z" fill="none" stroke="#1c1917" stroke-width="2.5" stroke-linejoin="round" />
												<path d="M32 14 L32 6 L42 9 L32 12" fill="#e2412b" />
												<circle cx="20" cy="44" r="3" fill="#2742d9" /><circle cx="32" cy="40" r="3" fill="#d9a21b" /><circle cx="44" cy="44" r="3" fill="#1f6b4f" />
											{:else if t.id === "workshop"}
												<rect x="10" y="14" width="44" height="28" rx="3" fill="none" stroke="#1c1917" stroke-width="2.5" />
												<path d="M4 48 H60" stroke="#1c1917" stroke-width="2.5" stroke-linecap="round" />
												<path d="M18 24 l6 5 -6 5 M28 34 h12" stroke="#1f6b4f" stroke-width="2.5" fill="none" stroke-linecap="round" />
											{:else if t.id === "birthday"}
												<rect x="12" y="32" width="40" height="20" rx="3" fill="#f5efe4" stroke="#1c1917" stroke-width="2.5" />
												<path d="M12 40 q5 4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#e2412b" stroke-width="2.5" />
												<path d="M24 32 V22 M32 32 V20 M40 32 V22" stroke="#1c1917" stroke-width="2.5" />
												<path d="M24 18 q2 -4 0 -6 M32 16 q2 -4 0 -6 M40 18 q2 -4 0 -6" stroke="#d9a21b" stroke-width="2.5" fill="none" />
											{:else if t.id === "wedding"}
												<circle cx="25" cy="38" r="13" fill="none" stroke="#1c1917" stroke-width="2.5" />
												<circle cx="39" cy="38" r="13" fill="none" stroke="#d9a21b" stroke-width="2.5" />
												<path d="M32 12 l4 6 -4 4 -4 -4 Z" fill="#e2412b" />
											{:else if t.id === "meetup"}
												<circle cx="22" cy="24" r="7" fill="none" stroke="#1c1917" stroke-width="2.5" />
												<circle cx="42" cy="24" r="7" fill="none" stroke="#2742d9" stroke-width="2.5" />
												<path d="M10 50 q12 -16 24 0 M30 50 q12 -16 24 0" fill="none" stroke="#1c1917" stroke-width="2.5" />
											{:else if t.id === "conference"}
												<rect x="24" y="30" width="16" height="22" fill="none" stroke="#1c1917" stroke-width="2.5" />
												<path d="M32 30 V20" stroke="#1c1917" stroke-width="2.5" />
												<circle cx="32" cy="16" r="5" fill="#2742d9" />
												<path d="M8 14 q4 6 0 12 M56 14 q-4 6 0 12" stroke="#e2412b" stroke-width="2.5" fill="none" />
											{:else}
												<path d="M32 8 L38 26 L56 26 L41 37 L47 55 L32 44 L17 55 L23 37 L8 26 L26 26 Z" fill="none" stroke="#1c1917" stroke-width="2.5" stroke-linejoin="round" />
											{/if}
										</svg>
									</span>
									<span class="tl">{t.label}</span>
									<span class="tb">{t.blurb}</span>
								</button>
							{/each}
						</div>
					{:else if steps[step] === "when"}
						<p class="kicker">Question two</p>
						<h2>When does the <em>curtain go up?</em></h2>
						<div class="when">
							<label class="big">
								<span class="sr-only">Event date</span>
								<input type="date" bind:value={brief.date} min={isoToday()} />
							</label>
							<p class="long serif italic">{longDate(brief.date)}</p>
							<div class="chips">
								{#each quickDates as [label, fn]}
									<button class="chip" class:on={brief.date === fn()} onclick={() => (brief.date = fn())}>{label}</button>
								{/each}
							</div>
							<div class="times">
								<label>Doors open <input type="time" bind:value={brief.startTime} /></label>
								<span class="dash">—</span>
								<label>Lights out <input type="time" bind:value={brief.endTime} /></label>
							</div>
						</div>
					{:else if steps[step] === "guests"}
						<p class="kicker">Question three</p>
						<h2>How many <em>people</em> are coming?</h2>
						<div class="counter">
							<button class="round" aria-label="Fewer guests" onclick={() => (brief.guests = Math.max(1, brief.guests - (brief.guests > 100 ? 10 : 5)))}>−</button>
							<input class="num serif" type="number" min="1" bind:value={brief.guests} aria-label="Guests" />
							<button class="round" aria-label="More guests" onclick={() => (brief.guests = brief.guests + (brief.guests >= 100 ? 10 : 5))}>+</button>
						</div>
						<input class="slider" type="range" min="5" max="1500" step="5" bind:value={brief.guests} aria-label="Guests slider" />
						<div class="chips center">
							{#each [25, 50, 100, 300, 800] as n}
								<button class="chip" class:on={brief.guests === n} onclick={() => (brief.guests = n)}>{n} guests</button>
							{/each}
						</div>
					{:else if steps[step] === "budget"}
						<p class="kicker">Question four</p>
						<h2>What's the <em>budget?</em></h2>
						<div class="cur" role="radiogroup" aria-label="Currency">
							{#each ["INR", "USD", "EUR"] as c}
								<button class:on={brief.currency === c} onclick={() => setCurrency(c)} role="radio" aria-checked={brief.currency === c}>{SYMBOL[c]} {c}</button>
							{/each}
						</div>
						<div class="money">
							<span class="sym serif">{SYMBOL[brief.currency]}</span>
							<input class="num serif" type="number" min="0" step="1000" bind:value={brief.budget} aria-label="Budget" />
						</div>
						<p class="perhead">≈ <strong>{money(perHead, brief.currency)}</strong> per guest</p>
						<div class="suggest">
							{#each suggestions as s}
								<button class="sugg" class:on={Math.abs(brief.budget - s.value) < 1} onclick={() => (brief.budget = s.value)}>
									<span class="kicker">{s.label}</span>
									<span class="serif v">{compactMoney(s.value, brief.currency)}</span>
								</button>
							{/each}
						</div>
					{:else if steps[step] === "place"}
						<p class="kicker">Question five · optional</p>
						<h2>Where, and <em>what's the feel?</em></h2>
						<div class="settings">
							{#each [["indoor", "Indoor", "Hall, room, venue"], ["outdoor", "Outdoor", "Lawn, rooftop, beach"], ["hybrid", "Both", "Part in, part out"]] as [id, label, sub]}
								<button class="set" class:on={brief.setting === id} onclick={() => (brief.setting = id)}>
									<span class="serif">{label}</span><span class="sub">{sub}</span>
								</button>
							{/each}
						</div>
						<div class="fields">
							<label>Event name <input bind:value={brief.name} placeholder="e.g. Spectrum '26" /></label>
							<label>City <input bind:value={brief.city} placeholder="e.g. Kolkata" /></label>
							<label>Theme <input bind:value={brief.theme} placeholder="e.g. Retro carnival" /></label>
						</div>
					{:else if steps[step] === "must"}
						<p class="kicker">Last question · optional</p>
						<h2>Anything <em>non-negotiable?</em></h2>
						<textarea rows="3" bind:value={brief.mustHaves} placeholder="Things the plan must include — the Devil's Advocate will hold us to them."></textarea>
						<div class="chips">
							{#each MUST_IDEAS as m}
								<button class="chip" onclick={() => addMust(m)}>+ {m}</button>
							{/each}
						</div>
					{:else}
						<p class="kicker">The brief {parseNote ? `· ${parseNote}` : ""}</p>
						<h2>Ready for <em>the table read?</em></h2>
						<div class="brief paper-card">
							<div class="bl">
								<span class="kicker">Event</span>
								<select bind:value={brief.type}>
									{#each TYPES as t}<option value={t.id}>{t.label}</option>{/each}
								</select>
							</div>
							<div class="bl"><span class="kicker">Date</span><input type="date" bind:value={brief.date} min={isoToday()} /></div>
							<div class="bl"><span class="kicker">Hours</span><span class="tt"><input type="time" bind:value={brief.startTime} /> – <input type="time" bind:value={brief.endTime} /></span></div>
							<div class="bl"><span class="kicker">Guests</span><input type="number" min="1" bind:value={brief.guests} /></div>
							<div class="bl"><span class="kicker">Budget ({brief.currency})</span><input type="number" min="0" bind:value={brief.budget} /></div>
							<div class="bl"><span class="kicker">Setting</span>
								<select bind:value={brief.setting}><option value="indoor">Indoor</option><option value="outdoor">Outdoor</option><option value="hybrid">Both</option></select>
							</div>
							{#if brief.city || brief.theme || brief.name}
								<div class="bl wide"><span class="kicker">Details</span><span>{[brief.name, brief.city, brief.theme].filter(Boolean).join(" · ")}</span></div>
							{/if}
							{#if brief.mustHaves}
								<div class="bl wide"><span class="kicker">Must-haves</span><span class="hand mh">{brief.mustHaves}</span></div>
							{/if}
						</div>
					{/if}

					<div class="nav">
						{#if steps[step] === "review"}
							<button class="btn go" onclick={submit} disabled={!brief.type || brief.guests < 1 || brief.budget <= 0}>Begin the table read <span class="arrow">→</span></button>
						{:else if steps[step] !== "type"}
							<button class="btn" onclick={() => go(1)} disabled={!canNext}>{steps[step] === "place" || steps[step] === "must" ? "Next — or skip" : "Next"} <span class="arrow">→</span></button>
						{/if}
						<span class="hint">press <kbd>Enter ↵</kbd>{step > 0 ? " · Esc to go back" : ""}</span>
					</div>
				</section>
			{/key}
		{/if}
	</div>
</div>

<style>
	.intake {
		min-height: calc(100vh - 70px);
		display: flex;
		flex-direction: column;
	}

	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 18px 32px;
		gap: 16px;
	}

	.back {
		font-size: 14px;
		color: var(--ink-2);
		padding: 8px 4px;
	}

	.back:hover {
		color: var(--ink);
	}

	.modes {
		display: flex;
		background: var(--paper-2);
		border-radius: 999px;
		padding: 4px;
	}

	.modes button {
		padding: 8px 16px;
		border-radius: 999px;
		font-size: 14px;
		transition: all 0.3s var(--ease);
	}

	.modes button.on {
		background: var(--card);
		box-shadow: var(--shadow-sm);
	}

	.count {
		min-width: 64px;
		text-align: right;
	}

	.progress {
		height: 2px;
		background: var(--rule);
		margin: 0 32px;
	}

	.progress span {
		display: block;
		height: 100%;
		background: var(--ink);
		transition: width 0.6s var(--ease);
	}

	.stage {
		flex: 1;
		display: grid;
		place-items: start center;
		padding: 7vh 24px 60px;
	}

	.stage > :global(*) {
		grid-area: 1 / 1;
	}

	.q {
		width: min(920px, 100%);
	}

	h2 {
		font-size: clamp(44px, 6.2vw, 84px);
		margin: 12px 0 36px;
		letter-spacing: -0.02em;
	}

	h2 em {
		color: var(--mastermind);
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 14px;
	}

	.tile {
		text-align: left;
		background: var(--card);
		border-radius: 16px;
		padding: 18px 18px 16px;
		box-shadow: var(--shadow-sm), inset 0 0 0 1px var(--rule);
		display: grid;
		gap: 4px;
		transition: transform 0.45s var(--spring), box-shadow 0.3s, background 0.3s;
		animation: rise 0.7s var(--ease) both;
		animation-delay: calc(var(--i) * 50ms + 150ms);
	}

	.tile:hover {
		transform: translateY(-4px) rotate(-1deg);
		box-shadow: var(--shadow);
		background: var(--tint);
	}

	.tile.on {
		background: var(--tint);
		box-shadow: inset 0 0 0 2px var(--ink), var(--shadow);
	}

	.art {
		width: 64px;
		height: 64px;
		border-radius: 14px;
		background: var(--tint);
		display: grid;
		place-items: center;
		margin-bottom: 10px;
		transition: transform 0.5s var(--spring);
	}

	.tile:hover .art {
		transform: rotate(-8deg) scale(1.08);
		background: var(--card);
	}

	.tl {
		font-family: var(--serif);
		font-size: 25px;
		line-height: 1.1;
	}

	.tb {
		font-size: 13px;
		color: var(--ink-3);
	}

	.when .big input {
		font-family: var(--serif);
		font-size: clamp(36px, 5vw, 60px);
		background: transparent;
		border: 0;
		border-bottom: 2px solid var(--ink);
		padding: 4px 0;
		outline: none;
	}

	.long {
		font-size: 26px;
		color: var(--ink-2);
		margin: 12px 0 20px;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chips.center {
		justify-content: center;
		margin-top: 20px;
	}

	.times {
		display: flex;
		align-items: end;
		gap: 18px;
		margin-top: 30px;
	}

	.times label, .fields label {
		display: grid;
		gap: 6px;
		font-size: 12px;
		font-family: var(--mono);
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--ink-3);
	}

	.times input, .fields input {
		font-family: var(--sans);
		font-size: 22px;
		text-transform: none;
		letter-spacing: 0;
		color: var(--ink);
		background: var(--card);
		border: 0;
		border-radius: 12px;
		padding: 12px 14px;
		box-shadow: inset 0 0 0 1px var(--rule);
		outline: none;
	}

	.times input:focus, .fields input:focus {
		box-shadow: inset 0 0 0 2px var(--mastermind);
	}

	.dash {
		font-size: 28px;
		padding-bottom: 10px;
	}

	.counter, .money {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 22px;
	}

	.num {
		font-size: clamp(80px, 13vw, 160px);
		width: 5ch;
		text-align: center;
		background: transparent;
		border: 0;
		outline: none;
		line-height: 1;
		-moz-appearance: textfield;
		appearance: textfield;
	}

	.money .num {
		width: 7ch;
		text-align: left;
		font-size: clamp(64px, 10vw, 128px);
	}

	.num::-webkit-inner-spin-button {
		appearance: none;
	}

	.sym {
		font-size: clamp(54px, 8vw, 100px);
		color: var(--ink-3);
	}

	.round {
		width: 64px;
		height: 64px;
		border-radius: 50%;
		font-size: 30px;
		background: var(--card);
		box-shadow: var(--shadow-sm), inset 0 0 0 1px var(--rule);
		transition: transform 0.3s var(--spring);
	}

	.round:hover {
		transform: scale(1.1);
	}

	.round:active {
		transform: scale(0.92);
	}

	.slider {
		width: 100%;
		accent-color: var(--ink);
		margin-top: 18px;
	}

	.cur {
		display: inline-flex;
		gap: 4px;
		background: var(--paper-2);
		padding: 4px;
		border-radius: 999px;
		margin-bottom: 10px;
	}

	.cur button {
		padding: 7px 14px;
		border-radius: 999px;
		font-size: 14px;
	}

	.cur button.on {
		background: var(--ink);
		color: var(--paper);
	}

	.perhead {
		text-align: center;
		color: var(--ink-2);
		margin: 6px 0 24px;
	}

	.suggest {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
	}

	.sugg {
		background: var(--card);
		border-radius: 14px;
		padding: 16px;
		display: grid;
		gap: 2px;
		box-shadow: inset 0 0 0 1px var(--rule);
		transition: all 0.3s var(--ease);
	}

	.sugg:hover, .sugg.on {
		box-shadow: inset 0 0 0 2px var(--ink);
		transform: translateY(-2px);
	}

	.sugg .v {
		font-size: 34px;
	}

	.settings {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
		margin-bottom: 22px;
	}

	.set {
		padding: 18px;
		border-radius: 14px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--rule);
		display: grid;
		text-align: left;
		transition: all 0.3s var(--ease);
	}

	.set .serif {
		font-size: 28px;
	}

	.set .sub {
		font-size: 13px;
		color: var(--ink-3);
	}

	.set.on {
		background: var(--ink);
		color: var(--paper);
	}

	.set.on .sub {
		color: var(--paper-3);
	}

	.fields {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
	}

	textarea {
		width: 100%;
		font-family: var(--serif);
		font-size: 28px;
		line-height: 1.3;
		padding: 20px 22px;
		border: 0;
		border-radius: 16px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--rule), var(--shadow-sm);
		outline: none;
		resize: vertical;
		margin-bottom: 16px;
	}

	textarea:focus {
		box-shadow: inset 0 0 0 2px var(--mastermind), var(--shadow);
	}

	.row {
		display: flex;
		align-items: center;
		gap: 16px;
	}

	.examples {
		display: grid;
		gap: 8px;
		margin-top: 30px;
	}

	.example {
		text-align: left;
		font-family: var(--serif);
		font-style: italic;
		font-size: 19px;
		color: var(--ink-2);
		padding: 10px 0;
		border-top: 1px solid var(--rule);
		transition: color 0.2s, padding 0.3s var(--ease);
	}

	.example:hover {
		color: var(--ink);
		padding-left: 10px;
	}

	.brief {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0;
		padding: 8px;
	}

	.bl {
		display: grid;
		gap: 4px;
		padding: 14px 16px;
		border-bottom: 1px dashed var(--rule);
	}

	.bl.wide {
		grid-column: 1 / -1;
	}

	.bl input, .bl select {
		font-family: var(--serif);
		font-size: 26px;
		border: 0;
		background: transparent;
		outline: none;
		padding: 0;
		width: 100%;
	}

	.tt {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.tt input {
		font-size: 22px;
		width: auto;
	}

	.mh {
		font-size: 26px;
		color: var(--devil);
	}

	.nav {
		display: flex;
		align-items: center;
		gap: 18px;
		margin-top: 40px;
	}

	.btn.go {
		background: var(--mastermind);
		padding: 18px 28px;
		font-size: 17px;
	}

	.hint {
		font-size: 13px;
		color: var(--ink-3);
	}

	kbd {
		font-family: var(--mono);
		font-size: 11px;
		padding: 2px 6px;
		border-radius: 4px;
		background: var(--paper-2);
		box-shadow: inset 0 -1px 0 var(--rule);
	}

	@media (max-width: 860px) {
		.tiles {
			grid-template-columns: repeat(2, 1fr);
		}
		.fields, .brief {
			grid-template-columns: 1fr 1fr;
		}
		.top {
			padding: 14px 16px;
		}
		.count {
			display: none;
		}
	}
</style>
