// Lee los eventos que envía YCloud al webhook.
// 1. Verifica la firma (encabezado YCloud-Signature: t=<unix>,s=<hex>) con HMAC-SHA256 de "t.cuerpo".
// 2. Mensaje entrante -> { evento: 'mensaje', ... } con los mismos campos que usa el resto del flujo.
// 3. Eco (mensaje que el negocio envió desde su app WhatsApp Business, coexistencia) -> { evento: 'eco', telefono }.
// Cualquier otro evento (estados de entrega, plantillas...) se descarta.
const cfg = $('Configuración').first().json;
const secreto = String(cfg.ycloud_webhook_secret || '').trim();
const item = $input.first();
const encabezados = item.json.headers || {};

if (secreto) {
  const crypto = require('crypto');
  const firma = String(encabezados['ycloud-signature'] || '');
  const partes = {};
  firma.split(',').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) (partes[p.slice(0, i).trim()] = partes[p.slice(0, i).trim()] || []).push(p.slice(i + 1).trim());
  });
  const t = (partes.t || [])[0] || '';
  const ahora = Math.floor(Date.now() / 1000);
  if (!/^\d+$/.test(t) || Math.abs(ahora - Number(t)) > 300) return [];
  let crudo;
  try {
    crudo = await this.helpers.getBinaryDataBuffer(0, 'data');
  } catch (e) {
    return [];
  }
  const esperado = crypto.createHmac('sha256', secreto).update(`${t}.`).update(crudo).digest('hex');
  const valida = (partes.s || []).some((s) => /^[0-9a-f]{64}$/i.test(s)
    && crypto.timingSafeEqual(Buffer.from(s.toLowerCase(), 'hex'), Buffer.from(esperado, 'hex')));
  if (!valida) return [];
}

const evento = item.json.body || {};
const tipoEvento = String(evento.type || '');
// Número (solo dígitos) o, si el cliente usa nombre de usuario y no llega el número, su BSUID.
const cliente = (numero, usuario) => String(numero || '').replace(/\D/g, '') || String(usuario || '').trim();

if (tipoEvento === 'whatsapp.inbound_message.received') {
  const m = evento.whatsappInboundMessage || {};
  let tipo = m.type;
  let texto = '';
  let media_url = null;
  let media_mime = null;
  if (tipo === 'text') {
    texto = (m.text && m.text.body) || '';
  } else if (tipo === 'button') {
    texto = (m.button && m.button.text) || '';
    tipo = 'text';
  } else if (tipo === 'interactive') {
    const it = m.interactive || {};
    texto = (it.button_reply && it.button_reply.title) || (it.list_reply && it.list_reply.title) || '';
    tipo = 'text';
  } else if (tipo === 'audio') {
    media_url = (m.audio && m.audio.link) || null;
    media_mime = (m.audio && m.audio.mime_type) || null;
  }
  return [{
    json: {
      evento: 'mensaje',
      telefono: cliente(m.from, m.fromUserId || m.fromParentUserId),
      nombre: (m.customerProfile && m.customerProfile.name) || '',
      message_id: m.wamid || m.id,
      ycloud_id: m.id || '',
      tipo,
      texto: String(texto).trim(),
      media_url,
      media_mime,
      numero_negocio: String(m.to || ''),
    },
    pairedItem: { item: 0 },
  }];
}

// Ecos de coexistencia: YCloud los documenta con estos nombres de evento.
if (/echo/i.test(tipoEvento)) {
  const m = evento.whatsappMessage || evento.whatsappEchoMessage || evento.whatsappSmbMessageEcho || {};
  const telefono = cliente(m.to, m.recipientUserId || m.toUserId || m.toParentUserId);
  if (!telefono) return [];
  return [{ json: { evento: 'eco', telefono }, pairedItem: { item: 0 } }];
}

return [];
