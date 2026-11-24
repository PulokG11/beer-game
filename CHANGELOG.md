# Changelog

Each release is a git tag. Roll back a file with `git checkout <tag> -- <path>`; roll back everything with `git checkout <tag>`.

## v0.5.0-portal — Facilitator Portal

### Added
- **Facilitator Portal** (`/admin/`, modelled on the Cake Game's facilitator panel): themed sign-in gate shared by every `/admin` page, header with live server-clock indicator, stat cards, live leaderboard (team cost and bullwhip ratio), team list with filters (All / Champions / Express / In lobby / Live / Finished) and per-team Start, Pause/Resume, Skip summary, Reset, Watch and Delete, an add/remove-player manager for incomplete Champions teams, CSV downloads (team results and round-by-round data) and a collapsible settings editor. Components live in `components/portal/`.
- Commands `removePlayer` (lobby only) and `adminStatus`.
- `npm run test:portal` (`scripts/e2e-portal.mjs`).

### Changed
- The facilitator password is stored as a salted scrypt hash (`session_settings.admin_password_hash`). The old plaintext value is accepted once and replaced by a hash on the first successful login. New passwords need 8+ characters and cannot be the default. The portal warns while the default is in use.
- Failed facilitator logins are throttled (8 per minute per client, per server instance) and return HTTP 429.
- The per-game page is now behind the same sign-in gate. The browser-side "watchdog" was removed because the server ticker already advances rounds.

### Rollback
`git checkout v0.4.1-deploy-verify` restores the previous admin page. The `admin_password_hash` column is additive and can stay.

## v0.4.1-deploy-verify

### Fixed
- After a deploy that changed only files *imported* by the Function entry, the previous code kept serving traffic for a while. The Function now carries the commit SHA (`BUILD_SHA`, shown on `GET /health`) and the deploy workflow waits until `/health` reports the commit it just deployed, failing the run otherwise.

### Verified
- `npm run test:modes` passes 33/33 against the live Neon Function, including a lobby auto-started by the server ticker and a full solo game finished with no client connected (F-03 in Neon's real runtime).

## v0.4.0-modes — Champions and Express modes, lager-label redesign

### Added
- **Mode picker** on the first screen.
- **Express Mode:** no email (random browser id + optional nickname), automatic teams, no facilitator. 1 to 4 humans per team; AI bots take the remaining roles. Role choice: Manufacturer, Distributor, Wholesaler, Retailer or Random. A lobby starts when the team is full, when any player presses *Start now*, or after a 45 s countdown (driven by the server ticker). Once every human has ordered, the bots order immediately so a solo game does not wait for the timer. Bots use a damped base-stock policy (`getSmartBotOrder`).
- Commands `expressJoin` / `expressStart`; `GameConfig.mode`, `GameState.lobbyDeadline`.
- **Redesign:** gold / bottle-green / label-red / coastal-blue palette, Bebas Neue + Barlow + Alfa Slab fonts, original SVG logo, bottle, glass, lime, hop, role and mode icons (`components/Brand.tsx`), favicon, new hero, lobby and mode cards.
- `npm run test:modes` (`scripts/e2e-modes.mjs`).

### Changed
- **Champions Mode** (the existing mode) is now strictly facilitator-driven: a team cannot start until it has 4 players, only the facilitator can start it (single team or "Start all", which skips incomplete teams), and bots are never added. The "allow players to self-start" setting and the *Fill bots* button were removed.
- Champions matching (`assign_player_atomic`) ignores Express lobbies; team numbers are shared across both modes under one lock.
- The admin list shows each game's mode and player count; Express games need no facilitator action.

### Fixed
- Under 10+ simultaneous joins, a transaction borrowed a second pool connection for settings and could starve the pool and be killed as "idle in transaction". Settings are now read on the transaction's own connection, and the pool has an error handler.


### Rollback
`git checkout v0.3.1-reliability` restores the single-mode game with the original look.

## v0.3.1-reliability — TADD findings F-03 and F-05

### Fixed
- **F-05 Team allocation split:** team numbers were `COUNT(*)+1`, which repeated a number after any team was deleted. They are now `MAX(teamNumber)+1` (`next_team_number()`), computed under the same lock as team creation, and team names are unique (`Alpha Team` … `Papa Team`, then `Alpha Team 2`, …). Express Mode lobbies are excluded from Champions matching.
- **F-03 Browser-only availability:** round deadlines were driven only by open browser tabs. The Neon Function now runs a server-side ticker (`lib/server/ticker.ts`, `waitUntil`) that, every 2 s while any game is live, processes overdue ordering rounds, advances overdue summaries and recovers stuck processing. Deadlines are re-checked on the locked row, so it is idempotent with client timers and can never process a round early. It stops itself when no game is live (so Neon compute can still scale to zero) and is re-armed by any request.

### Added
- `npm run test:reliability` (`scripts/e2e-reliability.mjs`): numbering after deletion and under a concurrent burst; an idle game finishing with no client connected.

### Known limit
- If the Function's isolate is evicted while every browser is closed, progress resumes at the next request (the ticker is not a cron).

## v0.3.0-pages — GitHub Pages hosting + CI

Hosts the game on GitHub Pages with a Neon Function as its backend, and adds GitHub Actions.

### Changed
- Frontend is now a static export (`output: 'export'`, base path `/beer-game`); dynamic routes became query-string routes (`/lobby/?id=…`, `/game/?id=…`, `/results/?id=…`, `/admin/game/?id=…`).
- The API moved from Next.js route handlers to a Neon Function (`functions/api`, `POST /rpc` and `/realtime`) with an origin allow-list for CORS. `lib/server/*` is unchanged and shared.
- Env vars: browser uses `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_BASE_PATH`; `DATABASE_URL` is only for `npm run db:setup`.

### Added
- `.github/workflows/deploy.yml` (type-check + build on every push/PR; on `main`: apply schema, deploy the Function, publish Pages).
- `.github/workflows/neon-preview.yml` (Neon database branch per PR, deleted on close).
- `neon.ts` (function + Realtime allowed origins), `functions/api/index.ts`, `lib/config.ts`, `lib/useGameId.ts`.

### Removed
- `app/api/*` route handlers (replaced by the Function).

### Rollback
`git checkout v0.2.0-neon` restores the Next.js-server version (needs a Node host such as Vercel); the Function-backed Pages site is this tag.

## v0.2.0-neon — Neon migration

Replaces Supabase with Neon (Postgres 18 + Realtime). Game rules and UI are unchanged.

### Changed
- All database access moved server-side (`app/api/rpc`, `lib/server/`); the browser no longer holds a DB credential.
- Every game command is a single locked transaction, so a round is processed exactly once on the server.
- Live updates use Neon Realtime sealed queries, with a polling safety net (3 s when disconnected, 15 s when live).
- Admin password is verified on the server and never returned to the browser; admin-only commands require it.
- Players can start a game or fill bots only while the facilitator allows self-start (enforced server-side).
- First-login team creation happens inside the login transaction (no duplicate teams under simultaneous logins).
- Orders are clamped to 0–100,000 and saved game config is validated on the server.
- API change: `submitOrder(gameId, role, amount)`; `submitBotOrdersAndProcess` / `recoverStuckGame` no longer take `processRound`.

### Added
- `db/schema.sql` (single idempotent schema) and `npm run db:setup`.
- `CHANGELOG.md`, real `README.md`.

### Removed
- `@supabase/supabase-js`, `lib/supabase.ts`, `supabase/*.sql`, `NEXT_PUBLIC_SUPABASE_*` and `NEXT_PUBLIC_ADMIN_PASSWORD` env vars.

### Rollback
`git checkout v0.1.0-supabase-baseline` restores the Supabase version (requires its Supabase project and env vars).

## v0.1.0-supabase-baseline

Unmodified import of NarasimhaKamathB/Beer-game @ `afcdd91` (Next.js 15 + Supabase), the rollback point before the Neon migration.
