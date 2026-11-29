// pendientes.js — estado y tareas POR PEDIDO a partir de v_linea (lo mismo que Líneas).
// Un pedido está atrasado si UNA parte lo está. Reparto: Alejandro compra, despacha y aduana hasta
// que llega a Quito; desde ahí Santiago. Facturar: Alejandro. Cobrar: los dos.

export const ETAPAS = [
  { k: "adjudicado", l: "Sin comprar" },
  { k: "comprado", l: "Comprado" },
  { k: "transito", l: "En tránsito" },
  { k: "en_bodega", l: "Bodega Miami" },
  { k: "despachado", l: "Despachado" },
  { k: "en_aduana", l: "Aduana" },
  { k: "en_quito", l: "En Quito" },
  { k: "enviado_cliente", l: "Enviado a cliente" },
];
const NOMBRE = Object.fromEntries(ETAPAS.map((e) => [e.k, e.l.toLowerCase()]));
const ORDEN = ETAPAS.map((e) => e.k);
const SALIO = ["enviado_cliente", "entregado", "cancelado"];
const DIAS_RIESGO = 5;      // hábiles antes de vencer sin estar en Quito
const DIAS_COMPRA = 1;      // hábiles desde la adjudicación sin comprar
const DIAS_TRACKING = 3;    // días desde la compra sin tracking

const dm = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "?");
const sumar = (iso, n) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const sumarHabiles = (iso, n) => {
  let d = iso;
  while (n > 0) {
    d = sumar(d, 1);
    const dia = new Date(d + "T00:00:00Z").getUTCDay();
    if (dia !== 0 && dia !== 6) n--;
  }
  return d;
};
export const atrasada = (r, hoy) => !SALIO.includes(r.estado) && !!r.vence && r.vence < hoy;

// Lo que hay que hacer con UNA línea. nivel: 3 problema · 2 atrasada · 1 por atrasarse / falta · 0 seguir
export function motivos(r, hoy) {
  if (r.estado === "cancelado") return [];
  const out = [];
  const quien = ["en_quito", "enviado_cliente", "entregado"].includes(r.estado) ? "Santiago" : "Alejandro";
  const add = (nivel, texto, q = quien) => out.push({ nivel, texto, quien: q });
  if (r.problema) add(3, `Problema: ${r.problema}`);
  if (atrasada(r, hoy)) add(2, `Atrasada (${NOMBRE[r.estado] || r.estado})`);
  else if (!SALIO.includes(r.estado)) {
    const porVencer = !!r.vence && r.vence <= sumarHabiles(hoy, DIAS_RIESGO);
    if (r.estado === "adjudicado" && r.fecha_pedido && sumarHabiles(r.fecha_pedido, DIAS_COMPRA) < hoy) add(1, "Sin comprar");
    else if (r.estado === "comprado" && !r.tracking_number && r.fecha_compra && sumar(r.fecha_compra, DIAS_TRACKING) < hoy) add(1, "Comprada sin tracking");
    else if (porVencer) add(1, `Vence ${dm(r.vence)} y sigue ${NOMBRE[r.estado] || r.estado}`);
  }
  if (r.estado === "en_quito" && !r.destino) add(1, "En Quito sin destino");
  if (["enviado_cliente", "entregado"].includes(r.estado) && !r.prueba_entrega) add(1, "Falta comprobante de entrega", "Santiago");
  if (r.estado === "entregado" && !r.factura_numero) add(0, "Facturar", "Alejandro");
  if (r.factura_numero && !r.fecha_cobro && r.fecha_factura
      && sumar(r.fecha_factura, r.plazo_pago_dias || 30) < hoy) add(2, `Cobro vencido (fact. ${r.factura_numero})`, "Ambos");
  return out;
}

const primera = (a, b) => (a || "9999").localeCompare(b || "9999");

export function armar(rows, hoy) {
  const filas = rows.filter((r) => r.estado !== "cancelado" && !r.archivado);
  const m = new Map();
  for (const r of filas) {
    const id = r.pedido_id || "sin-pedido";
    if (!m.has(id)) m.set(id, { id, placa: r.placa, pedido: r.numero_pedido, cliente: r.cliente, filas: [] });
    m.get(id).filas.push(r);
  }
  const pedidos = [...m.values()].map((g) => {
    const abiertas = g.filas.filter((r) => r.estado !== "entregado");
    const atrasado = g.filas.some((r) => atrasada(r, hoy));
    return { ...g,
      abierto: abiertas.length > 0,
      // el pedido va en la etapa de su parte más atrás
      etapa: abiertas.map((r) => r.estado).sort((a, b) => ORDEN.indexOf(a) - ORDEN.indexOf(b))[0] || null,
      vence: abiertas.map((r) => r.vence).filter(Boolean).sort()[0] || null,
      atrasado,
      riesgo: !atrasado && abiertas.some((r) => motivos(r, hoy).some((x) => x.nivel === 1 || x.nivel === 3)),
    };
  }).sort((a, b) => primera(a.vence, b.vence));

  // una tarea por pedido y responsable
  const tareas = [];
  for (const g of pedidos) {
    const porQuien = new Map();
    for (const r of g.filas) for (const x of motivos(r, hoy)) {
      if (!porQuien.has(x.quien)) porQuien.set(x.quien, { nivel: 0, motivos: new Map() });
      const t = porQuien.get(x.quien);
      t.nivel = Math.max(t.nivel, x.nivel);
      if (!t.motivos.has(x.texto)) t.motivos.set(x.texto, { texto: x.texto, nivel: x.nivel, partes: [] });
      t.motivos.get(x.texto).partes.push({ id: r.id, nombre: r.producto_nombre });
    }
    for (const [quien, t] of porQuien) tareas.push({ id: `${g.id}-${quien}`, quien, nivel: t.nivel, g,
      motivos: [...t.motivos.values()].sort((a, b) => b.nivel - a.nivel) });
  }
  tareas.sort((a, b) => b.nivel - a.nivel || primera(a.g.vence, b.g.vence));

  const abiertos = pedidos.filter((g) => g.abierto);
  return {
    tareas,
    etapas: ETAPAS.map((e) => {
      const p = abiertos.filter((g) => g.etapa === e.k);
      return { ...e, n: p.length, atrasados: p.filter((g) => g.atrasado).length, pedidos: p };
    }),
    abiertos: abiertos.length,
    atrasados: abiertos.filter((g) => g.atrasado).length,
    enRiesgo: abiertos.filter((g) => g.riesgo).length,
    porCobrar: filas.filter((r) => r.factura_numero && !r.fecha_cobro).reduce((s, r) => s + (Number(r.venta_total) || 0), 0),
  };
}
