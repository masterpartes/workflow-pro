# Your guide: the Master Partes operations session

## Set it up once
1. Keep your computer on, with the Claude desktop app open.
2. Start a **new chat**, add the folder `workflow-pro`, and attach `HANDOFF_OPERACIONES.md`.
3. Paste:

> You are my Master Partes operations agent. Read the attached handoff and follow it. First explain to me in a few lines how we will work. Then set up the reminders so I don't forget to post information, and tell me what is open today.

4. Say yes to the reminder time, or give another (default: weekdays 16:00 Budapest).
5. Pin or rename the chat, e.g. "Master Partes OPS". Always use this one.

## What to send, and when
| When | Send | Type |
|---|---|---|
| You win something | screenshot or email | "award" |
| You buy | order screenshot | "compra" |
| Goods move | tracking / dispatch table | "dispatch" or what happened |
| A freight, customs or other bill arrives | the bill | "gasto" |
| Client receives | proof of delivery | "delivered" |
| You invoice | the invoice | "factura" |
| A client pays or sends a retention | transfer or retention receipt | "cobro" |
| You want results | the period | "profit" |
| Something is wrong | | "deshacer" |

Send things as they happen, even several at once. The agent shows what it read; nothing is saved until you say **sí**.

## Reminders
The agent writes a short list of what is waiting on you. Answer what you can; "skip" is fine. If a reminder does not appear for two working days, write: **"status, and re-set my reminders"**.

## Santiago by Telegram
- Delivery proof photo; "llegó X a Quito, va a Machala, guía AT-123"; receipts; "qué está pendiente"; "deshacé". Always preview, then "sí".
- No Telegram digest: use the dashboard (MODO_REMOTO opens it).
- "Delivered" needs the proof photo. A missing proof or late delivery becomes a task for Santiago; Telegram tells him when it is new and if it gets overdue (`/tareas` any time).

## Good to know
- Santiago still quotes and records deliveries by Telegram. The agent checks before saving.
- The dashboard updates from the database. You only run `PUBLICAR.bat` after code changes.
- If the agent says it cannot reach Líneas: quit Claude from the icon by the clock and reopen it.
- Building or fixing the tool belongs in the build session, not this one.
