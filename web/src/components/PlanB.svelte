<script>
	let { items = [] } = $props()
	const TINTS = ["#f6e3a8", "#f3d5c8", "#d7e4d6", "#d9def8", "#ead7ef"]
</script>

<div class="board">
	{#each items as p, i (p.id || i)}
		<article class="note" style="--t:{TINTS[i % TINTS.length]}; --r:{((i * 37) % 7) - 3}deg; --i:{i}">
			<span class="pin" aria-hidden="true"></span>
			<p class="kicker">If</p>
			<h4>{p.risk}</h4>
			<p class="kicker then">Then</p>
			<p class="resp">{p.response}</p>
			<p class="owner hand">— {p.owner}</p>
		</article>
	{/each}
</div>

<style>
	.board {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 22px;
		padding: 10px 4px;
	}

	.note {
		position: relative;
		background: var(--t);
		padding: 26px 20px 18px;
		transform: rotate(var(--r));
		box-shadow: 0 14px 24px -16px rgba(28, 25, 23, 0.5);
		transition: transform 0.5s var(--spring);
	}

	.note:hover {
		transform: rotate(0) scale(1.03);
		z-index: 2;
	}

	.pin {
		position: absolute;
		top: 8px;
		left: 50%;
		width: 14px;
		height: 14px;
		margin-left: -7px;
		border-radius: 50%;
		background: var(--devil);
		box-shadow: 0 2px 3px rgba(0, 0, 0, 0.3), inset -2px -2px 0 rgba(0, 0, 0, 0.15);
	}

	h4 {
		font-size: 26px;
		margin: 2px 0 12px;
	}

	.then {
		margin-top: 4px;
	}

	.resp {
		font-size: 14.5px;
		line-height: 1.45;
	}

	.owner {
		font-size: 22px;
		text-align: right;
		margin-top: 8px;
	}
</style>
