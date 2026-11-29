// Operacion.jsx — resumen (torta + avance por etapa) y las tareas de cada uno, en paralelo.
// Las tareas salen de los datos: se cierran solas al corregir la parte. Pasar una a la otra persona
// guarda una fila en Tarea marcada [reasig:<tarea>], así Santiago también la ve en Telegram.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Tarea } from "@/api/entities";
import { armar } from "./pendientes";

const dm = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "—");
const ir = (pedido, linea) => `/lineas?pedido=${pedido}${linea ? `&linea=${linea}` : ""}`;
const titulo = (g) => [g.placa, g.pedido].filter(Boolean).join(" · ") || "Sin pedido";
const PERSONAS = ["Alejandro", "Santiago"];
const marcaDe = (t) => /\[reasig:([^\]]+)\]/.exec(t.descripcion || "")?.[1];
const PUNTO = ["bg-slate-300", "bg-amber-400", "bg-red-500", "bg-red-700"];

export function reasignar(tareas, filas) {
  const m = new Map();
  for (const f of filas) if (f.estado === "pendiente" && marcaDe(f)) m.set(marcaDe(f), f);
  return tareas.map((t) => {
    const f = m.get(t.id);
    return f ? { ...t, quien: f.asignado_a, reasignada: f } : t;
  });
}

function Torta({ partes, total }) {
  const R = 38, C = 2 * Math.PI * R;
  let desde = 0;
  return (
    <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0" role="img"
      aria-label={partes.map((p) => `${p.l} ${p.n}`).join(", ")}>
      <circle cx="50" cy="50" r={R} fill="none" stroke="#e2e8f0" strokeWidth="14" />
      {total > 0 && partes.filter((p) => p.n).map((p) => {
        const largo = (p.n / total) * C;
        const arco = <circle key={p.l} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="14"
          strokeDasharray={`${largo} ${C - largo}`} strokeDashoffset={-desde} transform="rotate(-90 50 50)" />;
        desde += largo;
        return arco;
      })}
      <text x="50" y="52" textAnchor="middle" className="fill-slate-900 text-[22px] font-bold">{total}</text>
      <text x="50" y="65" textAnchor="middle" className="fill-slate-500 text-[9px]">abiertos</text>
    </svg>
  );
}

