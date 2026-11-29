// pendientes.js — arma el estado de la importación y la lista "por hacer" a partir de v_linea
// (los mismos datos que Líneas). Cada línea cae en UNA sola tarea: la primera que le toca.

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

const SALIO = ["enviado_cliente", "entregado", "cancelado"];
export const atrasada = (r, hoy) => !SALIO.includes(r.estado) && !!r.vence && r.vence < hoy;

const sumarDias = (iso, n) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const cobroVencido = (r, hoy) => !!r.factura_numero && !r.fecha_cobro && !!r.fecha_factura
  && sumarDias(r.fecha_factura, r.plazo_pago_dias || 30) < hoy;

export const TAREAS = [
  { id: "problema", quien: "Alejandro", titulo: "Resolver problemas",
    que: "Líneas marcadas con problema.",
    f: (r) => !!r.problema && r.estado !== "entregado" },
  { id: "comprar", quien: "Alejandro", titulo: "Comprar",
    que: "Adjudicadas sin compra. Después de comprar, mandar la captura.",
    f: (r) => r.estado === "adjudicado" },
  { id: "reclamar", quien: "Alejandro", titulo: "Reclamar atrasadas en camino",
    que: "Vencidas y todavía fuera de Quito: revisar con proveedor o Panatlantic y avisar al cliente.",
    f: (r, hoy) => ["comprado", "transito", "en_bodega", "despachado", "en_aduana"].includes(r.estado) && atrasada(r, hoy) },
  { id: "tracking", quien: "Alejandro", titulo: "Conseguir tracking",
    que: "Compradas sin número de tracking.",
    f: (r) => r.estado === "comprado" && !r.tracking_number },
  { id: "despachar", quien: "Alejandro", titulo: "Despachar desde Miami",
    que: "En bodega y sin despacho a Panatlantic.",
    f: (r) => r.estado === "en_bodega" && !r.despacho },
  { id: "enviar", quien: "Santiago", titulo: "Entregar o enviar lo que está en Quito",
    que: "Si falta destino, definirlo.",
    f: (r) => r.estado === "en_quito" },
  { id: "prueba", quien: "Santiago", titulo: "Confirmar entregas",
    que: "Enviadas al cliente: mandar la foto del comprobante.",
    f: (r) => r.estado === "enviado_cliente" },
  { id: "facturar", quien: "Alejandro", titulo: "Facturar",
    que: "Entregadas sin factura.",
    f: (r) => r.estado === "entregado" && !r.factura_numero },
  { id: "cobrar", quien: "Alejandro", titulo: "Cobrar facturas vencidas",
    que: "Pasó el plazo de pago del cliente.",
    f: (r, hoy) => cobroVencido(r, hoy) },
];

const primera = (a, b) => (a || "9999").localeCompare(b || "9999");

// Junta líneas por pedido para que la lista sea corta.
export function porPedido(filas, hoy) {
  const m = new Map();
  for (const r of filas) {
    const id = r.pedido_id || r.id;
    if (!m.has(id)) m.set(id, { id, placa: r.placa, pedido: r.numero_pedido, cliente: r.cliente, filas: [] });
    m.get(id).filas.push(r);
  }
  return [...m.values()].map((g) => ({ ...g,
    vence: g.filas.map((r) => r.vence).filter(Boolean).sort()[0] || null,
    atrasado: g.filas.some((r) => atrasada(r, hoy)),
  })).sort((a, b) => primera(a.vence, b.vence));
}

export function armar(rows, hoy) {
  const filas = rows.filter((r) => r.estado !== "cancelado" && !r.archivado);
  const etapas = ETAPAS.map((e) => {
    const f = filas.filter((r) => r.estado === e.k);
    return { ...e, n: f.length, atrasadas: f.filter((r) => atrasada(r, hoy)).length, pedidos: porPedido(f, hoy) };
  });
  const usadas = new Set();
  const tareas = TAREAS.map((t) => {
    const f = filas.filter((r) => !usadas.has(r.id) && t.f(r, hoy));
    f.forEach((r) => usadas.add(r.id));
    return { ...t, n: f.length, atrasadas: f.filter((r) => atrasada(r, hoy)).length, pedidos: porPedido(f, hoy) };
  }).filter((t) => t.n);
  const abiertas = filas.filter((r) => r.estado !== "entregado");
  return {
    etapas, tareas,
    abiertas: abiertas.length,
    atrasadas: abiertas.filter((r) => atrasada(r, hoy)).length,
    porVencer: abiertas.filter((r) => !SALIO.includes(r.estado) && r.vence && r.vence >= hoy && r.vence <= sumarDias(hoy, 7)).length,
    porCobrar: filas.filter((r) => r.factura_numero && !r.fecha_cobro).reduce((s, r) => s + (Number(r.venta_total) || 0), 0),
  };
}
