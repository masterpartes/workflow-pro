# PLAN MASTER PARTES — memoria de la construcción (fuente de verdad)

**29-nov 18:45: la lista de trabajo vigente está en `HANDOUT_BUILD_2026-11-29.md` v2 (quedan sesiones D y E; A, C y seguridad hechas; B descartada). Este archivo queda como historia y decisiones.**
**29-nov noche: sesión D en código (ver handout); la sección "PRÓXIMA SESIÓN" de abajo está superada.**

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
| 0 | Limpieza: commit, 009, retirar legado, rotar Inpart | parcial (009 y 010 aplicadas; legado y rotación pendientes) |
| 1 | Tabla única + página Líneas + vistas + import pendientes | **Inpart + SIPO cargados 29-nov (31 pedidos, 83 partes); faltan pedidos manuales (Alejandro)** |
| 2 | Agente de Santiago (29-nov: agente completo, pipeline abandonado): carpeta `C:\MasterPartesBot\agente`, carril en el relay, cola, imagen cliente | **FUNCIONA y probado 29-nov** (mejorar velocidad y precisión más adelante) |
| 3 | Workers: userscript con AVK + PartSouq catálogo + PartSouq precio/stock/peso + Partslink24; latidos y alertas | instalado (v12); PartSouq y AVK probados; Mitsubishi en Partslink24 sin probar |
| 4 | ~~Guardar líneas de cotización + precio ofertado~~ | **DESCARTADO 29-nov (Alejandro): no agregar tareas de registro.** En su lugar, revisión periódica (abajo) |
| 5 | Adjudicación por captura → filas de pedido; despacho Panatlantic | **tools `registrar_pedido` y `actualizar_lineas` listas 29-nov; falta reiniciar la app y probar con datos reales** |
| 6 | Alertas a Santiago por Telegram (atrasados, problema, llegó sin destino) — sin IA | pendiente |
| 7 | Margen: export para el agente contable | pendiente (vista `v_margen_mes` ya existe) |
| 8 | Seguridad: login dashboard, service_role solo en MCP | **HECHO 29-nov** (011_seguridad.sql) |

## Estado (actualizar)

- 29-nov, sesión C: Alejandro manda captura (Inpart/SIPO/Orgu) o mensaje → vista previa → "sí".
  El despacho lo arma él; después manda tabla + Word de facturas y se marcan las líneas (WR, tracking, valor,
  subpartida, arancel, compra). NO se automatiza el armado del despacho ni del Word. Probado con base simulada.
  Pendiente de cargar: orden Orgu 2429189 y el despacho 25-nov.

- 29-nov, paso 4 descartado: no se registra cada cotización ni el precio ofertado. Más adelante, revisión
  periódica: juntar las cotizaciones enviadas, ver cuáles terminaron en pedido y calibrar precios con eso.
  Sin carga manual de Alejandro. La sesión C no debe depender de cotizaciones guardadas en la base.
  Insumos: Inpart (todo lo cotizado) y `python tools\historial_precios.py` (costos calculados por `quote_list`).

- 29-nov, sesión A: login en el dashboard y base cerrada a la clave pública (011_seguridad.sql, aplicada).
  Líneas agrupada por pedido. Cargados Inpart (oct-nov) y SIPO (desde PBL-9827): 31 pedidos, 83 partes,
  venta 16.119,10 sin IVA, verificado en v_linea. Carga: `Claude outputs\CARGA_PEDIDOS_2026-11-29.sql`.
  Sin costo, proveedor ni tracking. NO se cargó IMPORTAR_PENDIENTES.xlsx. Falta: pedidos manuales;
  recién ahí dejar de llenar los Excel viejos. La migración de cotizaciones pasa a ser 012.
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
- 29-nov mañana: agente por Telegram probado de punta a punta (ver PRÓXIMA SESIÓN). Alejandro: "por ahora
  funciona"; sigue con el próximo paso del plan en OTRA sesión.

