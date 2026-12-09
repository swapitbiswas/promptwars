<script>
	import { money } from "../lib/format.js"
	import { tweened } from "svelte/motion"
	import { cubicOut } from "svelte/easing"

	let { lines = $bindable([]), brief, original = [] } = $props()

	const COLORS = ["#2742d9", "#1f6b4f", "#e2412b", "#d9a21b", "#7c5cbf", "#2f8f9d", "#c2577a", "#8a6d3b", "#57534e", "#5b7f3a"]
	const cur = $derived(brief.currency)
	const total = $derived(Number(brief.budget) || 0)
	const sum = $derived(lines.reduce((a, l) => a + (Number(l.amount) || 0), 0))
	const diff = $derived(total - sum)
	let hover = $state(null)

	const shownSum = tweened(0, { duration: 600, easing: cubicOut })
	$effect(() => {
		shownSum.set(sum)
	})

	function colorOf(l, i) {
		return l.category === "reserve" ? "#a8a29e" : COLORS[i % COLORS.length]
	}

	function step() {
		return cur === "INR" ? 10 : 1
	}

	function setAmount(id, value) {
		const v = Math.max(0, Math.round((Number(value) || 0) / step()) * step())
		const next = lines.map(l => ({ ...l }))
		const target = next.find(l => l.id === id)
		target.amount = v
		const free = next.filter(l => l.id !== id && !l.locked)
		const fixed = next.filter(l => l.id === id || l.locked).reduce((a, l) => a + l.amount, 0)
		const room = total - fixed
		const freeSum = free.reduce((a, l) => a + l.amount, 0)
		if (free.length && room >= 0) {
			for (const l of free) l.amount = Math.round(((freeSum ? l.amount / freeSum : 1 / free.length) * room) / step()) * step()
			const drift = total - next.reduce((a, l) => a + l.amount, 0)
			free[free.length - 1].amount += drift
		}
		lines = next
	}

	function toggleLock(id) {
		lines = lines.map(l => (l.id === id ? { ...l, locked: !l.locked } : l))
	}

	function reset() {
		lines = original.map(l => ({ ...l }))
	}
</script>

