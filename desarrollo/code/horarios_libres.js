// Calcula los horarios libres del día pedido y, si no hay, de los días siguientes.
// Al modelo solo le llegan horas libres: nunca nombres ni datos de otros clientes.
const rango = $('Rango de búsqueda').first().json;
const desde = DateTime.fromISO(rango.desde, { zone: zona });
const hasta = DateTime.fromISO(rango.hasta, { zone: zona });
const ocupados = bloqueos($input.all().map((it) => it.json));
const minimo = minimoAgenda;

const dias = [];
for (let d = desde; d < hasta; d = d.plus({ days: 1 })) {
  const libres = cuposDelDia(d).filter((t) => t >= minimo && !ocupados.some((b) => choca(t, b)));
  let motivo = 'agenda llena';
  if (festivos.has(d.toISODate())) motivo = 'festivo';
  else if (!(horario[String(d.weekday)] || []).length) motivo = 'no hay atención ese día';
  dias.push({ d, libres, motivo });
}

const lista = (ts) => ts.map((t) => t.toFormat('HH:mm')).join(', ');
// Agrupa horas seguidas en rangos para que el modelo los diga así ("de 9:00 a 21:00") y no elija horas sueltas.
const rangos = (ts) => {
  const grupos = [];
  for (const t of ts) {
    const g = grupos[grupos.length - 1];
    if (g && t.diff(g[1], 'minutes').minutes === paso) g[1] = t;
    else grupos.push([t, t]);
  }
  return grupos
    .map(([a, b]) => (a.equals(b) ? `a las ${a.toFormat('HH:mm')}` : `de ${a.toFormat('HH:mm')} a ${b.toFormat('HH:mm')}`))
    .join(' y ');
};
const pedido = dias[0];
let texto = rango.aviso || '';
if (pedido.libres.length) {
  texto += `Horarios libres el ${etiqueta(pedido.d)}: ${lista(pedido.libres)}.`;
  texto += ` En rangos (hora de inicio, cada ${paso} min): ${rangos(pedido.libres)}.`;
} else {
  texto += `El ${etiqueta(pedido.d)} no hay horarios libres (${pedido.motivo}).`;
  const otros = dias.slice(1).filter((x) => x.libres.length).slice(0, 3);
  texto += otros.length
    ? ` Próximos días con cupo: ${otros.map((x) => `${etiqueta(x.d)} (${lista(x.libres.slice(0, 6))})`).join('; ')}.`
    : ' Tampoco hay cupos en los días siguientes de esa semana.';
}
texto += servicioPedido
  ? ` Horarios calculados para ${servicioPedido.nombre} (${duracion} minutos).`
  : listaServicios.length
    ? ` Calculado con una duración de ${duracion} minutos; cuando el cliente elija el servicio vuelve a consultar con ese servicio, porque cada uno dura distinto.`
    : ` Cada cita dura ${duracion} minutos.`;
return [{ json: { response: texto }, pairedItem: { item: 0 } }];
