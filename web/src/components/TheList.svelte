<script>
	import { flip } from "svelte/animate"
	import { fade } from "svelte/transition"
	import { loadChecks, saveChecks } from "../lib/archive.js"
	import { shortDate, isoToday } from "../lib/format.js"

	let { items = [], playbookId } = $props()

	const GROUPS = ["Weeks before", "Week of", "Day before", "On the day", "After"]
	let checks = $state({})
	let owner = $state("All")
	let hideDone = $state(false)

	$effect.pre(() => {
		checks = loadChecks(playbookId)
	})

	const owners = $derived(["All", ...new Set(items.map(i => i.owner))])
	const visible = $derived(items.filter(i => (owner === "All" || i.owner === owner) && !(hideDone && checks[i.id])))
	const done = $derived(items.filter(i => checks[i.id]).length)
	const pct = $derived(items.length ? Math.round((done / items.length) * 100) : 0)
	const today = isoToday()

	function toggle(id) {
		checks = { ...checks, [id]: !checks[id] }
		saveChecks(playbookId, checks)
	}
</script>

<div class="top">
	<div class="prog">
		<svg viewBox="0 0 44 44" width="64" height="64" aria-hidden="true">
			<circle cx="22" cy="22" r="18" fill="none" stroke="var(--paper-3)" stroke-width="4" />
			<circle cx="22" cy="22" r="18" fill="none" stroke="var(--workhorse)" stroke-width="4" stroke-linecap="round" stroke-dasharray={2 * Math.PI * 18} stroke-dashoffset={2 * Math.PI * 18 * (1 - pct / 100)} transform="rotate(-90 22 22)" style="transition: stroke-dashoffset .7s var(--ease)" />
		</svg>
		<div>
			<p class="serif big">{done} <span>of {items.length} done</span></p>
			<p class="kicker">{pct}% ready · saved on this device</p>
		</div>
	</div>
	<div class="filters">
		{#each owners as o}
			<button class="chip" class:on={owner === o} onclick={() => (owner = o)}>{o}</button>
		{/each}
		<label class="hide"><input type="checkbox" bind:checked={hideDone} /> hide done</label>
	</div>
</div>

<div class="groups">
	{#each GROUPS as g}
		{@const rows = visible.filter(i => i.group === g)}
		{#if rows.length}
			<section>
				<h4><span class="serif italic">{g}</span><span class="c mono">{rows.length}</span></h4>
				<ul>
					{#each rows as i (i.id)}
						<li animate:flip={{ duration: 350 }} out:fade={{ duration: 150 }} class:done={checks[i.id]}>
							<button class="box" onclick={() => toggle(i.id)} aria-pressed={!!checks[i.id]} aria-label="Mark {i.title} done">
								<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
							</button>
							<div class="t">
								<p class="title"><span class="strike">{i.title}</span></p>
								<p class="meta">
									<span class="owner">{i.owner}</span>
									<span class="due mono" class:late={i.due < today && !checks[i.id]}>{i.due === today ? "today" : shortDate(i.due)}</span>
									{#if i.added}<span class="added hand">added by the red pen</span>{/if}
									{#if i.was}<span class="was mono">was {shortDate(i.was)}</span>{/if}
								</p>
							</div>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/each}
</div>

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 18px;
		flex-wrap: wrap;
		margin-bottom: 20px;
	}

	.prog {
		display: flex;
		align-items: center;
		gap: 14px;
	}

	.big {
		font-size: 36px;
		line-height: 1;
	}

	.big span {
		font-size: 18px;
		font-style: italic;
		color: var(--ink-3);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}

	.hide {
		font-size: 13px;
		color: var(--ink-3);
		margin-left: 8px;
		display: flex;
		gap: 6px;
		align-items: center;
	}

	.groups {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
		gap: 22px;
	}

	h4 {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		font-size: 26px;
		border-bottom: 1.5px solid var(--ink);
		padding-bottom: 6px;
		margin-bottom: 6px;
	}

	.c {
		font-size: 12px;
		color: var(--ink-3);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	li {
		display: flex;
		gap: 12px;
		padding: 10px 0;
		border-bottom: 1px dashed var(--rule);
	}

	.box {
		flex-shrink: 0;
		width: 26px;
		height: 26px;
		border-radius: 7px;
		box-shadow: inset 0 0 0 1.5px var(--ink);
		display: grid;
		place-items: center;
		color: transparent;
		transition: all 0.3s var(--spring);
	}

	.box:hover {
		transform: scale(1.1);
	}

	.done .box {
		background: var(--workhorse);
		box-shadow: none;
		color: white;
		transform: rotate(-6deg);
	}

	.done .box svg path {
		stroke-dasharray: 24;
		animation: draw 0.35s ease-out;
	}

	@keyframes draw {
		from { stroke-dashoffset: 24; }
	}

	.title {
		font-size: 15.5px;
		line-height: 1.35;
	}

	.strike {
		background-image: linear-gradient(var(--devil), var(--devil));
		background-size: 0% 2px;
		background-repeat: no-repeat;
		background-position: 0 55%;
		transition: background-size 0.45s var(--ease), color 0.3s;
	}

	.done .strike {
		background-size: 100% 2px;
		color: var(--ink-3);
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: baseline;
		margin-top: 3px;
		font-size: 12.5px;
	}

	.owner {
		color: var(--ink-2);
		font-weight: 500;
	}

	.due {
		color: var(--ink-3);
		font-size: 11.5px;
	}

	.due.late {
		color: var(--devil);
	}

	.added {
		font-size: 17px;
		color: var(--devil);
		line-height: 1;
	}

	.was {
		font-size: 11px;
		color: var(--ink-3);
		text-decoration: line-through;
	}
</style>
