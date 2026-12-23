// Respuesta para el agente cuando la cita quedó en el calendario.
// Si el negocio definió mensaje_confirmacion, se le entrega ya armado para que lo envíe tal cual.
const cfg = $('Configuración').first().json;
const v = $('Validar cita').first().json;
const id = ($input.first().json || {}).id || '';
const plantilla = String(cfg.mensaje_confirmacion || '').trim();
const datos = { fecha: v.fecha_texto, hora: v.hora_texto, servicio: v.servicio, nombre: v.nombre };
let response = `Cita agendada para el ${v.resumen} (${v.servicio}). ID de la cita: ${id}`;
if (plantilla) {
  const mensaje = plantilla.replace(/\{(fecha|hora|servicio|nombre)\}/g, (_, k) => datos[k] || '');
  response += `\nEnvía al cliente exactamente este mensaje de confirmación, sin cambiarlo:\n\n${mensaje}`;
}
return [{ json: { response }, pairedItem: { item: 0 } }];
