# Masareef — مصاريف

A personal expense tracker that lives on your phone. Installable app, works offline, no account, no server, no ads.

## What it does

- **Log a spend in one tap** — amount, category, date, optional note.
- **Receipt photos** — take a picture with the camera; it is compressed and stored with that expense and survives reloads.
- **Month view** — total, budget bar, where the money went by category, day-by-day list. Swipe the arrows for other months.
- **Insights** — top category and its share, this month vs last month with the % change, average per day, biggest single expense, unusually large expenses for their category, most expensive weekday, no-spend days.
- **Statement import** — bank PDF, wallet or InstaPay screenshot (OCR), CSV, or pasted text. It reads date / description / amount per line, guesses the category, and shows a review list with checkboxes. Nothing is saved until you tap *Add selected*. Each import is recorded in the statement log.
- **Arabic + English** (RTL supported), EGP by default, dark mode follows the phone.
- **Backup** — export everything (receipts included) as JSON, restore it on another phone, or export CSV for a spreadsheet.

## Where the data lives

In the browser's IndexedDB on the device, and the app asks the browser for persistent storage so Android does not evict it. Nothing is uploaded anywhere. If the browser data is cleared, the data is gone — that is what the JSON backup is for.

## Running it locally

Any static server works:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Statement import loads PDF.js and Tesseract.js from a CDN on demand, so that step needs a connection the first time. Everything else works offline.

## Files

```
index.html            shell + bottom navigation
css/app.css           styles (light/dark, RTL-aware)
js/db.js              IndexedDB: expenses, receipts, settings, statement log, backup
js/parse.js           statement text -> transactions (dates, amounts, debit/credit, category guess)
js/importer.js        PDF text extraction (pdf.js), image OCR (tesseract.js), CSV
js/insights.js        month maths and the insight lines
js/ui.js              home, add/edit sheet, receipt viewer
js/pages.js           insights, import, settings pages
js/i18n.js            English / Arabic strings
js/main.js            boot, navigation, install prompt
sw.js                 offline cache
manifest.webmanifest  installable app metadata
```

## Optional cloud sync (Supabase)

The app is local-first: every write lands in the phone's database first and never waits for a network. A Supabase project is only a backup/sync layer on top:

- sign in with the owner's email (magic link), so rows are private per user via row level security
- an outbox of unsynced changes is kept in IndexedDB; when the network is up the app pushes it and pulls anything new
- last write wins on `updated_at`, deletes are soft (`deleted = true`) so a delete on one phone does not come back from the other
- a paused or unreachable project pauses syncing only; logging, statements and insights keep working

Schema: `docs/supabase.sql`. Run it in the app's own project, never in the store projects.

## Sync notes for plain Postgres (Neon)

`docs/neon.sql` is the Postgres version of the schema: `app_user`, `category`, `entry`, `receipt`, `statement_import`, every row owned by one user, RLS on all four data tables keyed on `app.user_id`.

Rules the app follows either way:

1. A spend is written to the phone first. The screen updates from local data, never from the network.
2. An outbox row goes into IndexedDB in the same transaction. Sync is a background loop: push the outbox, then pull anything with a newer `updated_at`.
3. Deletes are soft (`deleted = true`) so a delete on one phone cannot come back from another.
4. Any failure - database asleep, no network, bad credentials - only leaves the outbox longer. It never blocks logging and never drops an entry.
5. Receipts and statement files travel as bytes, compressed before upload.

Security: a browser cannot open a Postgres socket. Neon's HTTPS driver can, but a connection string inside a public page is readable by anyone who opens the page. So either the connection lives on a small proxy, or the app encrypts each row with a key derived from a passphrase he types once per device. That decision is his; the app is fully usable without sync in the meantime.