function Resumen({ d }) {
  const [etapa, setEtapa] = useState(null);
  const partes = [
    { l: "Atrasados", n: d.atrasados, color: "#dc2626" },
    { l: "En riesgo", n: d.enRiesgo, color: "#f59e0b" },
    { l: "Al día", n: Math.max(d.abiertos - d.atrasados - d.enRiesgo, 0), color: "#16a34a" },
  ];
  const sel = d.etapas.find((e) => e.k === etapa);
  return (
    <section className="panel p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          <Torta partes={partes} total={d.abiertos} />
          <ul className="space-y-1 text-sm">
            {partes.map((p) => (
              <li key={p.l} className="flex items-center gap-2 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                <span className="w-6 text-right font-bold tabular-nums">{p.n}</span>
                <span className="text-slate-600">{p.l}</span>
              </li>
            ))}
            <li className="whitespace-nowrap border-t border-slate-100 pt-1 text-xs text-slate-500">
              Por cobrar ${d.porCobrar.toLocaleString("en-US", { maximumFractionDigits: 0 })} sin IVA
            </li>
          </ul>
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto lg:border-l lg:border-slate-100 lg:pl-4">
          <p className="mb-2 text-xs text-slate-500">Avance: cada pedido está en la etapa de su parte más atrás</p>
          <ol className="flex min-w-[640px]">
            {d.etapas.map((e, i) => (
              <li key={e.k} className="relative flex-1">
                {i > 0 && <span className="absolute right-1/2 top-[17px] h-1 w-full bg-slate-200" />}
                <button type="button" onClick={() => setEtapa(etapa === e.k ? null : e.k)}
                  className="relative flex w-full flex-col items-center">
                  <span className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold
                    ${e.atrasados ? "border-red-500 bg-red-50 text-red-700" : e.n ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-400"}
                    ${etapa === e.k ? "ring-4 ring-blue-200" : ""}`}>{e.n}</span>
                  <span className="mt-1 text-xs text-slate-600">{e.l}</span>
                  <span className="h-4 text-[11px] text-red-600">{e.atrasados ? `${e.atrasados} atras.` : ""}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      {sel && (
        <ul className="mt-2 max-h-48 divide-y divide-slate-100 overflow-auto border-t border-slate-100">
          {sel.pedidos.map((g) => (
            <li key={g.id}>
              <Link to={ir(g.id)} className="flex gap-3 py-1 text-sm hover:bg-slate-50">
                <span className={`w-12 ${g.atrasado ? "font-semibold text-red-600" : "text-slate-500"}`}>{dm(g.vence)}</span>
                <span className="truncate text-slate-900">{titulo(g)}</span>
                <span className="ml-auto whitespace-nowrap text-slate-500">{g.filas.length} {g.filas.length === 1 ? "parte" : "partes"}</span>
              </Link>
            </li>
          ))}
          {!sel.n && <li className="py-1 text-sm text-slate-500">Ningún pedido en esta etapa.</li>}
        </ul>
      )}
    </section>
  );
}

function Columna({ persona, tareas, onPasar, onDevolver, ocupado }) {
  const otra = PERSONAS.find((p) => p !== persona);
  const rojas = tareas.filter((t) => t.nivel >= 2).length;
  return (
    <section className="panel flex flex-col">
      <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-2">
        <h2 className="panel-title">{persona}</h2>
        <span className="text-xs text-slate-500">{tareas.length} por hacer</span>
        {rojas > 0 && <span className="rounded-full bg-red-100 px-2 text-xs font-medium text-red-700">{rojas} atrasadas o con problema</span>}
      </header>
      <ul className="max-h-[26rem] divide-y divide-slate-100 overflow-auto">
        {!tareas.length && <li className="px-4 py-3 text-sm text-slate-500">Nada pendiente.</li>}
        {tareas.map((t) => (
          <li key={t.id} className="px-4 py-1.5">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${PUNTO[t.nivel]}`} />
              <Link to={ir(t.g.id, t.motivos[0].partes[0].id)} className="min-w-0 truncate text-sm font-semibold text-slate-900 hover:text-blue-700"
                title={`${titulo(t.g)} · ${t.g.cliente || ""}`}>{titulo(t.g)}</Link>
              <span className="ml-auto text-xs tabular-nums text-slate-500">{dm(t.g.vence)}</span>
              <Link to={ir(t.g.id, t.motivos[0].partes[0].id)} className="chip !px-2 !py-0">Resolver</Link>
              {t.reasignada
                ? <button type="button" disabled={ocupado} onClick={() => onDevolver(t)} className="chip !px-2 !py-0">Devolver</button>
                : t.quien !== "Ambos" && <button type="button" disabled={ocupado} onClick={() => onPasar(t, otra)}
                    className="chip !px-2 !py-0" title={`Pasar a ${otra}`}>→ {otra}</button>}
            </div>
            <p className="truncate pl-4 text-xs text-slate-500"
              title={t.motivos.map((m) => `${m.texto}: ${m.partes.map((p) => p.nombre).join(", ")}`).join("\n")}>
              {t.reasignada && <span className="font-medium text-blue-700">Reasignada · </span>}
              {t.motivos.map((m, j) => (
                <React.Fragment key={m.texto}>
                  {j > 0 && " · "}
                  <span className={m.nivel >= 2 ? "text-red-600" : "text-slate-700"}>{m.texto}: </span>
                  {m.partes.map((p, i) => (
                    <React.Fragment key={p.id}>
                      {i > 0 && ", "}
                      <Link to={ir(t.g.id, p.id)} className="hover:text-blue-700 hover:underline">{p.nombre}</Link>
                    </React.Fragment>
                  ))}
                </React.Fragment>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Operacion({ rows, hoy }) {
  const qc = useQueryClient();
  const d = armar(rows, hoy);
  const { data: filas, error } = useQuery({ queryKey: ["tareas"], queryFn: () => Tarea.list("fecha_vencimiento") });
  const tareas = reasignar(d.tareas, filas || []);
  const refrescar = () => qc.invalidateQueries({ queryKey: ["tareas"] });
  const cerrar = (id) => Tarea.update(id, { estado: "completado", completado_en: new Date().toISOString() });

  const pasar = useMutation({
    mutationFn: ({ t, a }) => Tarea.create({
      titulo: `${titulo(t.g)}: ${t.motivos[0].texto}`,
      descripcion: `${t.motivos.flatMap((m) => m.partes.map((p) => p.nombre)).join(", ")} [reasig:${t.id}]`,
      asignado_a: a, creado_por: PERSONAS.find((p) => p !== a), estado: "pendiente", entregable_tipo: "texto",
      fecha_vencimiento: t.g.vence && t.g.vence > hoy ? t.g.vence : hoy,
    }),
    onSuccess: refrescar,
    onError: (e) => window.alert(`No se pudo reasignar: ${e.message}`),
  });
  const devolver = useMutation({
    mutationFn: (t) => cerrar(t.reasignada.id),
    onSuccess: refrescar,
    onError: (e) => window.alert(`No se pudo devolver: ${e.message}`),
  });

  // Una reasignación cuya tarea ya se resolvió se completa sola.
  const sobrantes = rows.length && filas
    ? filas.filter((f) => f.estado === "pendiente" && marcaDe(f) && !d.tareas.some((t) => t.id === marcaDe(f))).map((f) => f.id)
    : [];
  const clave = sobrantes.join();
  useEffect(() => {
    if (clave) Promise.all(clave.split(",").map(cerrar)).then(refrescar).catch(() => {});
  }, [clave]);

  return (
    <div className="space-y-4">
      <Resumen d={d} />
      {error && <p className="text-sm text-red-600">No se pudieron leer las reasignaciones: {error.message}</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        {PERSONAS.map((p) => (
          <Columna key={p} persona={p} tareas={tareas.filter((t) => t.quien === p || t.quien === "Ambos")}
            ocupado={pasar.isPending || devolver.isPending || !filas}
            onPasar={(t, a) => pasar.mutate({ t, a })} onDevolver={(t) => devolver.mutate(t)} />
        ))}
      </div>
      <details className="px-1 text-xs text-slate-500">
        <summary className="cursor-pointer">¿Cómo se resuelve una tarea?</summary>
        <p className="mt-1">Se cierra sola cuando se corrige el dato (botón «Resolver»): <b>Atrasada / por vencer</b>: la parte sale a cliente o se entrega ·
          <b> Problema</b>: vaciar «Problema» · <b>Sin comprar</b>: estado «comprado» · <b>Sin tracking</b>: poner el tracking ·
          <b> Sin destino</b>: poner destino · <b>Comprobante</b>: mandar la foto al bot · <b>Facturar</b>: N.º de factura · <b>Cobro</b>: fecha en «Cobrado».</p>
      </details>
    </div>
  );
}
