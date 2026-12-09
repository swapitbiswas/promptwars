<script>
	let { agent = "mastermind", size = 64, active = false, still = false } = $props()
</script>

<span class="portrait {agent}" class:active class:still style="--s:{size}px">
	<svg viewBox="0 0 80 80" width={size} height={size} aria-hidden="true">
		{#if agent === "mastermind"}
			<circle cx="40" cy="40" r="38" fill="#d9def8" />
			<circle class="orbit" cx="40" cy="40" r="27" fill="none" stroke="#2742d9" stroke-width="1.5" stroke-dasharray="3 5" />
			<circle cx="40" cy="44" r="15" fill="#2742d9" />
			<path d="M27 28 L33 18 L40 26 L47 18 L53 28 Z" fill="#d9a21b" />
			<circle class="eye" cx="34.5" cy="43" r="2.4" fill="#f5efe4" />
			<circle class="eye" cx="45.5" cy="43" r="2.4" fill="#f5efe4" />
			<path d="M35 50 Q40 53 45 50" stroke="#f5efe4" stroke-width="2" fill="none" stroke-linecap="round" />
		{:else if agent === "workhorse"}
			<circle cx="40" cy="40" r="38" fill="#d7e4d6" />
			<rect x="22" y="26" width="36" height="34" rx="7" fill="#1f6b4f" />
			<rect class="bar b1" x="28" y="51" width="6" height="4" rx="1.5" fill="#d9a21b" />
			<rect class="bar b2" x="37" y="51" width="6" height="4" rx="1.5" fill="#f5efe4" />
			<rect class="bar b3" x="46" y="51" width="6" height="4" rx="1.5" fill="#d9a21b" />
			<rect x="28" y="20" width="24" height="7" rx="3.5" fill="#1c1917" />
			<circle class="eye" cx="33" cy="38" r="2.6" fill="#f5efe4" />
			<circle class="eye" cx="47" cy="38" r="2.6" fill="#f5efe4" />
		{:else}
			<circle cx="40" cy="40" r="38" fill="#f3d5c8" />
			<path d="M24 30 L28 14 L35 27 Z" fill="#1c1917" />
			<path d="M56 30 L52 14 L45 27 Z" fill="#1c1917" />
			<path d="M40 22 L60 60 L20 60 Z" fill="#e2412b" stroke-linejoin="round" />
			<path d="M32 44 l6 2" stroke="#f5efe4" stroke-width="2.5" stroke-linecap="round" />
			<path d="M48 44 l-6 2" stroke="#f5efe4" stroke-width="2.5" stroke-linecap="round" />
			<path class="pen" d="M54 64 L70 48" stroke="#1c1917" stroke-width="4" stroke-linecap="round" />
			<path class="pen" d="M70 48 L73 45" stroke="#e2412b" stroke-width="4" stroke-linecap="round" />
		{/if}
	</svg>
</span>

<style>
	.portrait {
		display: inline-grid;
		place-items: center;
		border-radius: 50%;
		width: var(--s);
		height: var(--s);
		transition: transform 0.5s var(--spring), box-shadow 0.4s var(--ease), filter 0.4s;
		filter: saturate(0.85);
		flex-shrink: 0;
	}

	.portrait.active {
		transform: scale(1.08) rotate(-3deg);
		filter: none;
		box-shadow: 0 0 0 4px var(--paper), 0 0 0 6px currentColor, 0 16px 30px -10px rgba(28, 25, 23, 0.4);
	}

	.mastermind { color: var(--mastermind); }
	.workhorse { color: var(--workhorse); }
	.devil { color: var(--devil); }

	.orbit {
		transform-origin: 40px 40px;
		animation: spin 18s linear infinite;
	}

	.active .orbit {
		animation-duration: 4s;
	}

	.eye {
		transform-origin: center;
		transform-box: fill-box;
		animation: blink 5s infinite;
	}

	.active .bar {
		animation: bounce 0.7s ease-in-out infinite;
		transform-box: fill-box;
		transform-origin: bottom;
	}

	.b2 { animation-delay: 0.12s !important; }
	.b3 { animation-delay: 0.24s !important; }

	.active .pen {
		animation: scribble 0.5s ease-in-out infinite alternate;
		transform-origin: 54px 64px;
	}

	.still * {
		animation: none !important;
	}

	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	@keyframes blink {
		0%, 92%, 100% { transform: scaleY(1); }
		95% { transform: scaleY(0.1); }
	}

	@keyframes bounce {
		0%, 100% { transform: scaleY(1); }
		50% { transform: scaleY(2.4); }
	}

	@keyframes scribble {
		from { transform: rotate(-6deg); }
		to { transform: rotate(8deg); }
	}
</style>
