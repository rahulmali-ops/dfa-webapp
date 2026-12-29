# DFA - Design for Assembly

Design for Assembly web app (static HTML/CSS/JS). Data is stored in the browser `localStorage`.

## Run locally

```bash
python -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/

See `RUN-LOCALHOST.md` for details.

## Pages

- `index.html` — start / selection
- `revup.html` / `newdfa.html` — DFA intake
- `pfd.html` — process flow (image, **step name**, description)
- `amr-requirements.html` — AMR statuses
- `amr-facility-analysis.html` — facility impact by category
- `report.html` — report + A4 PDF export
- `all-dfas.html` — all DFAs table, one row per revision
- `admin.html` — admin-only dropdown options and Delete All
- `dfa-shared.js` — shared helpers for dropdown options, admin access, DFA IDs and revisions

## DFA ID and revisions

Each DFA gets one ID at creation: `DFA-YYYYMMDD-HHMMSS-V1` (local date and time).
REVUP keeps the `DFA-YYYYMMDD-HHMMSS` part and saves a copy under a new revision such as `-V2`.
Earlier revisions stay available and become read-only.

## Admin access

`admin.html` asks for an admin passcode on first use and stores only a salted hash in `localStorage`.
Because this is a static client-side app, that gate is a convenience control and not server-side security.