## Archivos clave
- `workflow-pro\supabase\migrations\010_lineas.sql`, `src\pages\Lineas.jsx`
- `workflow-pro\mcp_server\server.py` (tools), `tools\shared\presupuesto.py`
- `C:\MasterPartesBot\agente\` (CLAUDE.md, .claude\skills, settings), `relay\telegram_relay.py`
- `workflow-pro\INVENTARIO_2026-11-25.md` (qué fuentes existen y dónde)
- `PUBLICAR.bat` (push → Vercel; el push solo funciona desde la laptop)


## PRÓXIMA SESIÓN — empezar acá (handout 29-nov, después del bot)

### Dónde estamos contra el plan original (25-nov)
| Objetivo | Estado |
|---|---|
| 1. Santiago cotiza solo mientras Alejandro no está | **HECHO** (paso 2 + 3): Telegram → agente con las mismas skills, tools y workers. "Por ahora funciona". |
| 2. Un solo registro por parte (reemplaza DESPACHO / PROVINCIAS / FACTURAS POR COBRAR) | base y página Líneas listas; **faltan import (paso 1), cotizaciones (4) y adjudicación/despacho (5)** |
| 3. Costo / facturado / margen bruto | vista `v_margen_mes` existe; **falta export (7)** |
Pendientes chicos del paso 0: aplicar `009_envio_clase.sql`, retirar legado, rotar credenciales de Inpart.

### Reglas (no reabrir)
- **NO construir un proceso paralelo para cotizar en remoto.** El pipeline (`relay\pipeline.py`, `ia_min.py`,
  `PROBAR_PIPELINE.bat`) queda apagado. Velocidad/precisión del bot: más adelante, dentro del agente.
- **No tocar la skill `masterpartes-cotizacion` ni el proceso de escritorio** sin mostrar el cambio exacto y
  esperar el OK de Alejandro.
- Una sesión por paso; Sonnet; al terminar cada paso: probar, actualizar la tabla "Pasos" y "Estado", commit.

### Orden (acordado en el handout; Alejandro puede cambiarlo al empezar)
**Paso 1 — Import de pendientes (desbloquea todo lo demás).**
`workflow-pro\Claude outputs\IMPORTAR_PENDIENTES.xlsx` → Alejandro lo revisa (15–20 min, con la sesión al lado
para dudas) → se carga en Supabase (pegar en la página Líneas, o insertarlo la sesión por la tool MCP si la grilla
falla). Listo cuando: `v_linea` muestra los pendientes y el conteo coincide con lo pendiente de DESPACHO /
PROVINCIAS / FACTURAS POR COBRAR. Desde ahí, esos Excel dejan de llenarse.

**Paso 4 — Guardar cotizaciones (de Alejandro y de Santiago).**
Migración `012_cotizaciones.sql`: `cotizacion` (ref, fecha, origen Alejandro/Santiago, cliente, tier, clave SIPO,
cierre, vehículo, VIN) + `cotizacion_linea` (número, descripción, cant, fuente, FOB, costo Quito, sugerido,
precio_ofertado, adjudicado, precio_adjudicado). `shared/cotizacion.guardar` (lo llama `quote_list`) escribe
también en Supabase → Santiago queda cubierto sin tocar nada más. Escritorio: el lote SIPO sale en Excel y no
siempre pasa por `quote_list` → tool `guardar_cotizacion` + 1 línea al final de la skill (MOSTRAR el diff y
esperar OK). Precio ofertado: "ofertado <clave/ref> 1:250 2:80" por el carril sin IA (`directo.py`) o editado en
Líneas. Listo cuando: una cotización de Santiago y un lote de escritorio aparecen con sus líneas.

**Paso 5 — Adjudicación y despacho.**
(a) Captura de adjudicación → tool `adjudicar` (vista previa + "sí", como `record_delivery`): busca la
cotización por clave/ref y crea `Order` + `OrderItem` estado `adjudicado` con precio adjudicado y vence = 20 días
hábiles (o lo que diga la aseguradora). (b) Panatlantic: captura de la tabla de despacho + Word de facturas de
proveedor → actualiza estado (`despachado`), WR / tracking y costo real por línea. Probar con una adjudicación y
un despacho reales ya pasados. Listo cuando: una adjudicación real termina como líneas en Líneas y un despacho
real las mueve de estado.

**Paso 6 — Alertas a Santiago (sin IA).** El relay consulta `v_alertas` a horas fijas (ej. 08:00 y 17:00 Quito) y
manda por Telegram: atrasados, problema, llegó sin destino. No repetir la misma alerta (guardar ids avisados).
Listo cuando: una fila de prueba genera una sola alerta.

**Paso 7 — Margen.** Tool `exportar_margen(mes)` + `/margen 2026-11` por Telegram → xlsx de `v_margen_mes`
(costo, facturado, margen) para el agente contable. Listo cuando: el total cuadra con Líneas.

**Paso 8 — Seguridad.** Login obligatorio en el dashboard (hay `AuthContext`: verificar que bloquee); RLS: la
anon key (va en el userscript) solo lee/escribe las tablas de trabajos de los workers; `service_role` solo en el
`.env` del MCP; rotar Inpart (estaba en texto plano en `SESSION_SUMMARY.md`). ⚠ Líneas está publicada en Vercel:
si hoy se ve sin login, **subir este paso al primer lugar**.

### Bot de Telegram: pendientes (no ahora; ver detalle abajo)
Velocidad (tool precio PartSouq + costo; agente permanente), Mitsubishi en Partslink24 sin probar, fotos de
entrega/gasto sin probar, carril liviano con tabla vieja, "parachoque delantero" lee también el trasero, AVK
etiqueta genuino/alterno, versionar `C:\MasterPartesBot` en git sin secretos ni perfil de Chrome.

### Cómo arrancar cada sesión
1. App de escritorio → conversación nueva → **Sonnet** → carpetas `workflow-pro` y `C:\MasterPartesBot` conectadas.
2. Pedir permiso de borrado para `workflow-pro` si va a haber commits (si no, git deja `.lock`).
3. Escribir: *"Lee PLAN_MASTER_PARTES.md en workflow-pro, sección PRÓXIMA SESIÓN, y hacé el paso N. Hablame en
   inglés."*
4. Al terminar: probar, actualizar "Pasos" y "Estado", commit, `PUBLICAR.bat`.

## Bot de Telegram — cierre 29-nov (referencia)

### REGLA: NO construir un proceso paralelo para cotizar en remoto
Decisión de Alejandro (29-nov), no reabrir: **Telegram llama al AGENTE, que cotiza igual que Alejandro desde la
app de escritorio** (mismas skills, mismas tools, mismos workers). El pipeline propio (`relay\pipeline.py`,
`ia_min.py`, `PROBAR_PIPELINE.bat`) era ineficiente y cotizaba mucho peor: queda apagado y no se sigue. La
velocidad y la precisión se mejoran DENTRO de este camino (workers, tools, reglas del agente), más adelante.

### Qué sigue
El bot **funciona por ahora**. Alejandro quiere pasar al **próximo paso de la construcción** (tabla "Pasos"
arriba): preguntarle cuál antes de empezar; no reordenar sin su acuerdo. Del paso 1 sigue pendiente el import
(Alejandro); los pasos 4–8 no se empezaron.

### Qué se hizo el 29-nov
- **Montaje:** `MODO_REMOTO.bat` abre un Chrome de trabajo aparte (perfil `chrome_trabajo`, sin Gmail): Telegram
  web, PartSouq / AVK / Partslink24 `#mpworker`, oempartsonline.com, mbpartsgiant. El agente cierra las pestañas
  que abre. La ventana del bot ya no imprime las llamadas HTTP (`MP_VERBOSE=1` para verlas).
