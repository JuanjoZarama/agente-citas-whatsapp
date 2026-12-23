// Extrae del webhook de WhatsApp solo lo que el flujo necesita.
// Los avisos de estado (enviado, entregado, leído) no traen "messages" y se descartan aquí.
const salida = [];
$input.all().forEach((item, i) => {
  const v = item.json;
  const msg = (v.messages || [])[0];
  if (!msg) return;
  const contacto = (v.contacts || [])[0] || {};
  let tipo = msg.type;
  let texto = '';
  let media_id = null;
  let media_mime = null;
  if (tipo === 'text') {
    texto = (msg.text && msg.text.body) || '';
  } else if (tipo === 'button') {
    // Respuesta a un botón de una plantilla
    texto = (msg.button && msg.button.text) || '';
    tipo = 'text';
  } else if (tipo === 'interactive') {
    const it = msg.interactive || {};
    texto = (it.button_reply && it.button_reply.title) || (it.list_reply && it.list_reply.title) || '';
    tipo = 'text';
  } else if (tipo === 'audio') {
    media_id = (msg.audio && msg.audio.id) || null;
    media_mime = (msg.audio && msg.audio.mime_type) || null;
  }
  salida.push({
    json: {
      // Quien escribe: su número o, si usa nombre de usuario de WhatsApp y Meta no envía el número,
      // su identificador de usuario (BSUID, ej. "CO.1234..."). Se usa como clave del cliente en todo el flujo.
      telefono: String(msg.from || '').replace(/\D/g, '')
        || String(msg.from_user_id || contacto.user_id || '').trim(),
      nombre: (contacto.profile && contacto.profile.name) || '',
      message_id: msg.id,
      tipo,
      texto: String(texto).trim(),
      media_id,
      media_mime,
      phone_number_id: (v.metadata && v.metadata.phone_number_id) || '',
    },
    pairedItem: { item: i },
  });
});
return salida;
