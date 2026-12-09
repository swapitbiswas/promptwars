// POST JSON, read the NDJSON response line by line
export async function streamNdjson(url, body, onEvent, signal) {
	const res = await fetch(url, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
		signal,
	})
	if (!res.ok || !res.body) throw new Error(`Engine replied ${res.status}`)
	const reader = res.body.getReader()
	const decoder = new TextDecoder()
	let buffer = ""
	while (true) {
		const { value, done } = await reader.read()
		if (done) break
		buffer += decoder.decode(value, { stream: true })
		let nl
		while ((nl = buffer.indexOf("\n")) >= 0) {
			const line = buffer.slice(0, nl).trim()
			buffer = buffer.slice(nl + 1)
			if (line) {
				try {
					onEvent(JSON.parse(line))
				} catch (err) {
					console.warn("bad line", err)
				}
			}
		}
	}
	if (buffer.trim()) onEvent(JSON.parse(buffer))
}
