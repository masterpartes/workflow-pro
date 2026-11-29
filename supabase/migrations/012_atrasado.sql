-- 012_atrasado.sql  ·  29-nov-2026
-- "enviado_cliente" ya salio hacia el cliente: no cuenta como atrasado.
-- Solo cambia la columna atrasado de v_linea (v_alertas la hereda).
-- security_invoker se repite a proposito: sin eso, reemplazar la vista quita
-- la proteccion que puso 011_seguridad.sql.
-- Correr en: Supabase -> SQL Editor -> New query -> Run

create or replace view v_linea with (security_invoker = true) as
SELECT
  i.*,
  o.numero_pedido, o.cliente, o.clave, o.siniestro, o.placa, o.vin, o.vehiculo,
  o.taller, o.fecha_pedido, coalesce(o.archivado, false) AS archivado,
  coalesce(i.fecha_entrega_orden,
           add_business_days(coalesce(o.fecha_pedido, i.created_date::date), 20)) AS vence,
  coalesce(i.costo_real_usd, i.est_landed_usd, i.precio_compra) AS costo_usd,
  (i.costo_real_usd IS NULL) AS costo_estimado,
  i.precio_venta * coalesce(i.cantidad, 1) AS venta_total,
  i.precio_venta * coalesce(i.cantidad, 1)
    - coalesce(i.costo_real_usd, i.est_landed_usd, i.precio_compra) * coalesce(i.cantidad, 1) AS margen_usd,
  (i.estado NOT IN ('enviado_cliente','entregado','cancelado')
   AND coalesce(i.fecha_entrega_orden,
        add_business_days(coalesce(o.fecha_pedido, i.created_date::date), 20)) < current_date) AS atrasado,
  c.plazo_pago_dias
FROM "OrderItem" i
LEFT JOIN "Order"  o ON o.id::text = i.pedido_id::text
LEFT JOIN LATERAL (
  SELECT plazo_pago_dias FROM "Client" c
  WHERE upper(o.cliente) LIKE '%' || upper(c.nombre) || '%'
  ORDER BY length(c.nombre) DESC LIMIT 1) c ON true;

notify pgrst, 'reload schema';

-- Verificacion: debe devolver 0
select count(*) as enviados_marcados_atrasados from v_linea where estado = 'enviado_cliente' and atrasado;
