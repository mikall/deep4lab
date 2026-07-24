#!/usr/bin/env bash
# Preparazione dell'ambiente: gira una sola volta, alla creazione del codespace.
set -euo pipefail

echo "==> Installazione di Chromium (serve allo strumento browser dell'agente)"
sudo apt-get update -qq
sudo apt-get install -y -qq --no-install-recommends chromium fonts-liberation

echo "==> Installazione di uv (serve ad avviare l'agent-server Python)"
if ! command -v uv >/dev/null 2>&1; then
  curl -LsSf https://astral.sh/uv/install.sh | sh
fi
export PATH="$HOME/.local/bin:$PATH"
grep -q 'HOME/.local/bin' "$HOME/.bashrc" 2>/dev/null ||
  echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$HOME/.bashrc"

echo "==> Dipendenze del frontend"
npm ci --no-audit --no-fund

echo "==> Build dell'interfaccia DEEP4IT"
npm run build:app

echo "==> Pre-scaricamento dell'agent-server (evita l'attesa al primo avvio)"
uvx --from openhands-agent-server==1.37.0 \
    --with openhands-sdk==1.37.0 \
    --with openhands-tools==1.37.0 \
    python -c "import openhands.agent_server" || true

echo "==> Pre-scaricamento dell'MCP Yahoo Finance (dati di borsa per l'agente)"
uvx mcp-yahoo-finance --help > /dev/null 2>&1 || true

echo "==> Ambiente pronto"
