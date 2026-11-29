# Master Partes — build handout (29-nov-2026)

**Read this first in every build session.** It replaces the "PRÓXIMA SESIÓN" section of
`PLAN_MASTER_PARTES.md` as the to-do list. `PLAN_MASTER_PARTES.md` stays as the history and the
list of decisions not to reopen.

## 1. Goal (unchanged since 25-nov)
1. Santiago quotes on his own while Alejandro is at work.
2. One row per part replaces the DESPACHO, PROVINCIAS and FACTURAS POR COBRAR spreadsheets.
3. Know what each part cost, what was invoiced, and the gross margin.

## 2. Original plan vs. where we are

| # | Step (plan of 25-nov) | Status 29-nov | Changed from the plan? |
|---|---|---|---|
| 0 | Clean-up (commit, migration 009, retire legacy, rotate Inpart) | Partial: 010 applied; 009 not applied; legacy and Inpart pending | — |
| 1 | One table + Líneas page + views + import of pending items | Table, views and page **live**; **import not done (0 rows)** | — |
| 2 | Santiago's channel | **Done and tested**: Telegram → the same agent, skills, tools and workers as the desktop | Yes: first a full agent, then a cheap pipeline was tried and **dropped** (worse quality). Final: agent with a persistent conversation |
| 3 | Chrome workers + alerts | **Done**: userscript v12 (AVK, PartSouq catalog + prices, Partslink24); heartbeat and Partslink24 session alerts | Partslink24 worker added at Alejandro's request |
| 4 | Save every quote line + bid price | Not started | — |
| 5 | Award screenshot → order rows; Panatlantic dispatch | Not started | — |
| 6 | Telegram alerts to Santiago (late, problem, no destination) | Not started (`v_alertas` view exists) | — |
| 7 | Margin export for the accounting agent | Not started (`v_margen_mes` view exists) | — |
| 8 | Security: dashboard login, service_role only in MCP | Not started | — |

Measured on the bot (29-nov): typed part numbers 3–7 s (no AI); VIN + 1 part 42–46 s; auction
screenshot with 2 parts 89 s; closed auction 6 s.

## 3. Rules (do not reopen)
- **Do not build a parallel remote quoting process.** Telegram calls the agent. Speed and accuracy are
  improved later, inside the agent (workers, tools, rules).
- **Do not change the `masterpartes-cotizacion` skill or the desktop process** without showing the exact
  change and getting Alejandro's OK.
- One session per block below; **Sonnet**; short sessions (same usage quota as the Pro plan).
- At the end of each block: test against the "Done when" line, update the step table in
  `PLAN_MASTER_PARTES.md`, commit, run `PUBLICAR.bat` if the dashboard changed.

## 4. Remaining work: 5 sessions, in this order

### Session A — Security check + import (≈45 min, needs Alejandro for 20 min)
1. **First, 5 minutes:** open the Líneas page on Vercel in a private window. If it loads data without a
   login, do the dashboard login part of Session E **now**, before importing real data.
2. Apply `supabase/migrations/009_envio_clase.sql` (Alejandro pastes it in the Supabase SQL Editor).
3. Import: Alejandro reviews `workflow-pro\Claude outputs\IMPORTAR_PENDIENTES.xlsx` (delete what is
   no longer pending; decide the "Confirmar" tab) with the session open for questions. Then load it:
   paste into Líneas → Todas → "+" row, or the session inserts it through a write tool if the grid fails.
- **Alejandro brings:** 20 minutes and his knowledge of what is still pending.
- **Done when:** `v_linea` shows the pending rows and the counts match what is open in the three Excel
  files. From then on, those Excel files stop being filled.

### Session B — DROPPED 29-nov (do not build; see PLAN_MASTER_PARTES.md)
Alejandro: no new recording tasks. Periodic quote-vs-pedido review later instead. Session C must not rely on saved quotes. The text below is history.
- Migration `012_cotizaciones.sql`: `cotizacion` (ref, date, source Alejandro/Santiago, client, tier,
  SIPO clave, close time, vehicle, VIN) + `cotizacion_linea` (number, description, qty, source, FOB,
  Quito cost, suggested, bid price, awarded, awarded price). RLS policy + GRANT on both.
