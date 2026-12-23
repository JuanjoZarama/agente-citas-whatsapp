#!/usr/bin/env bash
# Cambia el cliente OAuth de Google (Client ID y secret) en configuracion.json y lo carga en n8n.
# No reemplaza el workflow. Luego hay que entrar en n8n: Credentials > Google Calendar (citas) > Sign in with Google.
# Uso (en el servidor):  sudo bash cambiar-google.sh
set -euo pipefail
cd "$(dirname "$0")"
error() { printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || error "Ejecuta el script con sudo."
[ -f configuracion.json ] || error "Falta configuracion.json"

read -r -p "Client ID de Google (termina en .apps.googleusercontent.com): " CID
read -r -s -p "Client secret de Google (no se ve al escribirlo): " CS; echo
CID="$(printf '%s' "$CID" | tr -d '[:space:]')"
CS="$(printf '%s' "$CS" | tr -d '[:space:]')"
[ -n "$CID" ] && [ -n "$CS" ] || error "Faltan el Client ID o el secret"
case "$CID" in *.apps.googleusercontent.com) ;; *) error "El Client ID debe terminar en .apps.googleusercontent.com" ;; esac

bash respaldo.sh
cp configuracion.json "configuracion.antes-google-$(date +%Y%m%d-%H%M%S).json"
CID="$CID" CS="$CS" python3 - <<'PY'
import json, os
c = json.load(open('configuracion.json', encoding='utf-8'))
c.setdefault('google', {})
c['google']['client_id'] = os.environ['CID']
c['google']['client_secret'] = os.environ['CS']
with open('configuracion.json', 'w', encoding='utf-8') as f:
    json.dump(c, f, ensure_ascii=False, indent=2)
    f.write('\n')
print('Cliente de Google actualizado en configuracion.json')
PY
unset CS
chmod 600 configuracion.json configuracion.antes-google-*.json

# Se borra la credencial vieja para que no se conserve la sesión del cliente anterior.
docker compose exec -T -u node n8n n8n export:credentials --id=citasGoogleCal01 --output=/tmp/x.json >/dev/null 2>&1 \
  && set -a && . ./.env && set +a \
  && docker compose exec -T postgres psql -q -U "$POSTGRES_USER" -d n8n \
       -c "DELETE FROM credentials_entity WHERE id='citasGoogleCal01';" >/dev/null || true
docker compose exec -T -u root n8n rm -f /tmp/x.json
bash importar.sh
