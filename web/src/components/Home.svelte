<script>
	import Portrait from "./Portrait.svelte"

	let { onStart, onDescribe } = $props()

	const catches = [
		["CLASH 3:00 PM", "Inauguration overlapped round one"],
		["OVER BY ₹16,000", "Vendor quotes rounded up"],
		["NO RAIN PLAN", "Outdoor fest, no cover"],
		["FORGOT: FIRST AID", "300 guests, zero medics"],
		["SHORT ON FOOD", "One plate per head, no walk-ins"],
		["6 ALREADY LATE", "Venue permission was due last week"],
		["NO BREATHING ROOM", "Eight segments back-to-back"],
		["THIRSTY CROWD", "225 litres for 300 people"],
	]

	const trio = [
		{ agent: "mastermind", name: "Mastermind", job: "Breaks the event into cards and deals each one out.", line: "Five cards. Every minute, every rupee, every task — accounted for.", tint: "var(--sky)" },
		{ agent: "workhorse", name: "Workhorse", job: "Drafts every card: the day, the money, the counts, the list.", line: "Laying it out from the top. Done — and done again when it comes back.", tint: "var(--sage)" },
		{ agent: "devil", name: "Devil's Advocate", job: "Checks for clashes, overspend and forgotten things. Sends work back.", line: "Lines add up to ₹2,16,000. Your budget is ₹2,00,000. Again.", tint: "var(--blush)" },
	]
</script>

