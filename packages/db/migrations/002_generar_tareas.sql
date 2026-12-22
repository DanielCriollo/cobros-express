-- Generación automática de la ruta del día.
-- Cada mañana se crea una tarea de cobro por cada cuenta con cuotas vencidas o que vencen ese día,
-- salvo que ya tenga tarea ese día o que la hayan visitado en los últimos 3 días sin cuota nueva.
-- Va asignada al cobrador de cartera; si está de ausencia, queda sin asignar para que la oficina la reparta.
-- Es idempotente: correrla varias veces el mismo día no duplica tareas.
-- SECURITY DEFINER porque recorre todas las empresas (la API no puede saltar RLS por sí sola).
CREATE FUNCTION generar_tareas_del_dia(p_fecha date DEFAULT (now() AT TIME ZONE 'America/Bogota')::date)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  -- Cuotas que ya vencieron pasan a "vencida" y sus cuentas a "en_mora"
  UPDATE cuota SET estado = 'vencida' WHERE estado = 'pendiente' AND fecha_vencimiento < p_fecha;
  UPDATE cuenta_por_cobrar c SET estado = 'en_mora'
  WHERE c.estado = 'activa' AND EXISTS (
    SELECT 1 FROM cuota q WHERE q.cuenta_id = c.id AND q.estado <> 'pagada' AND q.fecha_vencimiento < p_fecha);

  INSERT INTO tarea_cobro (empresa_id, fecha, tipo, cliente_id, cuenta_id, cobrador_id, orden, prioridad, valor_esperado)
  SELECT x.empresa_id, p_fecha, 'cuota', x.cliente_id, x.cuenta_id, x.cobrador_id,
         row_number() OVER (PARTITION BY x.empresa_id, x.cobrador_id ORDER BY x.prioridad DESC, x.barrio, x.cuenta_id),
         x.prioridad, x.esperado
  FROM (
    SELECT c.empresa_id, c.cliente_id, c.id AS cuenta_id, cl.barrio,
           CASE WHEN EXISTS (SELECT 1 FROM ausencia a WHERE a.cobrador_id = c.cobrador_id AND p_fecha BETWEEN a.desde AND a.hasta)
                THEN NULL ELSE c.cobrador_id END AS cobrador_id,
           CASE WHEN min(q.fecha_vencimiento) < p_fecha THEN 1 ELSE 0 END AS prioridad,
           sum(q.valor - q.valor_pagado) AS esperado,
           bool_or(q.fecha_vencimiento = p_fecha) AS vence_hoy
    FROM cuenta_por_cobrar c
    JOIN empresa e ON e.id = c.empresa_id AND e.activa
    JOIN cliente cl ON cl.id = c.cliente_id
    JOIN cuota q ON q.cuenta_id = c.id AND q.estado <> 'pagada' AND q.fecha_vencimiento <= p_fecha
    WHERE c.estado IN ('activa', 'en_mora')
      -- Solo en días de jornada de la empresa (1 = lunes ... 7 = domingo)
      AND extract(isodow FROM p_fecha)::int IN (
        SELECT d::int FROM jsonb_array_elements_text(coalesce(e.config -> 'jornada' -> 'dias', '[1,2,3,4,5,6]'::jsonb)) d)
      AND NOT EXISTS (SELECT 1 FROM tarea_cobro t WHERE t.cuenta_id = c.id AND t.fecha = p_fecha)
    GROUP BY c.id, cl.barrio
  ) x
  WHERE x.esperado > 0
    AND (x.vence_hoy OR NOT EXISTS (
      SELECT 1 FROM visita v JOIN tarea_cobro t ON t.id = v.tarea_id
      WHERE t.cuenta_id = x.cuenta_id AND v.registrada_en >= (p_fecha - 3)::timestamp AT TIME ZONE 'America/Bogota'));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
