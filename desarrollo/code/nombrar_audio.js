// La nota de voz llega sin nombre de archivo; la transcripción reconoce el formato por el nombre y el tipo.
// Meta y YCloud informan el tipo (normalmente audio/ogg; codecs=opus).
const item = $input.item;
const mime = String($('Leer mensaje').item.json.media_mime || 'audio/ogg').split(';')[0].trim().toLowerCase();
const extension = { 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/amr': 'amr' }[mime] || 'ogg';
if (item.binary && item.binary.data) {
  item.binary.data.fileName = `nota_de_voz.${extension}`;
  item.binary.data.fileExtension = extension;
  item.binary.data.mimeType = mime;
}
return item;
