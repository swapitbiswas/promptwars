# Putting Rehearsal online

Rehearsal ships ready for two hosts. **Railway** runs the Docker image (`Dockerfile` + `railway.json`). **Vercel** serves the Svelte build and runs the engine as a function (`vercel.json` + `api/index.mjs`). Pick one, or do both.

You'll need Node.js 20+, a GitHub account and, to go live with AI, a Gemini key from https://aistudio.google.com/apikey. Without a key, the house playbook runs everything offline.

---

### 1 · Try it on your machine

```bash
cd rehearsal
cp .env.example .env         # put your key after GEMINI_API_KEY=
npm install
npm run build
npm start                    # → http://localhost:8092
```

Press **Start a rehearsal**, answer the questions, and watch the table read finish.

### 2 · Put it on GitHub

Make an empty repository on GitHub (don't tick README or .gitignore), then:

```bash
git init
git add .
git commit -m "Rehearsal: an event planner rehearsed by three AI agents"
git branch -M main
git remote add origin https://github.com/<you>/rehearsal.git
git push -u origin main
```

`.env` is ignored by git, so the key stays on your machine. Run `git status` before committing to be sure.

### 3 · Railway

1. https://railway.com → **New Project** → **Deploy from GitHub repo** → choose `rehearsal`.
2. Railway reads `railway.json` and builds the Dockerfile on its own.
3. Under **Variables**, add `GEMINI_API_KEY` (your key) and `MODEL` = `gemini-3-flash-preview`.
4. **Settings → Networking → Generate Domain.**
5. When the deploy turns green (Railway checks `/api/health`), open the link.

### 4 · Vercel

1. https://vercel.com → **Add New… → Project** → import `rehearsal`.
2. Framework preset: **Other**. Leave the build settings untouched; `vercel.json` provides them.
3. Under **Environment Variables**, add `GEMINI_API_KEY` and `MODEL` = `gemini-3-flash-preview`.
4. **Deploy**, then open the `.vercel.app` address.
5. Changed a variable later? **Deployments → ⋯ → Redeploy.**

The engine runs as a single function with a 300-second limit, because a live read-through with Gemini takes about a minute. If your Vercel plan won't accept 300, change `maxDuration` to `60` in `vercel.json`, though a slow live run may then stop early.

### 5 · Check it

- `https://<your-site>/api/health` should report `"mode":"gemini"`, or `"house"` if there's no key.
- The footer of the playbook says *Rehearsed on Gemini* or *Rehearsed on the house playbook*.
- Try **Stress-test it** and **▶ Run the show**.

### When something's off

- **Always says house playbook:** check the variable is spelled `GEMINI_API_KEY`, then redeploy.
- **Gemini 429:** the free quota is spent. Rehearsal quietly finishes on the house playbook and tries Gemini again after ten minutes.
- **Gemini 404 for the model:** set `MODEL` to one your key can reach (`gemini-3-flash-preview`, `gemini-3.5-flash`).
- **Railway can't reach the app:** don't set `PORT` yourself; Railway provides it.

### Elsewhere

```bash
docker build -t rehearsal . && docker run -p 8092:8092 -e GEMINI_API_KEY=YOUR_KEY rehearsal
gcloud run deploy rehearsal --source . --allow-unauthenticated --set-env-vars GEMINI_API_KEY=YOUR_KEY
```