- `tools/shared/cotizacion.guardar` (called by `quote_list`) also writes to Supabase → Santiago's
  quotes are covered with no other change.
- Desktop SIPO batches don't always go through `quote_list` → new tool `guardar_cotizacion` + one line
  at the end of the skill (**show the diff, wait for OK**).
- Bid price: "ofertado <clave/ref> 1:250 2:80" through the no-AI lane (`relay\directo.py`), or edited in
  Líneas.
- **Done when:** one Santiago quote and one desktop batch appear with their lines; one bid price recorded.

### Session C — Award and dispatch (step 5)
- (a) Award screenshot → tool `adjudicar` (preview + "sí", like `record_delivery`): finds the quote by
  clave/ref, creates `Order` + `OrderItem` rows, status `adjudicado`, awarded price, due date =
  20 business days unless the insurer says otherwise.
- (b) Panatlantic: from the Líneas "Por despachar" tab, produce the dispatch table (for the screenshot) and
  the Word file with the supplier invoices; mark rows `despachado` with WR/tracking.
- **Alejandro brings:** one real past award notification (screenshot), one real Panatlantic dispatch
  table, and 2–3 supplier invoices (PDF) from that dispatch.
- **Done when:** a real award ends up as rows in Líneas, and a real dispatch moves them and produces the
  Word file.

### Session D — Alerts + margin (steps 6 and 7, both small)
- Alerts: the relay reads `v_alertas` at fixed times (08:00 and 17:00 Quito) and sends Santiago, by
  Telegram, the late / problem / arrived-with-no-destination rows. No repeats (store the ids sent). No AI.
- Margin: tool `exportar_margen(mes)` + `/margen 2026-11` in Telegram → xlsx from `v_margen_mes`
  (cost, invoiced, margin) for the accounting agent.
- **Done when:** a test row produces exactly one alert; the margin total matches Líneas.

### Session E — Security and clean-up (step 8 + leftovers of step 0)
- Dashboard login enforced (`AuthContext` exists: make it block); RLS so the public anon key (it's in the
  userscript) can only read/write the worker job tables; `service_role` only in the MCP's `.env`.
- Rotate the Inpart password (it was in plain text in `SESSION_SUMMARY.md`) and the bot token.
- Retire unused legacy (Excel macro chain, Railway API code, old bookmarklets, 301 MB AVK CSV) after
  Alejandro confirms the list. Keep the Inpart scraper (used daily).
- Put `C:\MasterPartesBot` in git without secrets or the Chrome profile.
- **Done when:** the dashboard asks for login; the workers and bot still work.

## 5. Bot backlog (not now; only when Alejandro asks)
Speed (PartSouq price + Quito cost in one tool; persistent agent process); Mitsubishi in Partslink24
untested; delivery/expense photos by Telegram untested; light lane still uses the old table format;
"parachoque delantero" also reads the rear diagram; AVK genuine/aftermarket labels; no-AI lane shows
only the OEM price.

## 6. How to start each session
1. Claude desktop app → **new conversation** → model **Sonnet** → connect `workflow-pro` and
   `C:\MasterPartesBot`.
2. If there will be commits, grant delete permission on `workflow-pro` when asked (otherwise git leaves
   `.lock` files).
3. Paste:
   > Read HANDOUT_BUILD_2026-11-29.md in workflow-pro and do Session X. Speak English with me.
4. At the end: test, update the step table in `PLAN_MASTER_PARTES.md`, commit, `PUBLICAR.bat` if the
   dashboard changed.

## 7. Environment quirks (save time)
- The VM shell can't push to GitHub → `PUBLICAR.bat`. It can't reach Supabase or eBay → use MCP tools.
- `device_commit_files` can take a few seconds to show in the VM: grep before building/committing.
- Workers: `python tools/build_userscript.py`, bump `@version`, import in Tampermonkey, reopen the work
  Chrome. Changes in `relay\` need `MODO_REMOTO.bat` restarted; MCP changes need the Claude app restarted.
- Bot 409 = another instance running: end python.exe / claude.exe in Task Manager.
- Bot timings: `MasterPartesBot\relay\uso.csv` (Quito time).
