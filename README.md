# Asset Factory — Storyboard & Costing Studio (web app)

© 2026 A. Markantonatos. All rights reserved. Unauthorised distribution is prohibited.

A browser-based studio for Amazon AU VCEP storyboards and costing. Runs on
GitHub + Netlify, so you update it whenever you like and everyone sees the change.

---

## Getting it live (once, ~10 minutes)

**1. Put it on GitHub**
- Create a new repository (private is fine) at github.com.
- Upload every file in this folder to the repo — `index.html`, `app.js`,
  `engine.js`, `ip-notice.js`, `styles.css`, `netlify.toml`, `LICENSE.txt`.
  (On github.com: "Add file" → "Upload files" → drag them all in → Commit.)

**2. Connect Netlify**
- Sign in to netlify.com with your GitHub account (free).
- "Add new site" → "Import an existing project" → pick your repo.
- Leave the build command empty; publish directory is `.` (already set in
  `netlify.toml`). Click Deploy.
- Netlify gives you a URL like `af-studio.netlify.app`. That's the app.

**3. Updating it later**
- Change a file in the GitHub repo (edit on github.com or push from your machine).
- Netlify rebuilds automatically within a minute. Everyone has the new version.

That's the whole point of this setup: one change, everyone updated.

---

## Access

- **Staff code** to enter: `AF_STAFF_023`
- **Admin code** for the costing calculator: `Asset23B`

**Important, honest note on security.** These codes are a front-door lock — they
stop casual or unauthorised use, which is the goal. But any code shipped to a web
browser can, in principle, be extracted by a determined technical person. For a
true vault (codes that genuinely can't be read from the page), the check needs to
run on a server — Netlify supports this free with a small "serverless function",
and it can be added later without rebuilding the app. Until then, treat the codes
as a staff gate, not bank-grade security, and don't make the repo public.

---

## What it does

**Details** — DROP number → assigns the QU job code. Set DROP 14, index 3 →
`QU-1403_AMZN_AF_AU`. Category → treatment seeds the storyboard.

**Storyboard** — beat cards, click a thumbnail to attach a reference image.

**Timeline (seconds)** — per-beat machine, shot detail and seconds. Everything in
seconds. Colour bar + running total against the treatment's recommended band.

**Models & hire** — model type, usage block, and a day-part selector
(Hourly / Half day / Full day) on your agency terms:
$225/h + 15% agency + 12% super (both on base) + GST, 2-hour minimum.
- 2h = $571.50 ex-GST ($628.65 inc)
- Half day = $1,143.00 ex-GST ($1,257.30 inc)
- Full day = $2,286.00 ex-GST ($2,514.60 inc)

**Costing** — full job total, feeding from treatment base + extra features +
model hire + usage block + GST. Flags provisional rates and usage-rights.

**Catalogue** — every saved job listed with its QU, ASIN, treatment and total.

**Admin (locked)** — edit every base fee: video types, Show Me, fitting, WB,
per-feature, model hourly, agency %, super %, usage blocks, GST. Saved changes
flow straight into costing.

---

## Saving your work — how it actually works

A website cannot silently write to your Mac or your Google Drive — no site can,
for security reasons. So saving works in three complementary ways:

1. **Autosave** — every edit is saved to this browser instantly. Close the tab,
   come back, your job is still there. (Top-right shows "saved".)
2. **Download job** — writes a `.afjob` file (your job + its images, one file).
   Keep it, email it, or **commit it to the GitHub repo** as your permanent
   catalogue. "Open .afjob" loads one back.
3. **Catalogue** — an in-browser list of saved jobs you can reopen or download.

To use GitHub as the shared catalogue: Download each finished job and add the
`.afjob` files to a `jobs/` folder in the repo. That gives you a versioned,
shared, permanent record — and because each file carries its own images, it's
self-contained.

**Google Drive:** the app is structured so Drive sign-in can be added later (it
needs a Google client ID — a one-time setup). Until then, saving a downloaded
`.afjob` into your Drive folder works exactly like any other file.

---

## CSV

- **Import CSV** — populate the whole storyboard from a spreadsheet. Recognised
  columns (any order): Title/Feature, Shot detail, Angle, Machine/Camera, Seconds.
- **Export CSV** — writes the storyboard as a spreadsheet (image filename
  referenced, since CSV is text and can't hold pictures).

---

## Files

| File | What it is |
|---|---|
| `index.html` | the app page |
| `engine.js` | costing model, QU logic, treatments (all seconds) |
| `app.js` | the controller — gate, tabs, autosave, CSV, catalogue |
| `styles.css` | styling |
| `ip-notice.js` | authorship / IP notice (embedded, not shown in UI) |
| `netlify.toml` | Netlify config |
| `LICENSE.txt` | proprietary licence |

Authorship and the "unauthorised distribution prohibited" notice by
A. Markantonatos are embedded in the header of every source file and in a
machine-readable marker in `ip-notice.js`. They are not shown in the app UI.
