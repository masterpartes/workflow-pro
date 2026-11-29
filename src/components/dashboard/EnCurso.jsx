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
  const celda = "px-2 py-1 truncate";
  return (
    <section className="bg-white rounded-xl shadow p-4">
      <h2 className="text-lg font-bold text-slate-900 mb-2">Pedidos en curso ({lista.length})</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] table-fixed text-xs">
          <colgroup>
            {["8%", "21%", "30%", "10%", "7%", "8%", "16%"].map((w, i) => <col key={i} style={{ width: w }} />)}
          </colgroup>
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-500">
              {COLS.map((c) => <th key={c} className="px-2 py-1 font-medium">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => {
              const tarde = p.entrega && p.entrega < hoy;
              return (
                <tr key={p.id} className={`border-b border-slate-100 ${tarde ? "bg-red-50" : "hover:bg-slate-50"}`}>
                  <td className={`${celda} tabular-nums ${tarde ? "text-red-600 font-semibold" : ""}`}>{dmy(p.entrega)}</td>
                  <td className={celda} title={p.titulo}>
                    <Link to={`/lineas?pedido=${p.id}`} className="font-medium text-blue-700 hover:underline">{p.titulo}</Link>
                  </td>
                  <td className={celda} title={p.partes}>{p.n > 1 ? `(${p.n}) ` : ""}{p.partes}</td>
                  <td className={celda} title={p.aseguradora}>{p.aseguradora}</td>
                  <td className={celda}>{p.placa}</td>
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
