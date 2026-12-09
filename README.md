# Rehearsal.

*Your event, rehearsed by three AIs before it happens.*

---

## The idea

Every event goes wrong in the same three places. The **schedule**, when two things are booked for 3 PM and nobody left time to change the mic. The **money**, when decor quietly eats the food budget and nothing is held back for surprises. The **small things**, like the first-aid kit, the police permission or the clean-up crew, which nobody remembers until the day.

Ask one AI for a plan and you get a confident draft in seconds. But one AI rarely catches its own mistakes.

So **Rehearsal** doesn't just draft. It runs a *table read*: three agents with different jobs read the plan aloud, argue over it, and mark it up in red ink until it holds together. You give it four things (**event type, date, budget and guest count**) and get back a **run of show, a budget split and a checklist** that has already been tested.

---

## Who it's for

- **The cultural secretary** with 1,200 students, two stages, ₹3 lakh and a principal who wants the permission letters on Monday.
- **The workshop host** who needs 80 seats, two tea breaks, working Wi-Fi and certificates printed in time.
- **The parent** planning a birthday for 40 kids who wants the cake, the games and the return gifts to land in the right order.
- **The meetup organiser** who keeps under-ordering water.
- **The wedding planner** with an outdoor venue and no rain plan yet.

If you have a date, a budget and a guest list, Rehearsal is for you.

---

## How the trio works

```
           the brief
   type · date · budget · guests
   (+ hours, setting, city, theme, must-haves)
                │
                ▼
   ┌──────────────────────────┐
   │  MASTERMIND              │  reads the brief, deals five cards:
   │  the director            │  Shape the day · Split the money ·
   └────────────┬─────────────┘  Book & source · Make the list · Plan B
                │ deals
                ▼
   ┌──────────────────────────┐
   │  WORKHORSE               │  drafts every card: run of show, budget
   │  the stagehand           │  lines, per-head quantities, dated
   └────────────┬─────────────┘  checklist with owners, contingencies
                │ hands in
                ▼
   ┌──────────────────────────┐
   │  DEVIL'S ADVOCATE        │  red pen. blocker / concern / nitpick.
   │  the critic              │──┐ blockers & concerns send the card
   └────────────┬─────────────┘  │ back to the Workhorse to fix
                │ clean          └──────── up to 3 passes ◄──┘
                ▼
     MASTERMIND signs off with a readiness grade (A+ … C)
                │
                ▼
          THE PLAYBOOK
```

1. **The Mastermind** turns the brief into five cards and deals each one to the Workhorse.
2. **The Workhorse** drafts all five. The first draft is deliberately quick and rough, like any real first draft.
3. **The Devil's Advocate** marks it up. Every note has a **severity** (*blocker*, *concern* or *nitpick*), names the **card** it applies to, and says **how to fix it**. Blockers and concerns send the card back.
4. **The Workhorse revises**, and you see the **before → after** for every change: the old value struck through, the new one written in.
5. This repeats for **up to three passes**. Then the Mastermind signs off with a **readiness grade**: start at 100, subtract 15 for each blocker, 7 for each concern and 2 for each nitpick left unresolved, then convert the score to a letter grade.

Everything is **streamed to the browser as it happens**, so you watch the read-through as a screenplay on one side and a table of cards on the other.

### What the red pen checks

These checks are rules written in code, so they give the same answer every time:

| On the card | The red pen looks for |
|---|---|
| **Shape the day** | Time clashes · a day that runs past your finish time · starting before the doors open · long days with no break · segments with no buffer between them |
| **Split the money** | Lines that add up to more than the budget · no reserve fund · food spend per head too low to feed anyone · money left idle · a budget that is simply too lean (flagged honestly) |
| **Book & source** | Too few food portions for walk-ins · less than 1 litre of water per head · not enough chairs · no volunteers on the door for big crowds |
| **Make the list** | Missing venue booking, permissions, first aid, sound check, clean-up or thank-yous · *your own* must-haves missing from the plan · tasks already overdue |
| **Plan B** | Outdoor events with no rain plan · no answer to a power cut · nobody named for medical response |

When **Gemini** is connected, the Devil's Advocate adds its own review for the local, practical risks a rule can't see (winter dew in Kolkata, peak-season venue rates, a ban on sky lanterns). The rule-based repairs still run over anything the model writes, as a safety net.

If the model is slow, missing or out of quota, the **house playbook** takes over mid-run. It's a rule-based planner for fests, workshops, birthdays, weddings, meetups and conferences, so the show always goes on. The footer says which one you're watching.

