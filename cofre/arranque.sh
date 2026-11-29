#!/bin/sh
# Arranque do cofre. As credenciais vem das Variables do Railway, coladas pelo
# Marco: BW_CLIENTID, BW_CLIENTSECRET (chave de API pessoal do Bitwarden) e
# BW_PASSWORD (palavra-mestra). Opcional: BW_SERVER (ex.: https://vault.bitwarden.eu).
set -e
for v in BW_CLIENTID BW_CLIENTSECRET BW_PASSWORD; do
  eval "x=\${$v}"
  if [ -z "$x" ]; then echo "[cofre] falta a variavel $v nas Variables do Railway."; exit 1; fi
done
if [ -n "$BW_SERVER" ]; then bw config server "$BW_SERVER" >/dev/null; fi
bw login --apikey >/dev/null
BW_SESSION="$(bw unlock --passwordenv BW_PASSWORD --raw)"
export BW_SESSION
unset BW_PASSWORD
bw sync >/dev/null
echo "[cofre] cofre desbloqueado; a servir na rede interna."
exec bw serve --hostname all --port "${PORT:-8087}"
