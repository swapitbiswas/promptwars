import { streamNdjson } from "./stream.js"
import { CARD_META } from "./format.js"

// Live state of one table read, fed by NDJSON events from the engine
export class TableRead {
	transcript = $state([])
	cards = $state([])
	notes = $state([])
	revisions = $state([])
	speaking = $state(null)
	pass = $state(0)
	passOf = $state(3)
	mode = $state(null)
	modeNote = $state("")
	title = $state("")
	signoff = $state(null)
	playbook = $state(null)
	error = $state("")
	running = $state(false)
	brief = $state(null)
	controller = null

	card(id) {
		return this.cards.find(c => c.id === id)
	}

	async start(url, body) {
		this.running = true
		this.error = ""
		this.controller = new AbortController()
		try {
			await streamNdjson(url, body, evt => this.handle(evt), this.controller.signal)
		} catch (err) {
			if (err.name !== "AbortError") this.error = err.message || "The engine stopped talking."
		}
		this.running = false
		this.speaking = null
		return this.playbook
	}

	stop() {
		this.controller?.abort()
	}

	say(agent, text, aside = false) {
		this.transcript.push({ id: this.transcript.length, agent, text, aside })
		this.speaking = agent
	}

	handle(evt) {
		switch (evt.type) {
			case "mode":
				this.mode = evt.mode
				if (evt.note) this.modeNote = evt.note
				if (evt.brief) this.brief = evt.brief
				break
			case "title":
				this.title = evt.title
				break
			case "speak":
				this.say(evt.agent, evt.text, evt.aside)
				break
			case "card_dealt":
				this.cards.push({ ...evt.card, ...CARD_META[evt.card.id], state: "dealt", stamps: [], data: null, before: null, summary: "", source: null })
				break
			case "working": {
				const c = this.card(evt.card)
				if (c && c.state === "dealt") c.state = "working"
				break
			}
			case "card_done": {
				const c = this.card(evt.card)
				if (c) {
					c.state = "done"
					c.data = evt.data
					c.source = evt.source || null
				}
				break
			}
			case "pass":
				this.pass = evt.n
				this.passOf = evt.of
				this.speaking = "devil"
				break
			case "note": {
				this.notes.push(evt.note)
				const c = this.card(evt.note.card)
				if (c && evt.note.severity !== "nitpick") c.stamps.push({ id: evt.note.id, text: evt.note.stamp, severity: evt.note.severity, rot: (Math.random() * 14 - 10).toFixed(1), x: Math.round(Math.random() * 30), y: Math.round(Math.random() * 30) })
				this.speaking = "devil"
				break
			}
			case "returned": {
				const c = this.card(evt.card)
				if (c) c.state = "returned"
				break
			}
			case "revised": {
				const c = this.card(evt.card)
				if (c) {
					c.before = evt.before
					c.data = evt.after
					c.summary = evt.summary
					c.state = "revised"
					c.stamps = c.stamps.map(s => ({ ...s, fixed: true }))
				}
				this.revisions.push({ card: evt.card, before: evt.before, after: evt.after, summary: evt.summary, pass: this.pass })
				for (const id of evt.resolved || []) {
					const n = this.notes.find(x => x.id === id)
					if (n) n.resolved = true
				}
				break
			}
			case "signoff":
				this.signoff = evt
				break
			case "playbook":
				this.playbook = { ...evt.playbook, revisions: [...(evt.playbook.revisions || []), ...$state.snapshot(this.revisions)] }
				break
			case "error":
				this.error = evt.message
				break
		}
	}
}