- **Agente** (`C:\MasterPartesBot\agente`): CLAUDE.md + copia exacta de las skills; conversación persistente
  (`--resume`; se reinicia por día, cada 15 pedidos, `/nuevo` o error). Un pedido a la vez; lotes los cotiza
  Alejandro. Salida de teléfono: GEN y ALT, costo en Quito -> sugerido. Subasta cerrada: avisa y no cotiza.
  AVK sin flete de referencia: precio en € y pedir volumen. Nunca descartar un alterno: mostrarlo con ⚠.
  Si PartSouq no tiene genuino, revisar los sitios OEM de EE.UU. (decisión: optimizar el tiempo después).
- **Worker PartSouq (v12):** piezas ocultas en la 1ª entrada del VIN se leen en la otra; un VIN con un solo
  catálogo (salta directo al vehículo) ya no da `vin_sin_catalogo`.
- **eBay (`agent\ebay_service.py`, compartido con escritorio):** el filtro de marca iba sin llaves, eBay lo
  ignoraba y TODO salía como "genuino" (sin alterno). Corregido y verificado. Cotizaciones anteriores con
  "eBay genuino" y marca conocida pueden haber sido alternos.
- **Carril sin IA (`relay\directo.py`):** corregido (mostraba siempre `--`: las filas están en la cotización
  guardada, `quote_list` solo devuelve ref y tabla); las frases ("cotizá la clave…") van al agente.
