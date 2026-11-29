// Dashboard — estado de las importaciones y lista de tareas para destrabarlas.
// Sale de v_linea (lo mismo que Líneas); las tareas manuales siguen abajo.
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/api/base44Client";
import Operacion from "@/components/dashboard/Operacion";
import EnCurso from "@/components/dashboard/EnCurso";
import TodoPanel from "@/components/dashboard/TodoPanel";

const hoyQuito = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);

export default function Dashboard() {
  const { data, error, isLoading } = useQuery({
    queryKey: ["v_linea"],
    queryFn: async () => {
      const { data, error } = await supabase.from("v_linea").select("*").eq("archivado", false).limit(5000);
      if (error) throw error;
      return data;
    },
    refetchInterval: 5 * 60 * 1000,
    refetchOnMount: "always",
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["pedidos-notas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("Order").select("id,notas,clave").limit(5000);
      if (error) throw error;
      return data;
    },
    refetchOnMount: "always",
  });

  return (
    <div className="p-6 lg:p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Dashboard</h1>
        <p className="text-slate-600">Estado de las importaciones y qué hay que hacer</p>
      </div>
      {isLoading && <p className="text-slate-500">Cargando…</p>}
      {error && <p className="text-red-600">No se pudieron leer las líneas: {error.message}</p>}
      {data && <Operacion rows={data} hoy={hoyQuito()} />}
      <TodoPanel />
      {data && <EnCurso rows={data} orders={orders} hoy={hoyQuito()} />}
    </div>
  );
}
