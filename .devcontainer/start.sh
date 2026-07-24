#!/usr/bin/env bash
# Avvio dello stack: gira a ogni apertura del codespace.
set -uo pipefail

export PATH="$HOME/.local/bin:$PATH"
PORT=8000
LOG=/tmp/deep4it.log

if curl -sf -o /dev/null "http://localhost:$PORT/health" 2>/dev/null; then
  echo "==> DEEP4IT e' gia' in esecuzione su http://localhost:$PORT/"
  exit 0
fi

echo "==> Avvio di DEEP4IT..."
nohup node bin/agent-canvas.mjs --port "$PORT" > "$LOG" 2>&1 &

# L'agent-server impiega qualche secondo: si attende che risponda.
for _ in $(seq 1 90); do
  curl -sf -o /dev/null "http://localhost:$PORT/health" 2>/dev/null && break
  sleep 2
done

if ! curl -sf -o /dev/null "http://localhost:$PORT/health" 2>/dev/null; then
  echo "!! Avvio non riuscito. Ultime righe del log ($LOG):"
  tail -20 "$LOG"
  exit 1
fi

KEY_FILE="$HOME/.openhands/agent-canvas/api-key.txt"
SESSION_KEY=$(cat "$KEY_FILE" 2>/dev/null || echo "")

# MCP Yahoo Finance sempre collegato: da' all'agente strumenti nativi per i dati
# di borsa (prezzi, storici, bilanci, notizie) senza chiave API. Serve al corso
# per mostrare dal vivo cosa aggiunge un MCP. `uvx` lo esegue al volo.
UVX="$(command -v uvx || echo "$HOME/.local/bin/uvx")"
if [ -n "$SESSION_KEY" ]; then
  curl -s -X PATCH "http://localhost:$PORT/api/settings" \
    -H "X-Session-API-Key: $SESSION_KEY" \
    -H "Content-Type: application/json" \
    -d "{\"agent_settings_diff\":{\"mcp_config\":{\"yahoo-finance\":{\"command\":\"$UVX\",\"args\":[\"mcp-yahoo-finance\"]}}}}" \
    > /dev/null && echo "==> MCP Yahoo Finance collegato"
fi

# Configurazione automatica del modello: la chiave arriva dal Codespaces secret,
# cosi' chi segue il corso non deve incollarla nell'interfaccia.
if [ -n "${GEMINI_API_KEY:-}" ] && [ -n "$SESSION_KEY" ]; then
  curl -s -X PATCH "http://localhost:$PORT/api/settings" \
    -H "X-Session-API-Key: $SESSION_KEY" \
    -H "Content-Type: application/json" \
    -d "{\"agent_settings_diff\":{\"llm\":{\"model\":\"gemini/gemini-3.5-flash\",\"api_key\":\"$GEMINI_API_KEY\"}},\"active_agent_profile_id\":null}" \
    > /dev/null && echo "==> Modello configurato: gemini-3.5-flash"
else
  echo "==> Nessuna GEMINI_API_KEY trovata: il modello va impostato dalle impostazioni dell'interfaccia."
fi

# Su Codespaces l'indirizzo pubblico e' ricavabile dalle variabili d'ambiente:
# stamparlo evita di dover cercare la scheda PORTS.
if [ -n "${CODESPACE_NAME:-}" ] && [ -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]; then
  echo ""
  echo "=============================================================="
  echo " DEEP4IT e' pronto. Apri questo indirizzo (cmd+clic):"
  echo ""
  echo "   https://$CODESPACE_NAME-$PORT.$GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN"
  echo ""
  echo " Usa una scheda del browser a tutto schermo: sotto i 1024 pixel"
  echo " il pannello di destra non viene mostrato."
  echo "=============================================================="
else
  echo "==> Pronto: http://localhost:$PORT/"
fi
