<script>
	import { slide } from "svelte/transition"
	import { money, clock, shortDate, CARD_META } from "../lib/format.js"

	let { notes = [], revisions = [], currency = "INR" } = $props()

	let filter = $state("all")
	let open = $state(0)
	const shown = $derived(notes.filter(n => filter === "all" || n.severity === filter))
	const counts = $derived({
		all: notes.length,
		blocker: notes.filter(n => n.severity === "blocker").length,
		concern: notes.filter(n => n.severity === "concern").length,
		nitpick: notes.filter(n => n.severity === "nitpick").length,
	})
	const fixed = $derived(notes.filter(n => n.resolved).length)

	function diff(r) {
		const rows = []
		const b = r.before || [], a = r.after || []
		if (r.card === "money") {
			const keys = [...new Set([...b.map(l => l.label), ...a.map(l => l.label)])]
			for (const k of keys) {
				const o = b.find(l => l.label === k), n = a.find(l => l.label === k)
				if (!o) rows.push({ label: k, from: "—", to: money(n.amount, currency), kind: "add" })
				else if (!n) rows.push({ label: k, from: money(o.amount, currency), to: "—", kind: "del" })
				else if (o.amount !== n.amount) rows.push({ label: k, from: money(o.amount, currency), to: money(n.amount, currency), kind: n.amount > o.amount ? "up" : "down" })
			}
		} else if (r.card === "day") {
			for (const n of a) {
				const o = b.find(s => s.title === n.title)
				if (!o) rows.push({ label: n.title, from: "—", to: `${clock(n.start)}–${clock(n.end)}`, kind: "add" })
				else if (o.start !== n.start || o.end !== n.end) rows.push({ label: n.title, from: `${clock(o.start)}–${clock(o.end)}`, to: `${clock(n.start)}–${clock(n.end)}`, kind: "move" })
			}
			for (const o of b) if (!a.some(s => s.title === o.title)) rows.push({ label: o.title, from: `${clock(o.start)}–${clock(o.end)}`, to: "—", kind: "del" })
		} else if (r.card === "source") {
			for (const n of a) {
				const o = b.find(q => q.item === n.item)
				if (!o) rows.push({ label: n.item, from: "—", to: `${n.qty} ${n.unit}`, kind: "add" })
				else if (o.qty !== n.qty) rows.push({ label: n.item, from: `${o.qty}`, to: `${n.qty} ${n.unit}`, kind: n.qty > o.qty ? "up" : "down" })
			}
		} else if (r.card === "list") {
			for (const n of a) {
				const o = b.find(i => i.id === n.id || i.title === n.title || i.title === n.title.replace(/^Urgent: /, ""))
				if (!o) rows.push({ label: n.title, from: "—", to: shortDate(n.due), kind: "add" })
				else if (o.due !== n.due) rows.push({ label: n.title, from: shortDate(o.due), to: shortDate(n.due), kind: "move" })
			}
		} else {
			for (const n of a) if (!b.some(p => p.risk === n.risk)) rows.push({ label: n.risk, from: "—", to: "covered", kind: "add" })
		}
		return rows
	}
</script>

<div class="score">
	<div><span class="serif n">{counts.all}</span><span class="l">caught</span></div>
	<div><span class="serif n green">{fixed}</span><span class="l">fixed</span></div>
	<div><span class="serif n">{revisions.length}</span><span class="l">cards sent back</span></div>
</div>