---

## The prompts, in their own words

Rehearsal is careful with the model. A live read-through makes **three or four Gemini calls**, and each one is written for a single purpose. Everything that can be checked with arithmetic is left to code, and the model gets only what genuinely needs judgement.

### Three voices

Each agent has a short system prompt that sets its character as well as its job. The tone matters: these same voices write the lines you read in the screenplay.

> **MASTERMIND:** *"You are MASTERMIND, the calm director of a three-agent event planning team. You break work into cards and sign off on plans. Reply only with JSON. Keep lines under 30 words, warm and decisive."*
>
> **WORKHORSE:** *"You are WORKHORSE, a practical, meticulous event planner who does the actual drafting. Be realistic about prices in the given currency and city. Reply only with JSON matching the schema exactly."*
>
> **DEVIL'S ADVOCATE:** *"You are DEVIL'S ADVOCATE, a sharp, dry event-risk reviewer. Find real mistakes and risks a human organiser would regret. Reply only with JSON."*

Every prompt opens with the same brief, so the three agents never disagree about the facts. It includes today's date, so deadlines can be worked out from it:

```
Event: College fest (theme: retro) called "Spectrum '26"
Date: 2026-12-30. Window: 10:00–18:00. Setting: outdoor, in Kolkata.
Guests: 120. Total budget: 84000 INR. Today is 2026-12-09.
Must-haves from the organiser: live band, photo booth.
```

### Call one: the whole first draft, in a single pass

Instead of five separate calls, the Workhorse drafts **all five cards at once**. Each card has its own small schema, and they are combined into one response format:

```
Draft all five cards for this event:
- day: Shape the day — Lay out the run of show, minute by minute.
- money: Split the money — Divide the budget into lines that add up.
- source: Book & source — Work out quantities per head: food, water, chairs, helpers.
- list: Make the list — Every task, an owner and a due date counted back from the event.
- planB: Plan B — What goes wrong, and what we do when it does.
Rules: run of show inside 10:00–18:00; budget lines in INR summing to at most 84000;
checklist 10–16 items; quantities 5–9 items; planB 3–5 items.
"say" is one short in-character line about that card.

Also include "title": a short evocative event title (max 5 words), and "line":
one warm sentence from MASTERMIND to the team about this event.

Return JSON: {"title": string, "line": string,
  "day":   {"say": string, "segments": [{"start": "HH:MM", "end": "HH:MM", "title": string,
             "kind": "core"|"break"|"meal", "anchor": boolean, "note": string}]},
  "money": {"say": string, "lines": [{"label": string, "category": "food"|"venue"|…|"reserve",
             "amount": number, "note": string}]},
  "source": {…}, "list": {…}, "planB": {…}}
```

A few choices worth pointing out:
- **One call instead of five** saves quota and about forty seconds, and keeps the cards consistent with each other: the money matches the headcount, and the list matches the day.
- **The `say` field** asks the model to stay in character while it works, so the screenplay is written by the same call that does the planning.
- **`anchor: true`** marks moments that must not move (the chief guest, the cake, the prizes). The Show Runner relies on it when re-timing a late day.
- **Quantities come as per-head numbers plus a fixed amount**, not totals, so the guest slider can recount them without asking the model again.

### Call two: the red pen's second opinion

By the time the Devil's Advocate is asked anything, the coded checks have already marked up the draft. So it gets a narrower brief:

```
List up to 3 genuine risks a checklist robot would miss (cultural, local, practical).
Return JSON: {"notes": [{"card": "day"|"money"|"source"|"list"|"planB",
  "severity": "concern"|"nitpick", "stamp": "2-4 WORD STAMP", "title": string, "fix": string}]}
```

The phrase *"a checklist robot would miss"* does the work: it steers the model away from arithmetic the code already handles and towards dew on an outdoor stage in December, a lantern ban, or peak-season rates. The model can only raise *concerns* and *nitpicks*. **Blockers come only from the coded checks**, so a wrong model guess can never stop a plan. The two-to-four-word stamp is exactly what appears in red ink on the card.

### Call three: revision with the notes attached

Only the cards that came back are revised. Each one is sent with the Workhorse's own previous draft and the notes against it, then the important constraints are repeated:

```
The Devil's Advocate sent these cards back. Revise each one completely, fixing every note.
Budget must sum to at most 84000 and include a reserve; run of show must fit
10:00–18:00 with no overlaps.

Card money (Split the money) — your draft:
[{"label":"Stage, sound & lights","amount":17850,…}, …]
Notes to fix:
- [blocker] Lines add up to ₹1,00,000 against a ₹84,000 budget. Fix: Rebalance so the total fits.
- [concern] No reserve fund. Fix: Hold back 5–10% as a reserve.
```

