# Atomica backend (FastAPI)

Matches the `/v1/*` contract already used by the frontend (`src/types/api-contracts.ts`, `http-atomica-adapter.ts`).
JSON is camelCase, every response uses the `{ok, data, error, meta}` envelope.

## 1. Run it locally (no Docker, no GPU, $0)

```bash
cd backend
python -m venv .venv
# Windows:  .venv\Scripts\activate        Mac/Linux:  source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # Windows: copy .env.example .env
uvicorn app.main:app --reload --port 8000
```
Open http://127.0.0.1:8000/docs (interactive API docs) and http://127.0.0.1:8000/v1/health.
Python 3.11+ is required (`python --version`). A `atomica.db` SQLite file is created automatically.

## 2. Check that everything works

```bash
pytest                                  # unit tests (energy, streaks, time zones, auth, AI privacy rules)
python scripts/smoke_test.py            # end-to-end against the running server (creates + deletes a test user)
```
**Please run both and send me any FAIL line or traceback.** The unit tests passed in my environment, but I could not
start the FastAPI server there (packages could not be installed), so the smoke test is the first real end-to-end run.

## 3. Connect your Next.js frontend

1. Copy `frontend-patch/.env.local.example` to the frontend repo as `.env.local`.
2. Add the `rewrites()` from `frontend-patch/next.config.snippet.ts` to `next.config.ts`; restart `pnpm dev`.
3. There are no sign-in pages yet, so log in once from the browser console with
   `frontend-patch/signup-from-browser-console.js`, then refresh. (Real auth pages are the next step.)
4. `python scripts/smoke_test.py http://localhost:3000` tests the same path the browser uses.

## 4. What is built

| Area | Endpoints | Notes |
|---|---|---|
| Auth | `/v1/auth/signup, signin, signout, session`, `DELETE /v1/account` | scrypt password hashes, HTTP-only cookie, login rate limit |
| Profile | `GET/PATCH /v1/profile`, `/privacy`, `PUT /theme` | |
| Bootstrap | `/v1/workspace/bootstrap, export, reset` | full `AtomicaState` |
| Habits | list, create, patch, archive (`DELETE`), `toggle`, `history` | streaks computed from dated logs |
| Journal | list (filters + cursor), create, delete | |
| Energy | `/v1/energy`, `/contributors/:id`, `/history` | one formula, server-side (`app/services/energy.py`) |
| Aura | messages (send/list/clear), memory, journal-summary, recommendations, energy-observation | mock or any OpenAI-compatible LLM, with automatic fallback |
| Insights / Notifications | `/v1/insights`, `/v1/notifications`, `read-all`, `:id/read` | |

## 5. Honest limitations (planned next)

* The initial Alembic migration creates the existing schema. `scripts/migrate.py` safely stamps an
  existing `create_all` database, then upgrades future revisions.
* `5x / week` and `3x / week` habits are streak-counted like Daily; `Weekdays` skips weekends.
* The Energy page's four sliders and the sleep value are user input or defaults — there is no sleep tracker yet.
* `energyCorrelations` is empty and `patterns` is simple (strongest day / most & least consistent habit) until there is more data.
* No streaming replies yet (the context currently waits for the full reply). Add SSE after the basics are solid.
* No password reset, email verification or refresh tokens; sessions last `SESSION_DAYS` (7).
* `privacy.localOnlyMode` is applied as "send Aura only name, tone and goals". Because the app now has a cloud account,
  consider relabelling that Settings switch to "Limit what Aura can see".
* Memory is JSON on the user row; embeddings/pgvector retrieval is Phase 6.

## 6. Layout

```text
app/main.py            app, middleware, routers
app/core/              config, db, security, envelope (errors), rate limit
app/models.py          tables
app/schemas.py         request validation (camelCase)
app/services/          energy, habits (streaks), stats, serializers, workspace (builds AtomicaState), timeutil
app/services/ai/       context (privacy rules), providers (mock/OpenAI-compatible), cards
app/routers/           one file per area
tests/  scripts/  deploy/  docs/AWS_ARCHITECTURE.md  frontend-patch/
```
