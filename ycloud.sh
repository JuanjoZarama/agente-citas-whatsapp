#!/usr/bin/env bash
# Atajos de la API de YCloud para el agente de citas. Lee la clave y el número de configuracion.json.
# Uso: bash ycloud.sh <comando>
#   verificar                 Comprueba la API key y lista los números conectados a tu cuenta de YCloud
#   webhook [url]             Crea el webhook que envía mensajes y ecos a n8n y guarda su secreto en configuracion.json
#                             (sin url usa el DOMINIO o NGROK_DOMAIN de .env)
#   webhooks                  Lista los webhooks creados en YCloud
#   plantilla                 Crea la plantilla recordatorio_cita (Meta la revisa)
#   plantillas                Muestra el estado de las plantillas
#   prueba <numero>           Envía un mensaje de prueba desde el número del negocio
set -euo pipefail
cd "$(dirname "$0")"

API="https://api.ycloud.com/v2"
error() { printf '\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
[ -f configuracion.json ] || error "Falta configuracion.json."

leer() {
  python3 -c 'import json,sys; c=json.load(open("configuracion.json")); v=c
for k in sys.argv[1].split("."): v=(v or {}).get(k)
print((v or "") if not isinstance(v,(dict,list)) else "")' "$1"
}
CLAVE="$(leer ycloud.api_key)"
NUMERO="+$(leer ycloud.numero | tr -cd '0-9')"
NEGOCIO="$(leer negocio.negocio)"
[ -n "$CLAVE" ] || error "Falta ycloud.api_key en configuracion.json (YCloud > Developers > API Keys)."

llamar() {  # llamar MÉTODO RUTA [JSON]
  local metodo="$1" ruta="$2" cuerpo="${3:-}"
  if [ -n "$cuerpo" ]; then
    curl -sS --max-time 30 -X "$metodo" "$API$ruta" -H "X-API-Key: $CLAVE" -H "Content-Type: application/json" --data "$cuerpo"
  else
    curl -sS --max-time 30 -X "$metodo" "$API$ruta" -H "X-API-Key: $CLAVE"
  fi
}
bonito() { python3 -c 'import json,sys
d=sys.stdin.read()
try: print(json.dumps(json.loads(d), ensure_ascii=False, indent=2))
except ValueError: print(d)'; }

waba_del_numero() {
  llamar GET "/whatsapp/phoneNumbers?limit=100" | NUM="$NUMERO" python3 -c '
import json, os, sys
d = json.load(sys.stdin)
for n in d.get("items", []):
    if "+" + "".join(c for c in str(n.get("phoneNumber", "")) if c.isdigit()) == os.environ["NUM"]:
        print(n.get("wabaId", "")); break'
}

cmd_verificar() {
  llamar GET "/whatsapp/phoneNumbers?limit=100" | NUM="$NUMERO" python3 -c '
import json, os, sys
d = json.load(sys.stdin)
if "error" in d or "items" not in d:
    print("La API key no funciona:", json.dumps(d, ensure_ascii=False)); sys.exit(1)
print("API key válida. Números conectados a YCloud:")
for n in d["items"]:
    tel = "+" + "".join(c for c in str(n.get("phoneNumber", "")) if c.isdigit())
    marca = "   <- configuracion.json" if tel == os.environ["NUM"] else ""
    print("  {} · {} · waba {} · calidad {} · {}{}".format(tel, n.get("verifiedName", ""), n.get("wabaId", ""), n.get("qualityRating", "?"), n.get("status", ""), marca))
if not d["items"]:
    print("  (ninguno: conecta el número en YCloud > WhatsApp > Connect)")'
}

cmd_webhook() {
  local url="${1:-}"
  if [ -z "$url" ]; then
    local dominio=""
    # .env suele ser solo de root: se lee con sudo si hace falta. En modo local el dominio es el de ngrok.
    if [ -f .env ]; then
      dominio="$( { cat .env 2>/dev/null || sudo cat .env; } | grep -E '^(DOMINIO|NGROK_DOMAIN)=' | head -n1 | cut -d= -f2 || true)"
    fi
    [ -n "$dominio" ] || error "Indica la dirección: bash ycloud.sh webhook https://tu-dominio/webhook/ycloud-citas"
    url="https://${dominio}/webhook/ycloud-citas"
  fi
  echo "Creando webhook hacia: $url"
  local resp="" eventos
  # YCloud ha usado dos nombres para el eco de la app WhatsApp Business; se prueba uno y luego el otro.
  for eventos in '"whatsapp.inbound_message.received","whatsapp.smb.message.echoes"' \
                 '"whatsapp.inbound_message.received","whatsapp.echo_message.created"' \
                 '"whatsapp.inbound_message.received"'; do
    resp="$(llamar POST "/webhookEndpoints" "{\"url\": \"$url\", \"enabledEvents\": [$eventos], \"description\": \"Agente de citas\"}")"
    if printf '%s' "$resp" | grep -q '"secret"'; then break; fi
  done
  printf '%s' "$resp" | python3 -c '
import json, sys
d = json.load(sys.stdin)
if "secret" not in d:
    print("YCloud no creó el webhook:", json.dumps(d, ensure_ascii=False)); sys.exit(1)
c = json.load(open("configuracion.json"))
c.setdefault("ycloud", {})["webhook_secret"] = d["secret"]
json.dump(c, open("configuracion.json", "w"), ensure_ascii=False, indent=2)
print("Webhook creado con los eventos:", ", ".join(d.get("enabledEvents", [])))
print("Secreto guardado en configuracion.json (ycloud.webhook_secret).")
if not any("echo" in e for e in d.get("enabledEvents", [])):
    print("AVISO: no se activó el evento de ecos; agrégalo en YCloud > Developers > Webhooks para la pausa automática.")'
  chmod 600 configuracion.json
  echo "Ahora ejecuta: sudo bash importar.sh --actualizar-workflow  y pulsa Publish en n8n."
}

cmd_webhooks() { llamar GET "/webhookEndpoints?limit=50" | bonito; }

cmd_plantilla() {
  local waba
  waba="$(waba_del_numero)"
  [ -n "$waba" ] || error "No encontré $NUMERO en tu cuenta de YCloud. Revisa con: bash ycloud.sh verificar"
  llamar POST "/whatsapp/templates" "$(WABA="$waba" NEG="${NEGOCIO:-Mi Negocio}" python3 -c '
import json, os
print(json.dumps({
    "wabaId": os.environ["WABA"],
    "name": "recordatorio_cita",
    "language": "es",
    "category": "UTILITY",
    "components": [{
        "type": "BODY",
        "text": "Hola {{1}}, te recordamos tu cita el {{2}} a las {{3}} en {{4}}. "
                "Si necesitas cambiarla o cancelarla, responde a este mensaje.",
        "example": {"body_text": [["Ana", "sábado 24 de octubre", "3:00 p. m.", os.environ["NEG"]]]},
    }],
}, ensure_ascii=False))')" | bonito
  echo "Meta revisa la plantilla; consulta el estado con: bash ycloud.sh plantillas"
}

cmd_plantillas() {
  local waba
  waba="$(waba_del_numero)"
  llamar GET "/whatsapp/templates?limit=50${waba:+&filter.wabaId=$waba}" | python3 -c '
import json, sys
d = json.load(sys.stdin)
for t in d.get("items", []):
    print("  {} ({}) · {} · {}".format(t.get("name"), t.get("language"), t.get("category"), t.get("status")))
if "items" not in d:
    print(json.dumps(d, ensure_ascii=False))'
}

cmd_prueba() {
  local destino
  destino="$(printf '%s' "${1:-}" | tr -cd '0-9')"
  [ -n "$destino" ] || error "Indica el número con indicativo: bash ycloud.sh prueba 573001234567"
  llamar POST "/whatsapp/messages/sendDirectly" \
    "{\"from\": \"$NUMERO\", \"to\": \"+$destino\", \"type\": \"text\", \"text\": {\"body\": \"Prueba de YCloud desde el agente de citas.\"}}" | bonito
  echo "Si el cliente no te ha escrito en las últimas 24 horas, WhatsApp solo permite plantillas: escríbele primero al número del negocio."
}

comando="${1:-}"
shift || true
case "$comando" in
  verificar) cmd_verificar ;;
  webhook) cmd_webhook "${1:-}" ;;
  webhooks) cmd_webhooks ;;
  plantilla) cmd_plantilla ;;
  plantillas) cmd_plantillas ;;
  prueba) cmd_prueba "${1:-}" ;;
  *) sed -n '2,11p' "$0" ;;
esac
