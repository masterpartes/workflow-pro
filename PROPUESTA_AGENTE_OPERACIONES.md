# Input for the coordinating session: a Master Partes operations agent (29-Nov-2026)

## Goal (Alejandro)
One agent, like the quoting bot, that follows every part from award to collected money, reminds, and warns when something is late or wrong. It must reduce his work, not add reporting.

## Principles
- Supabase is the single record; the agent and dashboard read the same data. No parallel process.
- Reuse the bot pattern: relay + agent + the same `masterpartes` tools.
- **Alerts are plain scheduled queries, no AI** (reliable and cheap). AI only reads documents and answers questions.
- Writes: preview, then "sí". Unattended runs only read and notify.
- Ask for exceptions only. Never guess a part, price or line.

## Workflow coverage
| Stage | Input | Record | Today | Gap |
|---|---|---|---|---|
| Order | award screenshot/email | `Order`, lines, due date | `registrar_pedido` | automatic reading of Inpart/SIPO/mail |
| Purchase | order screenshot | price, `comprado` | `actualizar_lineas`, compra skill | no purchase date field; `orden_proveedor` not writable; unmatched purchases lost |
| Supplier transit | tracking | tracking, `transito`, WR | manual update | carrier / AVK / eBay status checks; expected arrival date |
| Dispatch | Panatlantic table | dispatch ref, WR, `en_aduana` | manual update | one-step table import; `Embarque` unused |
| Customs, freight | bills | `Gasto` | `record_expense` | link to dispatch (`embarque_id`) |
| Local shipment | arrival in Quito | `en_quito`, destination, instruction, local guide | fields exist | tool does not write `instruccion`; carrier and guide number flow |
| Delivery | proof photo | `entregado` | `record_delivery` (also Telegram) | partial deliveries beyond "except X" |
| Invoicing | invoice | `Invoice`, invoice number and date on lines | `registrar_factura` (new) | credit notes, Inpart invoices already issued, check dashboard Facturación |
| Collection | payment, retention | `fecha_cobro`, `Invoice` status | `v_por_cobrar` view | **no tool writes payments or retentions** |

## Reminders and warnings (thresholds to confirm)
| Trigger | To |
|---|---|
| Award not purchased after 1 business day | Alejandro |
| Purchased, no tracking after 3 days | Alejandro |
| No movement for 7 days in transit; 4 days in customs | Alejandro |
| Due in 5 business days and not in Quito; past due (also draft the client notice, unsent) | both |
| `problema` filled; arrived with no destination | both (`v_alertas` exists) |
| Delivered without proof (1 day) or without invoice (2 days) | Santiago / Alejandro |
| Invoice past `Client.plazo_pago_dias`, or retention missing | Alejandro |
| Cost above sale price; part number bought differs from ordered | Alejandro, at entry |

One daily digest, plus an immediate message only for new problems. Do not repeat an unchanged alert daily. Note `atrasado` counts `enviado_cliente` as late.

## Roles
- Alejandro: all writes. Santiago: deliveries, local shipment, his expense categories.
- Today every Telegram sender is treated as Santiago. If Alejandro is to use the bot, identify users by Telegram ID first.

## Suggested build order
1. Alert digest by Telegram (read-only, `v_alertas` plus the rules above).
2. Close the data gaps: payments/retentions, local shipment fields, purchase date, supplier order number.
3. Document intake through the agent for each stage, extending the bot's allowlist per stage.
4. Dashboard check: Pedidos and Facturación agree with line data.
5. Automatic status checks (carriers, AVK, eBay), only if manual updates prove to be the bottleneck.

## Decisions for Alejandro
- Where it runs: the laptop must stay on today. A small always-on machine or server is needed if alerts must never be missed.
- Channel: Telegram, Claude app, or both.
- Alert times and thresholds.

## Until it exists
The dedicated operations session (`HANDOFF_OPERACIONES.md`) covers this by hand, with reminders in chat.