- **Skill `masterpartes-cotizacion`:** Alejandro guardó el cambio (revisar la 2ª entrada de PartSouq).

### Probado por Telegram (tiempos reales, una corrida de cada una)
| Pedido | Carril | Tiempo | Antes |
|---|---|---|---|
| número + nombre (Ford) | sin IA | 7 s | agente 27 s |
| `cliente zurich` (tier A) | sin IA | 3 s | — |
| parachoque + VIN (Mitsubishi) | agente | 42 s | 105 s |
| parabrisas + VIN (Skoda, AVK) | agente | 46 s | — |
| captura de subasta, 2 piezas (RAV4) | agente | 89 s | 154 s |
| subasta cerrada sin aclaración | agente | 6 s | — |

### Pendiente (cuando se retome el bot)
1. Velocidad: ideas no aprobadas — una tool que devuelva precio PartSouq + costo puesto; proceso del agente
   permanente. Lo lento suele ser una página que el worker no entiende y el agente la hace a mano.
2. Sin probar: Mitsubishi en Partslink24 (`mmc_parts`); foto de entrega o de gasto por Telegram.
3. Carril sin IA muestra solo el precio OEM, no el genuino de eBay más barato (sin decidir). El encabezado con
   cliente no muestra el tier. Subir un pedido grande no está probado (no es el uso previsto).
4. Carril liviano (`preguntar_a_claude`, `C:\MasterPartesBot\CLAUDE.md`) sigue con la tabla vieja.
5. "parachoque delantero" también lee el diagrama trasero. AVK: confirmar etiqueta genuino/alterno.
6. `C:\MasterPartesBot` no está en git (respaldos en `_respaldo-2026-11-29`): versionarlo sin secretos ni el
   perfil de Chrome.

**Mañas del entorno:** git en la VM necesita permiso de borrado (si no, deja `.lock`). La VM no hace push:
`PUBLICAR.bat`. Workers: `python tools/build_userscript.py`, subir `@version`, pegar en Tampermonkey y reabrir el
Chrome de trabajo. Cambios en `relay\` piden reiniciar `MODO_REMOTO.bat`; cambios en el MCP, reiniciar la app de
Claude. 409 en el bot = otra instancia: terminar python.exe / claude.exe. El shell de la VM no llega a Supabase
ni a eBay (usar las tools MCP). Los tiempos de cada pedido están en `relay\uso.csv` (hora de Quito). Misma cuota
del plan: sesiones cortas.

## Rutina de compra (acordada 29-nov-2026)
Al comprar, Alejandro manda captura del pedido. Se cruzan las piezas con las lineas abiertas, vista previa y, con "si", `actualizar_lineas`: estado -> comprado y precio_compra.
- precio_compra = precio en EUR sin IVA 21% x tipo de cambio BCE del dia de la compra x 1.05 (ISD). En compras USD: pagado x 1.05.
- Sin flete ni aduana: es una vista general de utilidad, no auditoria. (Auvika funciona con saldo; no se concilian las recargas.)
- Pieza sin match o con mas de una linea posible: preguntar.

## Vista de utilidad (desde 29-nov-2026, sin carga retroactiva)
Compras: rutina de compra. Ventas: `registrar_factura` (monto sin IVA). Flete/aduana/otros: `record_expense` (con iva_usd para separarlo). Consulta: `resumen_utilidad`. Falta reiniciar la app y probar con datos reales.
