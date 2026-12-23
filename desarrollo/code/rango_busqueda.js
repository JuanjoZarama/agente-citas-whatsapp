// Valida la fecha pedida y define qué semana se lee del calendario.
const cfg = $('Configuración').first().json;
const req = $('Reglas de agenda').first().json;
const zona = cfg.zona_horaria || 'America/Bogota';
const ahora = DateTime.now().setZone(zona);
const diasMax = Number(cfg.dias_max) || 30;
const anticipacionDias = Number(cfg.anticipacion_dias) || 0;
const ultimoDia = ahora.startOf('day').plus({ days: diasMax });
const salida = (json) => [{ json, pairedItem: { item: 0 } }];

let dia = DateTime.fromISO(req.fecha, { zone: zona });
if (!/^\d{4}-\d{2}-\d{2}$/.test(req.fecha) || !dia.isValid) {
  return salida({ consultar: false, response: 'Fecha inválida. Envía la fecha en formato AAAA-MM-DD.' });
}
// Si la lista de servicios existe y el servicio no se reconoce, se pide aclarar antes de leer el calendario.
if (req.servicio && listaServicios.length) {
  const r = resolverServicio(req.servicio);
  if (!r.servicio) {
    const opciones = r.candidatos.length > 1 ? r.candidatos.map((x) => x.nombre).join('; ') : nombresServicios();
    return salida({
      consultar: false,
      response: `No identifiqué el servicio "${req.servicio}". Pregúntale al cliente cuál de estos quiere y usa el nombre exacto: ${opciones}.`,
    });
  }
}
dia = dia.startOf('day');
let aviso = '';
const primerDia = ahora.startOf('day').plus({ days: anticipacionDias });
if (dia < ahora.startOf('day')) {
  dia = primerDia;
  aviso = anticipacionDias > 0
    ? 'La fecha pedida ya pasó; se muestran horarios desde el primer día con agenda. '
    : 'La fecha pedida ya pasó; se muestran horarios desde hoy. ';
} else if (dia < primerDia) {
  dia = primerDia;
  aviso = `No se agenda para el mismo día: se necesita mínimo ${anticipacionDias === 1 ? 'un día' : `${anticipacionDias} días`} de anticipación. Se muestran horarios desde ${primerDia.setLocale('es').toFormat('cccc d')}. `;
}
if (dia > ultimoDia) {
  return salida({
    consultar: false,
    response: `Solo se agenda hasta ${diasMax} días adelante (último día: ${ultimoDia.toISODate()}).`,
  });
}
const hasta = DateTime.min(dia.plus({ days: 7 }), ultimoDia.plus({ days: 1 }));
return salida({ consultar: true, aviso, desde: dia.toISO(), hasta: hasta.toISO() });