### And a small one at the door

*Just describe it* first runs a rule-based parser over the sentence. If Gemini is connected, one extra call fills in what the parser missed:

```
You extract event planning briefs from a sentence.
Return JSON with only the fields you can infer: {"type": …, "date": "YYYY-MM-DD",
"budget": number, "guests": number, "city": string, "setting": …, "mustHaves": string}
```
*"Only the fields you can infer"* stops the model from inventing a budget nobody mentioned.

### What surrounds every call

- Every prompt ends with *"Respond with ONLY valid JSON. No prose, no markdown."*, and the reply is still stripped of code fences and parsed leniently.
- **`normalizeCard`** cleans each card: allowed values are enforced, text is trimmed, and a card that comes back too thin (fewer than three segments, say) is replaced by the house draft for that card alone.
- The **coded repairs always run afterwards**, so even a confident model can't leave a clash or an overspend in the plan.
- Timeouts of 25–50 seconds, one retry for the draft, and a **ten-minute pause after a rate-limit error**, during which the house playbook takes over mid-run.
- While a call is in progress, the agents keep the screenplay going with short in-character asides, so the screen never looks frozen.

---

## What you get

**Two ways in**
- A calm, one-question-at-a-time intake: illustrated event tiles, ₹ / $ / € with suggested budgets, keyboard friendly (Enter to continue).
- Or *just describe it*, e.g. "A farewell party for 60 seniors next Saturday evening, ₹50k, outdoors", and it fills in the form for you.

**The table read** (live)
- Screenplay transcript, typed line by line, with each character's name in capitals like a film script.
- A table of cards that are dealt, drafted, stamped in red ink ("OVER BY ₹16,000", "CLASH 11:00 AM", "FORGOT: FIRST AID"), shaken, sent back and revised.
- Pass counter, character portraits that light up when they speak, and a readiness seal that spins in.

**The playbook** (the result, laid out like a magazine)
- **Cover:** event title, date, guests, budget, problems caught, readiness stamp, live countdown to the day.
- **Run of show:** a timeline with buffers, marked clash-free and fits-the-window.
- **The money:** a coloured ribbon of every line. Edit an amount and the unlocked lines rebalance to the total; lock the lines you've already paid.
- **Quantities:** food portions, water, chairs and helpers, recalculated as you drag the guest count.
- **The list:** a checklist grouped from *Weeks before* to *After*, filterable by owner, with a satisfying strike-through. Your ticks are saved.
- **The red pen:** every catch, by severity, with before/after.
- **Plan B:** pinned if-this-then-that notes.
- **Stress test:** throw *rain on the day*, *+30% guests*, *a 20% budget cut* or *the chief guest an hour late* at the plan. The trio re-reads it and patches it live.

**Show Runner** (for the day itself)
- Press **▶ Run the show** for a full-screen cue card: the current segment in large type, time left, who's on duty, what's next with a countdown, and a bar of the whole day.
- **Rehearse it** with a simulated clock (scrub, play, 30× or 120×), or switch to **Live** on the day.
- **Running late?** Tap *+10, +20 or +30 min*. The Devil's Advocate re-times the rest of the day: it uses up the changeover gaps first, then shortens flexible segments (never the chief guest, the cake or the prizes). It shows the old times crossed out and the new times in green, and says plainly if the day can no longer fit.
- *Skip segment* and *Done early* save the minutes for later. Space moves to the next segment, Esc exits.

**Take it with you:** a print-ready playbook, Markdown export, `.ics` calendar export with every task, an archive of past rehearsals, and keyboard shortcuts (`N` new, `A` archive, `P` print, `Esc` close). Works on phones and respects reduced-motion settings.

---

## Under the hood

The stack is deliberately small.

| | |
|---|---|
| **Front end** | **Svelte 5** + **Vite**, plain JavaScript, hand-written CSS with custom properties, SVG charts. No UI framework and no CSS framework, which keeps the bundle around 50 KB gzipped. |
| **Type** | *Instrument Serif* for headlines, *Geist* for the interface, *Caveat* for the red pen. |
| **Engine** | **Node.js with zero npm dependencies** (`node:http`, ES modules). Serves the API and the built site from one process. |
| **Streaming** | **NDJSON** over a single `POST`: each line is one event (`speak`, `card_dealt`, `card_done`, `note`, `returned`, `revised`, `pass`, `signoff`, `playbook`). The browser reads it with `fetch` and a `ReadableStream`. |
| **AI** | **Google Gemini** through the Interactions API (`x-goog-api-key` header), with a timeout, one retry, lenient JSON parsing and a 10-minute pause after a rate-limit error. |
| **Shipping** | A small `node:alpine` **Dockerfile** that listens on `$PORT`, ready for Cloud Run or any container host. |

