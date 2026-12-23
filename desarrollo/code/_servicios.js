// ---- Servicios y su duración (Configuración.servicios) ----
// Puede ser una lista JSON [{ "nombre": "...", "duracion_min": 40 }, ...] o un texto libre (formato antiguo).
const cfgServicios = $('Configuración').first().json;
const normalizarServicio = (s) => String(s || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const listaServicios = (() => {
  let s = cfgServicios.servicios;
  if (typeof s === 'string') {
    try { s = JSON.parse(s); } catch (e) { s = null; }
  }
  return Array.isArray(s)
    ? s.filter((x) => x && x.nombre).map((x) => ({ nombre: String(x.nombre).trim(), duracion: Number(x.duracion_min) || 0 }))
    : [];
})();
// Devuelve { servicio, candidatos }: servicio es null si no hay lista, si viene vacío o si es ambiguo.
function resolverServicio(texto) {
  const t = normalizarServicio(texto);
  if (!t || !listaServicios.length) return { servicio: null, candidatos: [] };
  const exacto = listaServicios.find((x) => normalizarServicio(x.nombre) === t);
  if (exacto) return { servicio: exacto, candidatos: [exacto] };
  const palabras = t.split(' ').filter((p) => p.length > 2);
  const candidatos = listaServicios.filter((x) => {
    const n = normalizarServicio(x.nombre);
    return n.includes(t) || t.includes(n) || (palabras.length && palabras.every((p) => n.includes(p)));
  });
  return { servicio: candidatos.length === 1 ? candidatos[0] : null, candidatos };
}
const nombresServicios = () => listaServicios.map((x) => `${x.nombre} (${x.duracion} min)`).join('; ');
// ---- Fin de servicios ----
