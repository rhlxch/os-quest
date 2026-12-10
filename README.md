# OS Quest

A gamified revision game for Operating Systems (GATE-style). It runs entirely in the browser, with no server, no build step and no dependencies.

- **Six stations**: Processes, Scheduling, Sync, Memory, Deadlock, Files. Each station shows a mastery ring based on your last 10 answers.
- **Concept questions**: 68 multiple-choice questions, each with an explanation.
- **Endless numericals**: 19 seeded generators produce fresh problems with step-by-step solutions, Gantt charts and page-frame tables. They cover fork counting, FCFS/SJF/SRTF/RR/priority scheduling, burst prediction, page-table size, multi-level paging, address translation, TLB EMAT, demand-paging EAT, FIFO/LRU/OPT replacement, inverted page tables, Banker's algorithm, minimum resources, inode max file size, FAT and bit-vector sizes, linked allocation, and disk I/O counts.
- **Game layer**: XP and ranks, streak bonuses, a daily goal, badges, a 10-question boss round with 3 lives, and a mistakes queue that re-asks every question you got wrong until you get it right.

Progress is stored in the browser's `localStorage`, so it stays on one device and one browser.

## Files

| File | What it is |
|---|---|
| `index.html` | Page layout and styles |
| `app.js` | Game logic, rendering, saving progress |
| `gen.js` | Seeded problem generators (scheduling simulator, page replacement, Banker's, ...) |
| `bank.js` | Concept question bank |
| `.nojekyll` | Tells GitHub Pages to serve the files as-is |

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy on GitHub Pages

1. Create a new repository on GitHub, for example `os-quest`.
2. Push these files to it:

   ```bash
   git init
   git add .
   git commit -m "OS Quest"
   git branch -M main
   git remote add origin https://github.com/<your-username>/os-quest.git
   git push -u origin main
   ```

3. On GitHub, open the repository's **Settings → Pages**. Under *Build and deployment*, set **Source** to *Deploy from a branch*, choose **main** and **/ (root)**, then click **Save**.
4. After about a minute the site is live at `https://<your-username>.github.io/os-quest/`.

To update the site later, commit and push again; Pages redeploys automatically.

## Adding questions

- **Concept question**: add an entry to the array in `bank.js`. The fields are `id` (unique), `u` (station: `p`, `s`, `c`, `m`, `d` or `f`), `q` (question), `o` (options), `a` (index of the correct option) and `e` (explanation). Options are shuffled when shown.
- **Numerical generator**: add a function to `gen.js` that takes a seed and returns a question object, then register it in `GEN` and in `BY_UNIT` for its station.
