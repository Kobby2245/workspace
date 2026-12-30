# Workspace

A personal planner, journal, library, study and goals app where everything is one linked system.
Plain HTML, CSS and JavaScript modules: no build step and no third-party packages.

## Run it here
`python -m http.server 4173 --bind 127.0.0.1` in this folder, then open http://localhost:4173

## Put it online
Upload this folder to any static HTTPS host. `tests/` can be left out. Bump `VERSION` in `sw.js` on each release.

## Sync
- `js/config.js` holds the Supabase address and publishable key. Both are safe to ship; row-level security protects the data.
- `supabase/schema.sql` is the full database setup, already applied.
- Accounts are created by the owner in the Supabase dashboard: Authentication > Users > Add user.

## How it fits together
| File | Job |
|---|---|
| `js/logic.js` | Rules: dates, capture parsing, repeats, streaks, flashcard timing, import |
| `js/store.js` | On-device storage, links between items, version history |
| `js/sync.js` | Two-way sync, newest edit wins per item |
| `js/actions.js` | What crosses areas: Today, goal progress, completing tasks |
| `js/editor.js` | Writing, `[[` links, turning lines into tasks and flashcards |
| `js/views/` | One file per section |

## Tests
Open `/tests/index.html` (rules) and `/tests/sync.html` (sync). `tests/seed.js` loads sample data on localhost only.
