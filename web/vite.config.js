import { defineConfig } from "vite"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import { fileURLToPath } from "node:url"

export default defineConfig({
	root: fileURLToPath(new URL(".", import.meta.url)),
	plugins: [svelte()],
	server: {
		port: 5182,
		proxy: { "/api": { target: "http://localhost:8092", changeOrigin: true } },
	},
	build: { outDir: "dist", emptyOutDir: true },
})
