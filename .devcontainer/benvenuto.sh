#!/usr/bin/env bash
# Messaggio di benvenuto: gira all'apertura dell'editor, in un terminale visibile.
#
# L'avvio vero e proprio sta in start.sh (postStartCommand), il cui output finisce
# nel log di creazione e non sotto gli occhi dell'utente. Qui si limita a dire se
# il servizio risponde e a stampare l'indirizzo da aprire.
set -uo pipefail

PORT=8000
URL="http://localhost:$PORT/"
if [ -n "${CODESPACE_NAME:-}" ] && [ -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]; then
  URL="https://$CODESPACE_NAME-$PORT.$GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN"
fi

# L'avvio puo' essere ancora in corso quando l'editor si collega.
for _ in $(seq 1 60); do
  curl -sf -o /dev/null "http://localhost:$PORT/health" 2>/dev/null && break
  sleep 2
done

echo ""
if curl -sf -o /dev/null "http://localhost:$PORT/health" 2>/dev/null; then
  echo "=============================================================="
  echo "  DEEP4IT e' pronto."
  echo ""
  echo "  Apri questo indirizzo (cmd+clic oppure copialo nel browser):"
  echo ""
  echo "     $URL"
  echo ""
  echo "  Tieni la finestra a tutto schermo: sotto i 1024 pixel"
  echo "  il pannello di destra non viene mostrato."
  echo "=============================================================="
else
  echo "!! DEEP4IT non risponde. Riavvialo con:"
  echo "     bash .devcontainer/start.sh"
  echo "   Registro completo: /tmp/deep4it.log"
fi
echo ""
