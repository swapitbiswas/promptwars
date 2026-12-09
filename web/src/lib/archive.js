const KEY = "rehearsal.archive.v1"

export function loadArchive() {
	try {
		return JSON.parse(localStorage.getItem(KEY) || "[]")
	} catch {
		return []
	}
}

export function saveToArchive(playbook) {
	const list = loadArchive().filter(p => p.id !== playbook.id)
	list.unshift({ ...playbook, savedAt: new Date().toISOString() })
	localStorage.setItem(KEY, JSON.stringify(list.slice(0, 12)))
	return loadArchive()
}

export function removeFromArchive(id) {
	localStorage.setItem(KEY, JSON.stringify(loadArchive().filter(p => p.id !== id)))
	return loadArchive()
}

export function loadChecks(id) {
	try {
		return JSON.parse(localStorage.getItem(`rehearsal.checks.${id}`) || "{}")
	} catch {
		return {}
	}
}

export function saveChecks(id, map) {
	localStorage.setItem(`rehearsal.checks.${id}`, JSON.stringify(map))
}
