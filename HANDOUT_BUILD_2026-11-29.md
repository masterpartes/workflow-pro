# Master Partes — build handout v2 (29-nov-2026, 18:45 Budapest)

**Read this first in every build session.** Coordinator: the session that wrote this file.
`PLAN_MASTER_PARTES.md` = history and decisions not to reopen. `PROPUESTA_AGENTE_OPERACIONES.md` =
input for the operations work (adopted below with Alejandro's decisions).

## 1. Goal
1. Santiago quotes on his own while Alejandro is at work. **Done.**
2. One row per part, from award to collected money, replaces DESPACHO / PROVINCIAS / FACTURAS POR COBRAR.
3. Know cost, invoiced and gross margin.
4. (new, 29-nov) **Operations run like the quoting bot**: Alejandro feeds documents in one pinned Claude
   session; Santiago uses the same skills and tools from Telegram; Supabase and the Vercel dashboard stay true.

## 2. Where we are (checked 29-nov 18:40)
| # | Step | Status |
|---|---|---|
| 0 | Clean-up | 010, 011 applied; 009 not applied; legacy, Inpart rotation, bot-folder git pending → **Session E** |
| 1 | One table + Líneas + import | **Done.** 84 live lines (Inpart + SIPO loaded). Líneas groups parts by order |
| 2 | Santiago quotes by Telegram | **Done** (agent, persistent conversation, same skills/workers) |
| 3 | Chrome workers | **Done** (userscript v12: AVK, PartSouq, Partslink24) |
| 4 | Save quotes | **Dropped** by Alejandro → light price history (`tools/historial_precios.py`) |
| 5 | Award + purchases + dispatch | **Done**: `registrar_pedido`, `actualizar_lineas`, skill `masterpartes-compra`; used on real data |
| 6 | Alerts | **Mostly covered without building**: Vercel already colour-codes late/at-risk lines; the operations session reminds Alejandro. Only a small gap left (Session D) |
| 7 | Margin | **Done differently**: `registrar_factura` + `resumen_utilidad`, skill `masterpartes-utilidad`. First real invoice still to verify |
| 8 | Security | **Done**: dashboard login, base closed to the public key, MCP uses service_role |
| — | Operations agent | Alejandro's pinned session: `HANDOFF_OPERACIONES.md` (in use). Santiago in Telegram: **Session D** |

## 3. Decisions (29-nov, do not reopen)
- Runs on the **laptop** (MODO_REMOTO). No server for now.
- **Alejandro**: one pinned Claude app session (operations handoff) for awards, purchases, invoices, bills,
  proofs. **Santiago**: Telegram, same skills and tools as for quoting.
- **No new alert system.** Vercel's colour coding is the monitor; reminders to Alejandro come from his
  operations session. No Telegram digest (tried 29-nov, too long to be useful: removed). Monitoring = Vercel dashboard, which MODO_REMOTO opens.
  Same evening: dashboard rebuilt by order with late/at-risk tasks linking to the line; Santiago's proof tasks
  (`relay/tareas.py`), no daily reminders.
- Alert thresholds: proposal defaults, "ok for now" (confirmed). Channels confirmed.
- Unchanged: no parallel quoting process; no changes to `masterpartes-cotizacion` or the desktop process
  without showing the diff and getting OK; every write = preview then "sí"; never guess a part or price.

## 4. Remaining build: 2 sessions (target: today)

### Session D — Operations for Santiago in Telegram + data gaps (≈90 min)
**Status 29-nov evening: code written and tested on a simulated base; NOT yet tested live.** Pending
(Alejandro): 012 applied and verified (29-nov); restart the Claude app (quit from tray) and
MODO_REMOTO; run the "Done when" tests by Telegram; `PUBLICAR.bat`. Added: `MP_USUARIO=Santiago` lock in
`shared/ops.py`; undo refuses if a field changed later; delivery no longer marks cancelled lines.
Backups in the bot folder: `*.bak-2026-11-29-D` (remove in Session E).
1. **Tools / data gaps** (`mcp_server/server.py`, all with preview + "sí" + `bot_log`):
   - `registrar_cobro(factura_numero, fecha, monto, retencion_iva, retencion_renta, usuario)` → sets
     `OrderItem.fecha_cobro` on that invoice's lines and the `Invoice` status/amounts. Alejandro only.
   - `actualizar_lineas`: allow `instruccion`, `destino`, `numero_guia` (local guide), `fecha_compra`,
     `orden_proveedor`, `costo_real_usd`, `precio_venta`.
   - Fix `v_linea.atrasado`: `enviado_cliente` is not late (new migration `012_atrasado.sql`; Alejandro pastes it).
2. **Santiago's lane** (`C:\MasterPartesBot\agente` + `relay\telegram_relay.py`):
   - Add to the agent allowlist and `settings.json`: `record_delivery`, `record_expense`, `actualizar_lineas`,
     `find_orders`, `db_select` (already there for some). **Not** `registrar_pedido`, `registrar_factura`,
     `registrar_cobro`, purchases (Alejandro only).
   - `agente\CLAUDE.md`: new section "Operaciones (Santiago)": proof of delivery photo → `record_delivery`;
     arrived / sent by local carrier / guide number / destination → `actualizar_lineas` limited to
     `en_quito`, `enviado_cliente`, `entregado`, `destino`, `instruccion`, `numero_guia`, `problema`;
     receipts → `record_expense` (his categories); "qué está pendiente / qué llega" → `db_select` on
     `v_linea` / `v_llegadas` / `v_alertas`. Always preview, then "sí". `usuario="Santiago"`.
   - Delivery photos: the relay already saves Telegram attachments to `inbox`; check `record_delivery`
     accepts that folder (`BOT_ATTACH_DIRS`).
   - The relay currently treats every sender as Santiago. Keep it (Alejandro uses his Claude session).
3. **Done when** (tested by Telegram from Alejandro's phone acting as Santiago):
   a photo of a real delivery proof marks that order `entregado` in Líneas; "llegó X a Quito, va a Machala
   guía AT-123" updates state, destination and guide; a fuel receipt lands as `por_revisar`; a test
   `registrar_cobro` in the Claude app sets `fecha_cobro` and the line leaves "Por cobrar"; `undo_last` reverts each.
   Then: restart MODO_REMOTO, commit, `PUBLICAR.bat` (dashboard code unchanged, but keeps GitHub in sync).

### Session E — Close-out (≈45 min, Alejandro at the laptop)
0. First confirm Session D's live tests. Pedidos page has no labels for `en_quito` / `despachado`: check.
1. **Dashboard consistency** (built-in browser, Alejandro signs in): Pedidos and Facturación agree with
   Líneas; `Invoice.monto_total` is written without IVA by `registrar_factura` — check what Facturación
   expects and fix the side that is wrong. Verify the first real invoice end to end (`fecha_factura` on lines).
2. Apply `009_envio_clase.sql`.
3. Rotate the Inpart password and the Telegram bot token (Alejandro does it; session updates `.env` /
   channel `.env` paths without printing values).
4. Retire unused legacy after Alejandro confirms the list (Excel macro chain, Railway API code, old
   bookmarklets, `auvika_csvs` 301 MB, `SESSION_SUMMARY.md`). Keep the Inpart scraper/bookmarklet.
5. `C:\MasterPartesBot` into git (exclude `.env`, `chrome_trabajo` profile, `inbox`, `outbox`, `*.bak*`,
   `__pycache__`); remove `*.bak-2026-11-29-B` after Alejandro OKs.
6. Final: update this file's table to "Done", the plan file, commit, `PUBLICAR.bat`.
- **Done when:** dashboard pages agree with Líneas; bot and workers still work after the token rotation.

## 5. After the build (operations, not building)
- Alejandro's pinned operations session follows `HANDOFF_OPERACIONES.md`. After Session D, tell it:
  "re-read HANDOFF_OPERACIONES.md and the new tools" (Session D adds `registrar_cobro`; Santiago now records
  deliveries and local shipment by Telegram, so look up state before every write).
- Open operations items from Session C (Latina PFR5058/GTG1104, radiator/condenser order, 6 manual orders,
  PFF3971 number, Inpart invoice for the cancelled tubo) are in that handoff, not build work.
- Bot backlog (speed, Mitsubishi in Partslink24, etc.): `PLAN_MASTER_PARTES.md`, only when Alejandro asks.

## 6. How to start a build session
1. Claude desktop app → new conversation → **Sonnet** → connect `workflow-pro` and `C:\MasterPartesBot`.
2. Approve delete permission on both folders when asked (git and backups need it).
3. Paste: *"Read HANDOUT_BUILD_2026-11-29.md in workflow-pro and do Session D. Speak English with me."*
4. MCP changes need the Claude app restarted (quit from the tray); relay changes need MODO_REMOTO restarted.
5. Environment quirks: `PLAN_MASTER_PARTES.md` end section (VM can't push → `PUBLICAR.bat`; VM can't reach
   Supabase → MCP tools; file sync delay → grep before committing; 409 → end python.exe/claude.exe).
