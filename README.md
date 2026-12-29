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
- `admin.html` — password-protected admin dashboard for dropdown options, DFA records, backups and Delete All
- `dfa-shared.js` — shared helpers for dropdown options, admin access, DFA IDs and revisions

## DFA ID and revisions

Each DFA gets one ID at creation: `DFA-YYYYMMDD-HHMMSS-V1` (local date and time).
REVUP keeps the `DFA-YYYYMMDD-HHMMSS` part and saves a copy under a new revision such as `-V2`.
Earlier revisions stay available and become read-only.

## TC Number

TC Number (Part Number) must be exactly 10 characters made up of letters (A-Z, a-z) and digits (0-9).
Spaces and symbols are not allowed. This applies on NEW DFA, REVUP and Edit Report.

## Admin access

The first time `admin.html` is opened in a browser, it asks you to create an admin password (at least 4 characters).
Only a salted hash is stored in `localStorage`. Admin asks for that password on every visit and reload.
The dashboard has Overview, Dropdowns, DFA Records, Backup, Settings (change password) and Danger Zone sections.
Because this is a static client-side app, that gate is a convenience control and not server-side security.

## Shared assets

Pages load `dfa-shared.js` and `theme.css` with a `?v=` version. Update that value in every page when either file changes, so returning visitors get the new file.
