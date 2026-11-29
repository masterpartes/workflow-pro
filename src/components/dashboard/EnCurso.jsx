// EnCurso.jsx — pedidos en curso, uno por línea, ordenados por fecha de entrega (primero lo más próximo).
import React from "react";
import { Link } from "react-router-dom";

const dmy = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : "—");

// La solicitud viene en las notas del pedido; en SIPO es la clave.
export function solicitud(o) {
  const m = /SOLICITUD\s+(\S+?)(?=[\s.,;]|$)/i.exec(o?.notas || "");
  if (m) return m[1];
  return /\bSIPO\b/i.test(o?.notas || "") ? o.clave || "—" : "—";
}

export function enCurso(rows, orders) {
  const cabecera = new Map(orders.map((o) => [o.id, o]));
  const m = new Map();
  for (const r of rows) {
    if (r.archivado || r.estado === "cancelado" || !r.pedido_id) continue;
    if (!m.has(r.pedido_id)) m.set(r.pedido_id, []);
    m.get(r.pedido_id).push(r);
  }
  return [...m.entries()]
    .map(([id, filas]) => {
      const abiertas = filas.filter((r) => r.estado !== "entregado");
      if (!abiertas.length) return null;
      const f = filas[0];
      return {
        id,
        titulo: f.numero_pedido || "—",
        partes: abiertas.map((r) => r.producto_nombre + (r.cantidad > 1 ? ` x${r.cantidad}` : "")).join(", "),
        n: abiertas.length,
        aseguradora: f.cliente || "—",
        placa: f.placa || "—",
        solicitud: solicitud(cabecera.get(id)),
        taller: f.taller || "—",
        entrega: abiertas.map((r) => r.vence).filter(Boolean).sort()[0] || null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => (a.entrega || "9999").localeCompare(b.entrega || "9999") || a.titulo.localeCompare(b.titulo));
}

const COLS = ["Entrega", "Pedido", "Partes", "Aseguradora", "Placa", "Solicitud", "Taller"];

export default function EnCurso({ rows, orders, hoy }) {
  const lista = enCurso(rows, orders);
  const celda = "px-3 py-2.5 truncate";
  return (
    <section className="panel overflow-hidden">
      <h2 className="panel-title border-b border-slate-100 px-4 py-2">Pedidos en curso ({lista.length})</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] table-fixed text-sm text-slate-700">
          <colgroup>
            {["8%", "23%", "27%", "11%", "9%", "8%", "14%"].map((w, i) => <col key={i} style={{ width: w }} />)}
          </colgroup>
          <thead>
            <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
              {COLS.map((c) => <th key={c} className="px-3 py-2 font-semibold">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => {
              const tarde = p.entrega && p.entrega < hoy;
              return (
                <tr key={p.id} className={`border-t border-slate-100 hover:bg-blue-50/60`}>
                  <td className={celda}>
                    <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums ${tarde ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-700"}`}>{dmy(p.entrega)}</span>
                  </td>
                  <td className={celda} title={p.titulo}>
                    <Link to={`/lineas?pedido=${p.id}`} className="font-semibold text-slate-900 hover:text-blue-700">{p.titulo}</Link>
                  </td>
                  <td className={`${celda} text-slate-500`} title={p.partes}>{p.n > 1 ? `(${p.n}) ` : ""}{p.partes}</td>
                  <td className={celda} title={p.aseguradora}>{p.aseguradora}</td>
                  <td className={`${celda} font-medium tracking-wide`}>{p.placa}</td>
                  <td className={celda}>{p.solicitud}</td>
                  <td className={celda} title={p.taller}>{p.taller}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
