# PLAN MASTER PARTES — memoria de la construcción (fuente de verdad)

Leer ESTO primero en cada sesión. Actualizar la sección "Estado" al terminar cada paso.
Acordado con Alejandro el 25-nov-2026. Reemplaza los planes de los handoffs anteriores.

## Objetivo
Liberar a Alejandro (trabaja en oficina; Master Partes solo temprano y de noche):
1. Santiago cotiza solo mientras Alejandro no está, con el MISMO agente y método de Alejandro.
2. Un solo registro por parte reemplaza DESPACHO / PROVINCIAS / FACTURAS POR COBRAR.
3. Saber cuánto costó, cuánto se facturó y el margen bruto.

## Decisiones (no reabrir)
- Base: **Supabase**. Una fila por parte = `OrderItem` (+ cabecera `Order`). Vistas: `v_linea`,
  `v_por_despachar`, `v_llegadas`, `v_por_cobrar`, `v_alertas`, `v_margen_mes` (migración 010).
- Pantalla de trabajo: página **Líneas** del dashboard (grilla tipo Excel, pegar desde Excel).
- Importar solo lo pendiente y todo lo nuevo; no migrar historia.
- Vence = 20 días hábiles salvo que el pedido/aseguradora diga otra cosa.
- **Santiago lanza el agente completo** (skills + Chrome de Alejandro, Partslink24 incluido) desde
  Telegram. Entrada amplia: captura, JSON Inpart, chat Orgu, foto + VIN, texto. Sin formularios.
- SIPO: el agente lee las subastas del correo y aplica `reglas_subastas.json`; Santiago no carga datos.
- Salida para Santiago: costo puesto en Quito + sugerido, genuino y alterno, ⚠ en lo problemático.
  Tabla/imagen para el cliente cuando la pida (`render_presupuesto`).
- Alejandro: mismo formato de sus skills; él decide precio. Corridas mañana y noche las lanza él.
- IA solo donde hace falta; cada pedido de Santiago es una corrida nueva y corta (Sonnet), Pro.
- Adjudicación: llega por captura → las líneas cotizadas pasan a filas de pedido con precio adjudicado.
- Panatlantic: captura de la tabla de despacho + Word con las facturas de proveedor.
- Contabilidad: módulo aparte (otro agente); acá solo costo / facturado / margen y un export.
- Navegador: ventana de Chrome dedicada con pestañas fijadas (workers); el agente nunca las toca.
- Nunca: escribir contraseñas, resolver Cloudflare/CAPTCHA, enviar ofertas, pagar.

## Pasos
| # | Paso | Estado |
|---|---|---|
| 0 | Limpieza: commit, 009, retirar legado, rotar Inpart | parcial (010 hecho; 009 sin aplicar; legado y rotación pendientes) |
| 1 | Tabla única + página Líneas + vistas + import pendientes | código y base LISTOS; **import pendiente (Alejandro)** |
| 2 | Agente de Santiago (29-nov: agente completo, pipeline abandonado): carpeta `C:\MasterPartesBot\agente`, carril en el relay, cola, imagen cliente | funciona por Telegram; faltan pruebas (ver PRÓXIMA SESIÓN) |
| 3 | Workers: userscript con AVK + PartSouq catálogo + PartSouq precio/stock/peso + Partslink24; latidos y alertas | instalado (v11); PartSouq probado; Mitsubishi en Partslink24 sin probar |
| 4 | Guardar líneas de cotización (de Alejandro y de Santiago) + precio ofertado/adjudicado | pendiente |
| 5 | Adjudicación por captura → filas de pedido; despacho Panatlantic (tabla + Word facturas) | pendiente |
| 6 | Alertas a Santiago por Telegram (atrasados, problema, llegó sin destino) — sin IA | pendiente |
| 7 | Margen: export para el agente contable | pendiente (vista `v_margen_mes` ya existe) |
| 8 | Seguridad: login dashboard, service_role solo en MCP | pendiente |

