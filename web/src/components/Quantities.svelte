<script>
	import { fly } from "svelte/transition"

	let { items = [], brief } = $props()
	let guests = $state(0)
	$effect.pre(() => {
		guests = Number(brief.guests) || 0
	})

	const ICONS = [
		[/food|plate|meal|portion|buffet|dinner/i, "🍽"],
		[/water|drink|juice|mocktail/i, "💧"],
		[/chair|seat/i, "🪑"],
		[/volunteer|helper|staff|crew/i, "🙋"],
		[/bin|waste/i, "🗑"],
		[/first|medic/i, "⛑"],
		[/cake/i, "🎂"],
		[/badge|lanyard|sticker|wristband/i, "🏷"],
		[/gift|swag|bag|merch/i, "🎁"],
		[/balloon|decor/i, "🎈"],
		[/kit|notebook|material/i, "📦"],
		[/extension|power|board/i, "🔌"],
		[/mat|umbrella/i, "☔"],
	]
	const icon = name => (ICONS.find(([re]) => re.test(name)) || [null, "✦"])[1]
	const qty = q => Math.ceil((Number(q.perHead) || 0) * guests + (Number(q.fixed) || 0))
	const ratio = $derived(brief.guests ? guests / brief.guests : 1)
</script>

<div class="slider paper-card">
	<div>
		<p class="kicker">What if the headcount moves?</p>
		<p class="g serif">{guests} <span>guests</span>{#if guests !== brief.guests}<em class="delta" class:up={ratio > 1}>{ratio > 1 ? "+" : ""}{Math.round((ratio - 1) * 100)}%</em>{/if}</p>
	</div>
	<input type="range" min={Math.max(1, Math.round(brief.guests * 0.4))} max={Math.round(brief.guests * 2)} bind:value={guests} aria-label="Scale guests" />
	<button class="chip" onclick={() => (guests = brief.guests)} disabled={guests === brief.guests}>Reset</button>
</div>

<div class="grid">
	{#each items as q, i (q.id || q.item)}
		<article class="q" style="--i:{i}">
			<span class="ic" aria-hidden="true">{icon(q.item)}</span>
			<div class="val">
				{#key qty(q)}
					<span class="n serif" in:fly={{ y: 14, duration: 300 }}>{qty(q).toLocaleString("en-IN")}</span>
				{/key}
				<span class="u">{q.unit}</span>
			</div>
			<h4>{q.item}</h4>
			<p class="rule mono">{q.perHead ? `${+Number(q.perHead).toFixed(3)} × guests` : ""}{q.fixed ? ` + ${q.fixed}` : ""}</p>
			{#if q.note}<p class="note">{q.note}</p>{/if}
		</article>
	{/each}
</div>

<style>
	.slider {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 24px;
		padding: 18px 22px;
		margin-bottom: 20px;
	}

	.g {
		font-size: 40px;
		line-height: 1;
	}

	.g span {
		font-size: 20px;
		font-style: italic;
		color: var(--ink-3);
	}

	.delta {
		font-family: var(--mono);
		font-style: normal;
		font-size: 13px;
		margin-left: 8px;
		color: var(--devil);
	}

	.delta.up {
		color: var(--workhorse);
	}

	input[type="range"] {
		width: 100%;
		accent-color: var(--workhorse);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		gap: 14px;
	}

	.q {
		background: var(--card);
		border-radius: 16px;
		padding: 18px;
		box-shadow: var(--shadow-sm);
		position: relative;
		transition: transform 0.4s var(--spring);
	}

	.q:hover {
		transform: translateY(-4px) rotate(-0.8deg);
	}

	.ic {
		position: absolute;
		right: 14px;
		top: 12px;
		font-size: 26px;
		filter: grayscale(1); opacity: 0.55;
	}

	.val {
		display: flex;
		align-items: baseline;
		gap: 6px;
		height: 56px;
		overflow: hidden;
	}

	.n {
		font-size: 50px;
		line-height: 1.1;
	}

	.u {
		font-size: 14px;
		color: var(--ink-3);
	}

	h4 {
		font-family: var(--sans);
		font-weight: 600;
		font-size: 15px;
		margin-top: 4px;
	}

	.rule {
		font-size: 11px;
		color: var(--ink-3);
		margin-top: 4px;
	}

	.note {
		font-size: 12.5px;
		color: var(--ink-2);
		margin-top: 6px;
	}

	@media (max-width: 700px) {
		.slider {
			grid-template-columns: 1fr;
		}
	}
</style>