<div class="head">
	<div>
		<p class="kicker">Allocated</p>
		<p class="sum serif">{money($shownSum, cur)} <span class="of">of {money(total, cur)}</span></p>
	</div>
	<div class="status" class:over={diff < 0} class:under={diff > 0}>
		{#if diff < 0}Over by {money(-diff, cur)}{:else if diff > 0}{money(diff, cur)} unallocated{:else}Balanced to the {cur === "INR" ? "rupee" : "cent"} ✓{/if}
	</div>
</div>

<div class="ribbon" role="img" aria-label="Budget split">
	{#each lines as l, i (l.id)}
		<span
			class="slice"
			class:dim={hover && hover !== l.id}
			style="flex-grow:{Math.max(0.001, l.amount)}; background:{colorOf(l, i)}"
			onmouseenter={() => (hover = l.id)}
			onmouseleave={() => (hover = null)}
			role="presentation"
		>
			{#if total && l.amount / total > 0.07}<em>{Math.round((l.amount / total) * 100)}%</em>{/if}
		</span>
	{/each}
</div>

<table>
	<thead>
		<tr><th>Line</th><th class="r">Per guest</th><th class="r">Amount</th><th class="r">Lock</th></tr>
	</thead>
	<tbody>
		{#each lines as l, i (l.id)}
			<tr class:hl={hover === l.id} onmouseenter={() => (hover = l.id)} onmouseleave={() => (hover = null)}>
				<td>
					<span class="sw" style="background:{colorOf(l, i)}"></span>
					<span class="lab">{l.label}</span>
					{#if l.note}<span class="note">{l.note}</span>{/if}
				</td>
				<td class="r mono ph">{money(l.amount / Math.max(1, brief.guests), cur)}</td>
				<td class="r">
					<input class="amt mono" type="number" min="0" step={step()} value={l.amount} onchange={e => setAmount(l.id, e.currentTarget.value)} aria-label="{l.label} amount" />
				</td>
				<td class="r">
					<button class="lock" class:on={l.locked} onclick={() => toggleLock(l.id)} aria-pressed={l.locked} title={l.locked ? "Locked — won't rebalance" : "Unlocked — rebalances when you edit others"}>
						{#if l.locked}
							<svg viewBox="0 0 24 24" width="16" height="16"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2" /></svg>
						{:else}
							<svg viewBox="0 0 24 24" width="16" height="16"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2" /><path d="M8 11V8a4 4 0 0 1 7.5-2" fill="none" stroke="currentColor" stroke-width="2" /></svg>
						{/if}
					</button>
				</td>
			</tr>
		{/each}
	</tbody>
</table>
<p class="tip">Edit any amount — unlocked lines rebalance so the total still fits. <button class="link" onclick={reset}>Reset to the signed-off split</button></p>

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: end;
		gap: 16px;
		margin-bottom: 14px;
		flex-wrap: wrap;
	}

	.sum {
		font-size: 46px;
		line-height: 1;
	}

	.of {
		font-size: 22px;
		color: var(--ink-3);
		font-style: italic;
	}

	.status {
		font-family: var(--mono);
		font-size: 12.5px;
		padding: 7px 13px;
		border-radius: 999px;
		background: var(--sage);
		color: var(--workhorse);
		transition: all 0.4s;
	}

	.status.over {
		background: var(--devil);
		color: white;
		animation: shake 0.4s;
	}

	.status.under {
		background: var(--mustard-soft);
		color: #7a5a06;
	}

	@keyframes shake {
		30% { transform: translateX(-5px); }
		60% { transform: translateX(5px); }
	}

	.ribbon {
		display: flex;
		height: 54px;
		border-radius: 12px;
		overflow: hidden;
		box-shadow: var(--shadow-sm);
		margin-bottom: 22px;
	}

	.slice {
		flex-basis: 0;
		display: grid;
		place-items: center;
		transition: flex-grow 0.7s var(--ease), opacity 0.3s;
		border-right: 2px solid var(--paper);
		min-width: 3px;
	}

	.slice em {
		font-family: var(--serif);
		color: white;
		font-size: 18px;
	}

	.slice.dim {
		opacity: 0.35;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	th {
		font-family: var(--mono);
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--ink-3);
		font-weight: 400;
		text-align: left;
		padding: 8px 6px;
		border-bottom: 1.5px solid var(--ink);
	}

	td {
		padding: 10px 6px;
		border-bottom: 1px solid var(--rule);
		vertical-align: middle;
	}

	tr.hl td {
		background: rgba(217, 162, 27, 0.08);
	}

	.r {
		text-align: right;
	}

	.sw {
		display: inline-block;
		width: 12px;
		height: 12px;
		border-radius: 3px;
		margin-right: 10px;
		vertical-align: -1px;
	}

	.lab {
		font-family: var(--serif);
		font-size: 21px;
	}

	.note {
		display: block;
		font-size: 12.5px;
		color: var(--ink-3);
		margin-left: 22px;
	}

	.ph {
		font-size: 13px;
		color: var(--ink-3);
	}

	.amt {
		width: 130px;
		text-align: right;
		font-size: 15px;
		border: 0;
		background: transparent;
		padding: 6px 8px;
		border-radius: 8px;
		box-shadow: inset 0 0 0 1px transparent;
		transition: box-shadow 0.2s;
	}

	.amt:hover, .amt:focus {
		box-shadow: inset 0 0 0 1px var(--ink);
		outline: none;
		background: var(--card);
	}

	.lock {
		width: 32px;
		height: 32px;
		border-radius: 8px;
		display: inline-grid;
		place-items: center;
		color: var(--ink-3);
	}

	.lock.on {
		color: var(--mastermind);
		background: var(--sky);
	}

	.tip {
		font-size: 13px;
		color: var(--ink-3);
		margin-top: 12px;
	}

	.link {
		text-decoration: underline;
		color: var(--ink-2);
	}
</style>