<section class="hero">
	<div class="copy">
		<p class="kicker rise" style="--d:0ms">An AI event planner · in three voices</p>
		<h1 class="rise" style="--d:80ms">
			Your event, <em>rehearsed</em><br />by three AIs <span class="before">before</span> it happens.
		</h1>
		<p class="lede rise" style="--d:180ms">
			Tell us the type, date, budget and headcount. A Mastermind deals the work, a Workhorse drafts it, and a Devil's Advocate takes a red pen to every line —
			until the schedule, the budget and the checklist survive the read-through.
		</p>
		<div class="ctas rise" style="--d:260ms">
			<button class="btn" onclick={onStart}>Start a rehearsal <span class="arrow">→</span></button>
			<button class="btn ghost" onclick={onDescribe}>Just describe it</button>
		</div>
		<p class="hint rise" style="--d:340ms"><kbd>N</kbd> new rehearsal · <kbd>A</kbd> archive</p>
	</div>

	<div class="cast" aria-label="Meet the trio">
		{#each trio as t, i}
			<article class="castcard" style="--i:{i}; --tint:{t.tint}">
				<header>
					<Portrait agent={t.agent} size={58} />
					<div>
						<p class="kicker">No. 0{i + 1}</p>
						<h3>{t.name}</h3>
					</div>
				</header>
				<p class="job">{t.job}</p>
				<p class="line">“{t.line}”</p>
			</article>
		{/each}
		<span class="sticky">rehearse it<br />before it's real ✦</span>
	</div>
</section>

<div class="ticker" aria-hidden="true">
	<div class="track">
		{#each [...catches, ...catches] as [stamp, why]}
			<span class="item"><span class="stamp">{stamp}</span><span class="why">{why}</span><span class="fixed">fixed ✓</span></span>
		{/each}
	</div>
</div>

<section class="how" id="how">
	<p class="kicker">How the read-through works</p>
	<h2>A plan is only as good as <em>the argument it survived.</em></h2>
	<ol>
		<li>
			<span class="num">I.</span>
			<h4>The brief</h4>
			<p>Event type, date, budget, guests — answered one question at a time, or in a single sentence.</p>
		</li>
		<li>
			<span class="num">II.</span>
			<h4>The deal</h4>
			<p>Mastermind splits the job into five cards and hands each to the Workhorse to draft.</p>
		</li>
		<li>
			<span class="num">III.</span>
			<h4>The red pen</h4>
			<p>The Devil's Advocate runs hard checks — clashes, overspend, missing must-haves — and sends cards back until they pass.</p>
		</li>
		<li>
			<span class="num">IV.</span>
			<h4>The playbook</h4>
			<p>A signed-off schedule, budget, quantities, checklist and Plan B — then stress-test it against rain, crowds and cuts.</p>
		</li>
	</ol>
</section>

<style>
	.hero {
		display: grid;
		grid-template-columns: 1.15fr 1fr;
		gap: 56px;
		align-items: center;
		max-width: 1240px;
		margin: 0 auto;
		padding: 56px 32px 72px;
		min-height: calc(100vh - 150px);
	}

	.rise {
		animation: rise 0.9s var(--ease) both;
		animation-delay: var(--d);
	}

	h1 {
		font-size: clamp(52px, 7.4vw, 108px);
		line-height: 0.95;
		letter-spacing: -0.025em;
		margin: 18px 0 26px;
	}

	h1 em {
		color: var(--mastermind);
	}

	.before {
		font-style: italic;
		position: relative;
		white-space: nowrap;
	}

	.before::after {
		content: "";
		position: absolute;
		left: -4px;
		right: -6px;
		bottom: 0.06em;
		height: 0.2em;
		background: var(--mustard);
		opacity: 0.55;
		z-index: -1;
		border-radius: 3px;
		transform: scaleX(0) rotate(-1.5deg);
		transform-origin: left;
		animation: underline 0.9s 0.9s var(--ease) forwards;
	}

	@keyframes underline {
		to { transform: scaleX(1) rotate(-1.5deg); }
	}

	.lede {
		font-size: 18.5px;
		color: var(--ink-2);
		max-width: 560px;
		line-height: 1.6;
	}

	.ctas {
		display: flex;
		gap: 14px;
		margin-top: 34px;
		flex-wrap: wrap;
	}

	.hint {
		margin-top: 22px;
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

	.cast {
		position: relative;
		height: 620px;
	}

	.castcard {
		position: absolute;
		width: min(380px, 90%);
		padding: 22px 24px 24px;
		background: var(--card);
		border-radius: 18px;
		box-shadow: var(--shadow-lg);
		border-top: 10px solid var(--tint);
		left: calc(var(--i) * 9%);
		top: calc(var(--i) * 188px);
		transform: rotate(calc((var(--i) - 1) * 3.5deg));
		transition: transform 0.6s var(--spring), z-index 0s;
		animation: deal 1s var(--ease) both;
		animation-delay: calc(300ms + var(--i) * 160ms);
	}

	.castcard:hover {
		transform: rotate(0deg) translateY(-10px) scale(1.03);
		z-index: 5;
	}

	@keyframes deal {
		from { opacity: 0; transform: translate(120px, -60px) rotate(14deg); }
	}

	.castcard header {
		display: flex;
		gap: 14px;
		align-items: center;
	}

	.castcard h3 {
		font-size: 30px;
	}

	.job {
		margin-top: 12px;
		color: var(--ink-2);
		font-size: 14.5px;
	}

	.line {
		margin-top: 12px;
		font-family: var(--serif);
		font-style: italic;
		font-size: 19px;
		line-height: 1.3;
	}

	.sticky {
		position: absolute;
		right: -6px;
		top: -18px;
		z-index: 6;
		background: var(--mustard-soft);
		font-family: var(--hand);
		font-size: 24px;
		line-height: 1.05;
		padding: 16px 18px;
		transform: rotate(5deg);
		box-shadow: var(--shadow);
		animation: wobble 6s ease-in-out infinite;
	}

	.ticker {
		overflow: hidden;
		border-block: 1.5px solid var(--ink);
		background: var(--paper-2);
		padding: 14px 0;
	}

	.track {
		display: flex;
		width: max-content;
		animation: marquee 42s linear infinite;
	}

	.ticker:hover .track {
		animation-play-state: paused;
	}

	.item {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		padding: 0 34px;
		border-right: 1px solid var(--rule);
		white-space: nowrap;
	}

	.item .stamp {
		font-size: 20px;
	}

	.why {
		font-family: var(--serif);
		font-style: italic;
		font-size: 19px;
	}

	.fixed {
		font-family: var(--mono);
		font-size: 11px;
		letter-spacing: 0.1em;
		color: var(--workhorse);
		text-transform: uppercase;
	}

	.how {
		max-width: 1240px;
		margin: 0 auto;
		padding: 96px 32px 110px;
	}

	.how h2 {
		font-size: clamp(38px, 5vw, 64px);
		margin: 14px 0 48px;
		max-width: 900px;
	}

	.how h2 em {
		color: var(--devil);
	}

	ol {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0;
		border-top: 1.5px solid var(--ink);
	}

	li {
		padding: 22px 22px 0 0;
		border-right: 1px solid var(--rule);
		margin-right: 22px;
	}

	li:last-child {
		border-right: 0;
	}

	.num {
		font-family: var(--serif);
		font-style: italic;
		font-size: 44px;
		color: var(--ink-3);
	}

	li h4 {
		font-size: 30px;
		margin: 6px 0 10px;
	}

	li p {
		color: var(--ink-2);
		font-size: 15px;
	}

	@media (max-width: 960px) {
		.hero {
			grid-template-columns: 1fr;
			padding-top: 28px;
		}
		.cast {
			height: 600px;
		}
		ol {
			grid-template-columns: 1fr 1fr;
			row-gap: 28px;
		}
	}

	@media (max-width: 560px) {
		ol {
			grid-template-columns: 1fr;
		}
		.castcard {
			left: 0;
		}
	}
</style>
