#!/data/data/com.termux/files/usr/bin/bash
# Inicia o Guarda Tudo e mantém o celular acordado enquanto roda
cd "$(dirname "$0")"
command -v termux-wake-lock >/dev/null && termux-wake-lock
node server.js
