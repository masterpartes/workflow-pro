// Operacion.jsx — estado de los pedidos + tareas. Cada pedido o parte abre su fila en Líneas.
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { armar } from "./pendientes";

const dm = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "—");
const ir = (pedido, linea) => `/lineas?pedido=${pedido}${linea ? `&linea=${linea}` : ""}`;
const titulo = (g) => [g.placa, g.pedido, g.cliente].filter(Boolean).join(" · ") || "Sin pedido";

function Cifra({ label, valor, color = "text-slate-900" }) {
  return (
    <div className="bg-white rounded-xl shadow p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`text-3xl font-bold ${color}`}>{valor}</p>
    </div>
  );
}

const SECCIONES = [
  { t: "Problemas y atrasos", f: (x) => x.nivel >= 2, borde: "border-red-500" },
  { t: "Por atrasarse o falta algo", f: (x) => x.nivel === 1, borde: "border-amber-400" },
  { t: "Para facturar", f: (x) => x.nivel === 0, borde: "border-slate-300" },
];

export default function Operacion({ rows, hoy }) {
  const [quien, setQuien] = useState("Todos");
  const [etapa, setEtapa] = useState(null);
  const d = armar(rows, hoy);
  const tareas = d.tareas.filter((t) => quien === "Todos" || t.quien === quien || t.quien === "Ambos");
  const sel = d.etapas.find((e) => e.k === etapa);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Cifra label="Pedidos abiertos" valor={d.abiertos} />
        <Cifra label="Pedidos atrasados" valor={d.atrasados} color={d.atrasados ? "text-red-600" : undefined} />
        <Cifra label="Pedidos en riesgo" valor={d.enRiesgo} color={d.enRiesgo ? "text-amber-600" : undefined} />
        <Cifra label="Por cobrar (sin IVA)" valor={`$${d.porCobrar.toLocaleString("en-US", { maximumFractionDigits: 0 })}`} />
      </div>

      <section className="bg-white rounded-xl shadow p-4">
        <h2 className="text-lg font-bold text-slate-900">Pedidos por etapa</h2>
        <p className="text-xs text-slate-500 mb-3">Cada pedido cuenta una vez, en la etapa de su parte más atrás.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {d.etapas.map((e) => (
            <button key={e.k} type="button" onClick={() => setEtapa(etapa === e.k ? null : e.k)}
              className={`rounded-lg border p-3 text-left ${etapa === e.k ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}>
              <span className="block text-xs text-slate-500">{e.l}</span>
              <span className="block text-2xl font-bold text-slate-900">{e.n}</span>
              <span className={`block text-xs ${e.atrasados ? "text-red-600" : "text-transparent"}`}>{e.atrasados} atrasados</span>
            </button>
          ))}
        </div>
        {sel && (
          <ul className="mt-3 divide-y divide-slate-100">
            {sel.pedidos.map((g) => (
              <li key={g.id}>
                <Link to={ir(g.id)} className="flex gap-3 py-2 text-sm hover:bg-slate-50">
                  <span className={`w-12 ${g.atrasado ? "text-red-600 font-semibold" : "text-slate-500"}`}>{dm(g.vence)}</span>
                  <span className="text-slate-900">{titulo(g)}</span>
                  <span className="ml-auto text-slate-500">{g.filas.length} {g.filas.length === 1 ? "parte" : "partes"}</span>
                </Link>
              </li>
            ))}
            {!sel.n && <li className="py-2 text-sm text-slate-500">Ningún pedido en esta etapa.</li>}
          </ul>
        )}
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
        {!tareas.length && <p className="text-sm text-slate-500">Nada pendiente.</p>}
        {SECCIONES.map((s) => {
          const lista = tareas.filter(s.f);
          if (!lista.length) return null;
          return (
            <div key={s.t} className="mb-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-2">{s.t} ({lista.length})</h3>
              <ul className="space-y-2">
                {lista.map((t) => (
                  <li key={t.id} className={`border-l-4 ${s.borde} pl-3 py-1`}>
                    <div className="flex flex-wrap items-baseline gap-2 text-sm">
                      <Link to={ir(t.g.id, t.motivos[0].partes[0].id)} className="font-semibold text-slate-900 hover:underline">{titulo(t.g)}</Link>
                      <span className="text-xs text-slate-500">vence {dm(t.g.vence)}</span>
                      <span className="ml-auto rounded-full bg-slate-100 px-2 text-xs text-slate-700">{t.quien}</span>
                    </div>
                    {t.motivos.map((mo) => (
                      <p key={mo.texto} className="text-sm text-slate-600">
                        <span className={mo.nivel >= 2 ? "text-red-600" : ""}>{mo.texto}: </span>
                        {mo.partes.map((p, i) => (
                          <React.Fragment key={p.id}>
                            {i > 0 && ", "}
                            <Link to={ir(t.g.id, p.id)} className="text-blue-600 hover:underline">{p.nombre}</Link>
                          </React.Fragment>
                        ))}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </div>
  );
}
