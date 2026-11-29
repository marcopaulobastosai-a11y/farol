# cofre

Serviço à parte, no mesmo projeto do Railway, que corre o `bw serve` do Bitwarden.
O Farol fala com ele pela rede interna (`BW_SERVE_URL`, ex.:
`http://cofre.railway.internal:8087`) para criar, alterar e apagar as contas online
das pessoas da casa. As palavras-passe ficam só no Bitwarden; o Farol guarda o
identificador da entrada.

- **Sem domínio público.** O `bw serve` não tem autenticação própria.
- Variáveis (coladas pelo Marco, nunca no código): `BW_CLIENTID`, `BW_CLIENTSECRET`,
  `BW_PASSWORD`; opcional `BW_SERVER`.
- Root directory no Railway: `cofre`.