<div class="tabs">
	{#each ["all", "blocker", "concern", "nitpick"] as f}
		<button class="chip" class:on={filter === f} onclick={() => (filter = f)}>{f === "all" ? "Everything" : f + "s"} · {counts[f]}</button>
	{/each}
</div>

<div class="notes">
	{#each shown as n (n.id)}
		<article class="n-card {n.severity}" class:resolved={n.resolved}>
			<span class="stamp">{n.stamp}</span>
			<p class="what">{n.title}</p>
			<p class="fix"><span class="hand">fix →</span> {n.fix}</p>
			<p class="foot mono">
				{CARD_META[n.card]?.title || n.card} · {n.pass === "stress" ? "stress test" : `pass ${n.pass}`}
				{#if n.source === "gemini"} · Gemini review{/if}
				<span class="res">{n.resolved ? "✓ fixed" : n.unfixable ? "noted" : n.severity === "nitpick" ? "noted" : "open"}</span>
			</p>
		</article>
	{/each}
</div>

{#if revisions.length}
	<h4 class="dh">Before <em>&</em> after</h4>
	<div class="diffs">
		{#each revisions as r, i}
			{@const rows = diff(r)}
			<div class="diff paper-card">
				<button class="dhead" onclick={() => (open = open === i ? -1 : i)} aria-expanded={open === i}>
					<span class="mono k">{CARD_META[r.card]?.n}</span>
					<span class="serif t">{CARD_META[r.card]?.title}</span>
					<span class="sum">{r.summary}</span>
					<span class="pass mono">{r.pass === "stress" || typeof r.pass !== "number" ? "stress" : `pass ${r.pass}`}</span>
					<span class="chev" class:o={open === i}>⌄</span>
				</button>
				{#if open === i}
					<div transition:slide={{ duration: 300 }}>
						<table>
							<tbody>
								{#each rows.slice(0, 18) as row}
									<tr class={row.kind}>
										<td>{row.label}</td>
										<td class="from mono">{row.from}</td>
										<td class="arr">→</td>
										<td class="to mono">{row.to}</td>
									</tr>
								{:else}
									<tr><td colspan="4" class="muted">Re-worded, same numbers.</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		{/each}
	</div>
{/if}

<style>
	.score {
		display: flex;
		gap: 40px;
		margin-bottom: 18px;
	}

	.score div {
		display: grid;
	}

	.n {
		font-size: 64px;
		line-height: 1;
		color: var(--devil);
	}

	.n.green {
		color: var(--workhorse);
	}

	.l {
		font-family: var(--mono);
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--ink-3);
	}

	.tabs {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin-bottom: 18px;
	}

	.notes {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		gap: 14px;
	}

	.n-card {
		background: var(--card);
		border-radius: 14px;
		padding: 16px 18px 14px;
		box-shadow: var(--shadow-sm);
		border-left: 4px solid var(--ink-3);
		position: relative;
	}

	.n-card.blocker { border-left-color: var(--devil); }
	.n-card.concern { border-left-color: var(--mustard); }

	.n-card .stamp {
		font-size: 21px;
		margin-bottom: 10px;
	}

	.nitpick .stamp, .concern .stamp {
		color: #9a6f0a;
	}

	.nitpick .stamp {
		color: var(--ink-3);
	}

	.resolved .stamp {
		opacity: 0.55;
	}

	.what {
		font-size: 14.5px;
		line-height: 1.45;
	}

	.fix {
		font-size: 13.5px;
		color: var(--ink-2);
		margin-top: 8px;
	}

	.fix .hand {
		color: var(--workhorse);
		font-size: 19px;
	}

	.foot {
		font-size: 10.5px;
		color: var(--ink-3);
		margin-top: 10px;
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}

	.res {
		margin-left: auto;
		color: var(--workhorse);
	}

	.dh {
		font-size: 34px;
		margin: 34px 0 14px;
	}

	.dh em {
		color: var(--devil);
	}

	.diffs {
		display: grid;
		gap: 10px;
	}

	.diff {
		overflow: hidden;
	}

	.dhead {
		width: 100%;
		display: grid;
		grid-template-columns: 34px auto 1fr auto 20px;
		gap: 14px;
		align-items: center;
		padding: 14px 18px;
		text-align: left;
	}

	.k, .pass {
		font-size: 11px;
		color: var(--ink-3);
	}

	.t {
		font-size: 23px;
	}

	.sum {
		font-size: 13.5px;
		color: var(--ink-2);
	}

	.chev {
		transition: transform 0.3s;
	}

	.chev.o {
		transform: rotate(180deg);
	}

	table {
		width: 100%;
		border-collapse: collapse;
		margin: 0 0 10px;
	}

	td {
		padding: 7px 18px;
		border-top: 1px dashed var(--rule);
		font-size: 14px;
	}

	.from {
		color: var(--ink-3);
		text-decoration: line-through;
		text-decoration-color: var(--devil);
		text-align: right;
		white-space: nowrap;
	}

	.to {
		color: var(--workhorse);
		font-weight: 500;
		white-space: nowrap;
	}

	.arr {
		color: var(--ink-3);
		width: 20px;
	}

	tr.add td:first-child::before {
		content: "+ ";
		color: var(--workhorse);
	}

	tr.del td:first-child {
		text-decoration: line-through;
		color: var(--ink-3);
	}

	.muted {
		color: var(--ink-3);
	}
</style>
