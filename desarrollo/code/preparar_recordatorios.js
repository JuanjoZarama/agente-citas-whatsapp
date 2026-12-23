// Arma un recordatorio por cada cita de mañana que agendó el bot
// (las que tienen la línea "WhatsApp: <número>" en la descripción).
const cfg = $('Configuración').first().json;
const zona = cfg.zona_horaria || 'America/Bogota';
// recordatorio_anticipacion_dias: N > 0 = solo se recuerda si la cita se agendó con más de N días
// de anticipación (fecha de creación del evento vs. fecha de la cita). 0 = se recuerdan todas.
const minDias = Number(cfg.recordatorio_anticipacion_dias) || 0;
const salida = [];
$input.all().forEach((it, i) => {
  const e = it.json;
  if (!e || !e.id || e.status === 'cancelled' || !(e.start && e.start.dateTime)) return;
  const desc = String(e.description || '');
  // Número o identificador de usuario de WhatsApp (BSUID) guardado al agendar.
  const tel = (desc.match(/WhatsApp:\s*\+?([A-Za-z]{2}\.[A-Za-z0-9]+|\d{8,15})/) || [])[1];
  if (!tel) return;
  const nombre = ((desc.match(/Cliente:\s*(.+)/) || [])[1] || 'cliente').trim();
  const ini = DateTime.fromISO(e.start.dateTime, { zone: zona }).setLocale('es');
  if (minDias > 0 && e.created) {
    const creada = DateTime.fromISO(e.created, { zone: zona });
    const dias = ini.startOf('day').diff(creada.startOf('day'), 'days').days;
    if (creada.isValid && dias <= minDias) return;
  }
  salida.push({
    json: {
      telefono: tel,
      nombre,
      fecha_texto: ini.toFormat("cccc d 'de' LLLL"),
      hora_texto: ini.toFormat('h:mm a'),
    },
    pairedItem: { item: i },
  });
});
return salida;