## Estado (actualizar)
- 25-nov: migración 010 aplicada; Líneas publicada (Vercel); `IMPORTAR_PENDIENTES.xlsx` en
  `workflow-pro\Claude outputs\` para revisar y pegar. `render_presupuesto` en el MCP.
  Relay con carril agente (`telegram_relay.py`, backup `.bak-2026-11-25`).
- 28-nov: REVISADO y CONFIRMADO el diseño del paso 2: Telegram solo releva; toda la IA corre en la
  laptop (`claude -p --chrome`, login Pro, Chrome y cuentas de Alejandro, Partslink24 incluido) y la
  respuesta vuelve como tabla/imagen. Descartado: relay WhatsApp→app de escritorio (automatizar la app),
  cuenta propia para Santiago (no tiene accesos a proveedores), API key (apaga el control de Chrome).
  Ojo: desde jun-2026 las corridas `claude -p` usan un crédito aparte del plan (≈ cuota del plan) →
  medir con /uso y `agente\historial` la primera semana; carriles sin IA primero.
- 28-nov tarde: setup del agente: Pillow instalado; Claude Code re-logueado con Pro (estaba en
  "API Usage Billing"); `claude --chrome` conectado y probado (PartSouq por VIN, sin diálogos);
  tabla de fuentes por marca en `agente\CLAUDE.md`; Chrome "Always keep active" configurado.
  `MODO_REMOTO.bat` (abre ventana de trabajo, sin suspensión, arranca bot) y `MODO_NORMAL.bat`.
- 28-nov 17:10: PRIMERA CORRIDA REAL por Telegram OK: Montero MMBGUKS50PH001101 faro der →
  8301D438 correcto, ~2 min, 26 turnos, ≈0.62 USD equiv del crédito de automatización.
  Arreglos: 409 = plugin de Telegram de Channels cargado en cada `claude -p` → desactivado
  (enabledPlugins) en agente\ y en la raíz; faltaba permiso `quote_quito_cost` (costo con precio
  visto en el navegador) → agregado; salida en texto plano; MODO_REMOTO en una sola ventana +
  pestaña de Telegram. CLAVE DE COSTO: con workers vivos (paso 3) la búsqueda por VIN es 1
  llamada en vez de ~20 pasos de navegador → el paso 3 pasa a ser prioridad.
- 28-nov noche: paso 3 en código: worker PartSouq hace también precios (vin="PRECIO", sin migración);
  `catalogo_partsouq` devuelve diagramas crudos (el agente empareja, sin 2ª corrida de IA);
  userscript v2 solo arranca en pestañas `#mpworker` (las abre MODO_REMOTO) y no en iframes;
  relay avisa por Telegram si un worker pasa 3 min sin latido (relay_config "alertas" o el 1er usuario).
  Envío (shipping) de PartSouq NO incluido: requiere manipular el carrito; queda para después.
- 28-nov 17:45: workers vivos (Tampermonkey + userscript v3). PartSouq rediseñó el catálogo en
  nov → worker reescrito (VIN → entradas → vehículo → subgrupo → diagrama; probado: 3 piezas en 12 s).
  Costo por pedido: 0.62 → 0.47 → 0.30 USD (7 turnos, 30 s). Piso ≈ 0.25–0.30 por corrida (prompt de
  Claude Code + herramientas de Chrome se escriben en caché en cada corrida nueva; si hay otra
  corrida dentro de 1 h se reusa). Pedidos con varias piezas reparten ese piso.
- 28-nov 18:08: DECISIÓN DE COSTO (medido en la laptop). `claude -p` normal arrastra ~93.000 tokens
  de arranque (≈1.9 ¢ en Haiku solo por arrancar; el agente con Chrome ≈ 25–30 ¢ de piso). Con
  `--system-prompt "…" --tools "" --strict-mcp-config --disable-slash-commands --setting-sources local`
  desde una carpeta vacía (C:\MasterPartesBot\vacio): 626 tokens, 0.013 ¢. → REDISEÑO del carril de
  Santiago: PIPELINE en código (correo por IMAP, workers PartSouq + tascaparts/oempartsonline,
  quote_list, formato fijo) + 1–2 llamadas mínimas de IA (leer captura con imagen por stream-json;
  emparejar pieza↔diagrama). Objetivo ≈ 1 ¢ por pedido. El agente completo queda para Alejandro y
  como último recurso. Pendiente decisión de Alejandro: Partslink24 (europeos).
- 28-nov 18:40: Partslink24 worker (userscript v5, latido id=2, alerta DEMO, recarga c/10 min) devolvió
  6VA 845 011 K NVB en 16 s. Corrida por Telegram cortada: "5-hour limit / out of usage credits" (esta
  sesión de construcción en Opus consume la misma cuota). REFERENCIA DE CALIDAD (corrida de escritorio
  con skills, 30 acciones): parabrisas 6VA845011K NVB €229.74 AVK 13.95 kg; "caucho" = 6VA823723 €4.17
  ⚠ (vidrio pegado; adhesivo D 169 300 M2 + primer D 009 200 02); sin alterno en AVK; Caso Exprés.
  El pipeline tiene que llegar a esto. PRÓXIMO: pipeline (llamadas mínimas: leer captura, emparejar con
  texto de lámina) + AVK precio por número; sesiones de construcción cortas.
- 28-nov: verificado: 0 líneas importadas; el agente nunca corrió (no hay `agente\historial`);
  bot sin uso desde 18-oct; workers AVK/catálogo sin latido desde 28/29-oct.
