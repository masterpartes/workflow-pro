// Operacion.jsx — estado de la importación + lista "por hacer". Solo lectura; se edita en Líneas.
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { armar } from "./pendientes";

const dm = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "sin fecha");

function Pedidos({ pedidos, hoy }) {
  return (
    <ul className="divide-y divide-slate-100">
      {pedidos.map((g) => (
        <li key={g.id} className="py-2 flex gap-3 text-sm">
          <span className={`w-12 shrink-0 tabular-nums ${g.vence && g.vence < hoy && g.atrasado ? "text-red-600 font-semibold" : "text-slate-500"}`}>{dm(g.vence)}</span>
          <span className="min-w-0">
            <span className="font-medium text-slate-900">{g.placa || g.pedido || "Sin pedido"}</span>
            <span className="text-slate-500"> · {g.cliente || "?"}{g.placa && g.pedido ? ` · ${g.pedido}` : ""}</span>
            <span className="block text-slate-600">
              {g.filas.map((r) => r.producto_nombre
                + (r.problema ? ` (${r.problema})` : "")
                + (r.estado === "en_quito" ? ` → ${r.destino || "SIN DESTINO"}` : "")
                + (r.factura_numero && !r.fecha_cobro ? ` (fact. ${r.factura_numero})` : "")).join(", ")}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Cifra({ label, valor, rojo }) {
  return (
    <div className="bg-white rounded-xl shadow p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`text-3xl font-bold ${rojo ? "text-red-600" : "text-slate-900"}`}>{valor}</p>
    </div>
  );
}

export default function Operacion({ rows, hoy }) {
  const [quien, setQuien] = useState("Todos");
  const [etapa, setEtapa] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const d = armar(rows, hoy);
  const tareas = d.tareas.filter((t) => quien === "Todos" || t.quien === quien);
  const sel = d.etapas.find((e) => e.k === etapa);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Cifra label="Líneas abiertas" valor={d.abiertas} />
        <Cifra label="Atrasadas" valor={d.atrasadas} rojo={d.atrasadas > 0} />
        <Cifra label="Vencen en 7 días" valor={d.porVencer} />
        <Cifra label="Por cobrar (sin IVA)" valor={`$${d.porCobrar.toLocaleString("en-US", { maximumFractionDigits: 0 })}`} />
      </div>

      <section className="bg-white rounded-xl shadow p-4">
        <h2 className="text-lg font-bold text-slate-900 mb-3">Estado de las importaciones</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {d.etapas.map((e) => (
            <button key={e.k} type="button" onClick={() => setEtapa(etapa === e.k ? null : e.k)}
              className={`rounded-lg border p-3 text-left ${etapa === e.k ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}>
              <span className="block text-xs text-slate-500">{e.l}</span>
              <span className="block text-2xl font-bold text-slate-900">{e.n}</span>
              <span className={`block text-xs ${e.atrasadas ? "text-red-600" : "text-transparent"}`}>{e.atrasadas} atrasadas</span>
            </button>
          ))}
        </div>
        {sel && <div className="mt-3">{sel.n ? <Pedidos pedidos={sel.pedidos} hoy={hoy} /> : <p className="text-sm text-slate-500">Nada en esta etapa.</p>}</div>}
      </section>

      <section className="bg-white rounded-xl shadow p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-lg font-bold text-slate-900">Por hacer</h2>
          <div className="flex gap-1">
            {["Todos", "Alejandro", "Santiago"].map((q) => (
              <button key={q} type="button" onClick={() => setQuien(q)}
                className={`rounded-full px-3 py-1 text-xs ${quien === q ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-600"}`}>{q}</button>
            ))}
          </div>
        </div>
        {tareas.length === 0 && <p className="text-sm text-slate-500">Nada pendiente.</p>}
        {tareas.map((t) => (
          <div key={t.id} className="border-t border-slate-100">
            <button type="button" onClick={() => setAbierta(abierta === t.id ? null : t.id)}
              aria-expanded={abierta === t.id} className="w-full flex items-center gap-3 py-3 text-left">
              <span className="text-slate-400 w-3">{abierta === t.id ? "▾" : "▸"}</span>
              <span className="flex-1">
                <span className="font-semibold text-slate-900">{t.titulo}</span>
                <span className="block text-xs text-slate-500">{t.quien} · {t.que}</span>
              </span>
              <span className="text-right">
                <span className="block text-sm font-semibold text-slate-900">{t.n} {t.n === 1 ? "línea" : "líneas"} · {t.pedidos.length} {t.pedidos.length === 1 ? "pedido" : "pedidos"}</span>
                {t.atrasadas > 0 && <span className="block text-xs text-red-600">{t.atrasadas} atrasadas</span>}
              </span>
            </button>
            {abierta === t.id && <div className="pl-6 pb-3"><Pedidos pedidos={t.pedidos} hoy={hoy} /></div>}
          </div>
        ))}
        <p className="mt-3 text-sm"><Link to="/lineas" className="text-blue-600 font-medium">Corregir en Líneas →</Link></p>
      </section>
    </div>
  );
}
