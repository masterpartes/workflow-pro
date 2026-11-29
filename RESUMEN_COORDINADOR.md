# Summary for the build-coordinating session (29-Nov-2026)

## Done in this session
- **Session B (saving quotes): dropped** by Alejandro and reverted. Replaced by a light on-demand history (`tools/historial_precios.py`) and periodic calibration.
- **Session C: done.** New MCP tools `registrar_pedido`, `actualizar_lineas`, used on real data (Orgu order, 8 purchase prices, 7 dispatch lines). Building the dispatch/customs file is not automated.
- **Profit overview (new):** `registrar_factura` (writes `Invoice`, sets `OrderItem.factura_numero`) and `resumen_utilidad`; `undo_last` covers invoices. Tested with mock data; `resumen_utilidad` also ran on real data. `registrar_factura` has not yet written a real invoice.
- **Skills saved:** `masterpartes-compra`, `masterpartes-utilidad`.
- Operations move to a dedicated session: see `HANDOFF_OPERACIONES.md`.
- Last code commit `8bd8f6d`, in sync with origin when checked.

## Decisions (do not reopen)
- No extra reporting or manual input for Alejandro.
- Purchase cost: EUR without VAT x ECB rate of purchase date x 1.05 ISD. High-level view, not an audit.
- Profit: revenue - parts - freight/customs/others; no per-part allocation of freight. Starts 29-Nov, no backfill.

## To check or build
1. **Dashboard consistency:** `Invoice.monto_total` is written **without IVA** by the new tool; the Facturación page form fills it from the order. Check what the dashboard assumes, and that Pedidos/Facturación reflect line-level updates. Not verified in the UI. Dashboard URL not recorded in the files I searched.
2. `resumen_utilidad` limits: a purchase is dated when its price is recorded; purchases with no order line are not counted; with no bills recorded the cost percentage is 0, which overstates margin; client payments and retentions are not tracked.
3. `actualizar_lineas` cannot write `costo_real_usd` or `precio_venta`. `v_linea` margin uses Compra only, before freight and duties.
4. The new tools are not in the Telegram relay allowlist (intentional so far).
5. **Session D** (late alerts, margin export): trim it. The operations session now sends reminders to Alejandro and profit is available on request. Santiago's Telegram alerts are still not built. `atrasado` counts `enviado_cliente` as late.
6. **Session E pending:** rotate the Inpart password and bot token, legacy clean-up, git for `MasterPartesBot`. `*.bak-2026-11-29-B` files remain there.
7. `PLAN_MASTER_PARTES.md` "PRÓXIMA SESIÓN" section is out of date; update it.
8. Operations agent proposal: `PROPUESTA_AGENTE_OPERACIONES.md`.
9. Fixed after this summary: `registrar_factura` now also sets `OrderItem.fecha_factura` (used by `v_por_cobrar` and `v_margen_mes`). Syntax-checked only; needs an app restart.