```
engine/              zero-dependency Node
  app.mjs            the request handler: routes, NDJSON streaming, static files, .env loader
  server.mjs         long-running node:http server (local, Docker, Railway)
  trio.mjs           the read-through loop + stress tests
  redPen.mjs         the Devil's Advocate's checks and the readiness grade
  playbook.mjs       event templates, first drafts, repairs
  retime.mjs         re-timing the rest of the day
  gemini.mjs         Gemini Interactions API client
  intake.mjs         sentence → brief
  clock.mjs          time helpers
api/index.mjs        Vercel serverless entry (same handler)
web/                 Svelte 5 + Vite
  src/components/    Home · Intake · TableRead · Playbook · RunOfShow · Money ·
                     Quantities · TheList · RedPen · PlanB · ShowRunner · Portrait
  src/lib/           stream reader · rehearsal state · archive · exports · formatting
```

### Endpoints

| | |
|---|---|
| `POST /api/rehearse` | brief → NDJSON stream of the whole table read |
| `POST /api/stress` | playbook + scenario (`rain`, `+30% guests`, `budget cut`, `late chief guest`) → NDJSON |
| `POST /api/retime` | remaining run of show + minutes late → re-timed schedule with notes |
| `POST /api/parse` | a sentence → a structured brief |
| `GET /api/health` | engine mode, model, quota status |

---

## Run it

```bash
cd hackathon2
npm install
cp .env.example .env      # add GEMINI_API_KEY to go live, or leave it empty for the house playbook
npm run build
npm start                 # → http://localhost:8092
```

For development, `npm run dev` runs the engine with `--watch` on `:8092` and Vite on `:5182` (proxying `/api`).

| Variable | Meaning |
|---|---|
| `GEMINI_API_KEY` | Google Gemini key. Optional. Without it, the house playbook runs. |
| `MODEL` | Gemini model id (default `gemini-3.5-flash`) |
| `PORT` | Port to listen on (default `8092`; Cloud Run sets it) |
| `FORCE_HOUSE` | Set to `1` to always use the house playbook |

### Deploy

One handler (`engine/app.mjs`) serves two hosts. On a long-running server, `engine/server.mjs` wraps it in `node:http`. On Vercel, `api/index.mjs` exposes it as a serverless function.

**Railway** reads `railway.json` and builds the `Dockerfile`.
1. Push this folder to GitHub, then *New Project → Deploy from GitHub repo* (or `railway up` from this folder).
2. Add the variable `GEMINI_API_KEY` (and optionally `MODEL`). Railway provides `PORT`.
3. Generate a domain under *Networking*. Railway checks health at `/api/health`.

**Vercel** reads `vercel.json`.
1. Import the repo (framework preset **Other**) or run `vercel` from this folder.
2. Add `GEMINI_API_KEY` (and optionally `MODEL`) under *Environment Variables* and redeploy.
3. The Svelte build is served from `web/dist`. Every `/api/*` call goes to one Node function that streams NDJSON, with a 300-second limit because a live table read takes a minute or so.

**Anywhere with Docker**
```bash
docker build -t rehearsal .
docker run -p 8092:8092 -e GEMINI_API_KEY=YOUR_KEY rehearsal
```

---

## Try it in ninety seconds

1. **Start a rehearsal**, pick **College fest**, press Enter through the date, guests and budget, and choose **Outdoor**.
2. Watch the table read: the red pen catches a clash, an overspend, no rain plan and a forgotten first-aid kit. The cards go back and come back fixed.
3. On the playbook, drag the **guest count** in *Quantities* and watch plates and water recount.
4. Lock a line in **The money** and change another; everything else rebalances.
5. Hit **Stress-test it → Rain on the day** and watch Plan B rewrite itself.
6. Press **▶ Run the show**, play the day at 120×, then tap **+30 min**. The rest of the day re-times without touching the cake or the chief guest.

---

## What's next

A shared playbook for the whole committee, reminders sent to task owners, real vendor quotes compared against the budget, and multi-day festivals across several venues.

*Made for PromptWars × Syntax Squad. Problem statement: "The Agent Trio (AI Event Planner)".*
