# Farol - o cofre: o cliente do Bitwarden em modo servidor (bw serve), so na
# rede interna do Railway. O Farol cria aqui as contas online e as
# palavras-passe ficam so no Bitwarden. Este servico NAO pode ter dominio
# publico: o bw serve nao pede autenticacao a quem lhe fala.
FROM node:22-slim
RUN npm install -g @bitwarden/cli@2026.11.1 && npm cache clean --force
COPY arranque.sh /arranque.sh
CMD ["sh", "/arranque.sh"]