- 29-nov: se abandona el pipeline; Telegram usa el agente. PartSouq lee la 2ª entrada del VIN (v11).

## Archivos clave
- `workflow-pro\supabase\migrations\010_lineas.sql`, `src\pages\Lineas.jsx`
- `workflow-pro\mcp_server\server.py` (tools), `tools\shared\presupuesto.py`
- `C:\MasterPartesBot\agente\` (CLAUDE.md, .claude\skills, settings), `relay\telegram_relay.py`
- `workflow-pro\INVENTARIO_2026-11-25.md` (qué fuentes existen y dónde)
- `PUBLICAR.bat` (push → Vercel; el push solo funciona desde la laptop)


## PRÓXIMA SESIÓN — empezar acá (reescrito 29-nov 09:00 Budapest)

**Decisión (29-nov, Alejandro):** Telegram llama al AGENTE, igual que Alejandro desde la app de escritorio. Se
abandona el pipeline remoto paralelo (`relay\pipeline.py`, `ia_min.py`): era ineficiente y cotizaba mucho peor
que el proceso existente. Queda apagado (sin `"pipeline": true`); no seguir construyéndolo. Con esto se anulan
la comparación escritorio/pipeline y los pendientes del pipeline de la versión anterior de esta sección.
Esto sigue siendo solo parte del paso 2 (y workers del 3): la tabla "Pasos" 0–8 no cambia.

**Cómo cotiza Santiago:** un pedido a la vez (número, "pieza + VIN" o captura de una subasta; lotes no).
Respuesta corta de teléfono: GEN y ALT, costo puesto en Quito -> precio sugerido. AVK siempre marcado ⚠ (flete
Vilnius→Miami incierto). El nombre de la pieza lo averigua el agente. No dañar el proceso de escritorio; todo
cambio a una skill = mostrar el diff y esperar el OK.

**Montaje:** `MODO_REMOTO.bat` abre Chrome de trabajo (perfil `chrome_trabajo`, sin Gmail): Telegram web,
PartSouq/AVK/Partslink24 `#mpworker`, oempartsonline.com, mbpartsgiant. Agente en `C:\MasterPartesBot\agente`
(CLAUDE.md, copia de las skills), conversación persistente en el relay (`--resume`; se reinicia por día, cada 15
pedidos, `/nuevo` o error). `C:\MasterPartesBot` NO está en git; respaldos en `_respaldo-2026-11-29`.

**Hecho y probado (29-nov):**
- Worker PartSouq (userscript v11): un VIN puede tener 2 entradas y la 1ª oculta piezas ("does not apply").
  Ahora lee las ocultas en la otra entrada ("[OTRA ENTRADA PartSouq]"). Montero MMBGUKS50PH001101: parachoque
  6400HW060P en una llamada (≈12 s vs 6 s antes).
- Por Telegram, ese parachoque: 104.9 s / 28 vueltas → **42.1 s / 11 vueltas** (≈59¢ → 25¢ equivalente).
  678.33 → 915.75 PSQ. Una sola corrida: no generalizar.
- Número suelto con conversación ya abierta: 26.7 s.

**Hecho, SIN PROBAR:**
- Worker Partslink24: Mitsubishi es `mmc_parts` y sus resultados no traen MG/SG (parser agregado; respaldo
  detrás de PartSouq). Probado solo con texto de muestra.
- Cierre de pestañas del agente al terminar cada pedido (verificar que no se acumulen grupos en Chrome).
- Captura de subasta por Telegram; carril sin IA `directo.py` con precios reales; aviso de flete AVK.
- El carril liviano todavía responde con la tabla vieja.

**Pendiente:**
1. Alejandro: guardar la propuesta de cambio de la skill `masterpartes-cotizacion` (segunda entrada PartSouq).
2. Probar lo de "sin probar".
3. Velocidad (propuesto, no aprobado): una tool que devuelva precio PartSouq + costo puesto; proceso del
   agente permanente que conserve pestañas y contexto.
4. "parachoque delantero" también lee el diagrama trasero: afinar el mapeo.
5. AVK: confirmar etiqueta genuino/alterno en `avk_job`.
6. Resto del plan: import de pendientes (paso 1, Alejandro) y pasos 4–8.

**Mañas del entorno:** `device_commit_files` a veces tarda en verse en la VM: verificar con grep. Git en la VM
necesita permiso de borrado (si no, deja `.lock`). La VM no hace push: `PUBLICAR.bat`. Workers:
`python tools/build_userscript.py`, subir `@version`, pegar en Tampermonkey y reabrir el Chrome de trabajo. 409 en
el bot = otra instancia: terminar python.exe / claude.exe. El shell de la VM no llega a Supabase (usar
`db_select`). Misma cuota del plan: sesiones de construcción cortas.
