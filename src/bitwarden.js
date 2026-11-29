'use strict';
/**
 * Farol - ponte para o cofre do Bitwarden.
 *
 * O Marco quer (29 nov 2026) que cada conta online criada no Farol seja criada
 * no Bitwarden dele e que a palavra-passe viva so la. O Bitwarden so deixa
 * mexer em entradas do cofre pelo proprio cliente (bw serve, a «Vault
 * Management API»), que corre noutro servico do Railway (pasta cofre/), so na
 * rede interna. Aqui fica o cliente desse servico.
 *
 * Regras:
 * - a palavra-passe atravessa o Farol so para ser entregue ao cofre: nunca vai
 *   para a base de dados, nem para os registos, nem volta numa resposta (a
 *   unica excecao e a palavra-passe gerada, que volta ao browser de quem a pediu);
 * - o Farol guarda apenas o identificador da entrada (bw_item_id).
 */
const BASE = () => String(process.env.BW_SERVE_URL || '').replace(/\/+$/, '');
const PASTA = 'Farol';

function ativo() { return Boolean(BASE()); }

function erro(status, msg) { const e = new Error(msg); e.status = status; return e; }

async function pedir(metodo, caminho, corpo) {
  if (!ativo()) throw erro(503, 'O cofre do Bitwarden não está ligado ao Farol.');
  let r;
  try {
    r = await fetch(BASE() + caminho, {
      method: metodo,
      headers: corpo ? { 'Content-Type': 'application/json' } : {},
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(20000)
    });
  } catch (e) {
    throw erro(502, 'O cofre do Bitwarden não respondeu. Está a correr?');
  }
  let j = null;
  try { j = await r.json(); } catch (e) { /* resposta vazia */ }
  if (!r.ok || !j || j.success === false) {
    const m = (j && j.message) || ('HTTP ' + r.status);
    if (/locked/i.test(m)) throw erro(502, 'O cofre do Bitwarden está trancado. Reinicia o serviço cofre no Railway.');
    if (/not found/i.test(m)) throw erro(404, 'A entrada já não existe no Bitwarden.');
    throw erro(502, 'O Bitwarden recusou: ' + m);
  }
  return j.data;
}

async function sincronizar() { await pedir('POST', '/sync'); }

/* O estado, para o ecra saber se mostra o campo da palavra-passe. */
async function estado() {
  if (!ativo()) return { ligado: false };
  try {
    const d = await pedir('GET', '/status');
    const t = (d && d.template) || {};
    return {
      ligado: true,
      desbloqueado: t.status === 'unlocked',
      conta: t.userEmail || null,
      cofre: /bitwarden\.eu/i.test(t.serverUrl || '') ? 'https://vault.bitwarden.eu' : (t.serverUrl && !/bitwarden\.com/i.test(t.serverUrl) ? t.serverUrl : 'https://vault.bitwarden.com')
    };
  } catch (e) {
    return { ligado: true, desbloqueado: false, problema: e.message };
  }
}

async function gerar() {
  const d = await pedir('GET', '/generate?length=20&uppercase&lowercase&number&special');
  return d && (d.data || d);
}

let pastaId = null;
async function pasta() {
  if (pastaId) return pastaId;
  const lista = await pedir('GET', '/list/object/folders?search=' + encodeURIComponent(PASTA));
  const achada = (lista && lista.data || []).find((f) => f.name === PASTA);
  if (achada) { pastaId = achada.id; return pastaId; }
  const nova = await pedir('POST', '/object/folder', { name: PASTA });
  pastaId = nova.id;
  return pastaId;
}

function notas(c) {
  return ['Criada pelo Farol' + (c.pessoa ? ' · ' + c.pessoa : '') + '.', c.nota || ''].filter(Boolean).join('\n');
}

/* c: { servico, utilizador, url, pessoa, nota, palavra_passe } */
async function criar(c) {
  await sincronizar();
  const item = {
    type: 1,
    name: c.servico,
    notes: notas(c),
    folderId: await pasta(),
    favorite: false,
    reprompt: 0,
    fields: [],
    login: {
      username: c.utilizador || null,
      password: c.palavra_passe || null,
      totp: null,
      uris: c.url ? [{ uri: c.url, match: null }] : []
    }
  };
  const d = await pedir('POST', '/object/item', item);
  return d.id;
}

/* So muda o que vier; a palavra-passe so se vier preenchida. */
async function alterar(id, c) {
  await sincronizar();
  const item = await pedir('GET', '/object/item/' + encodeURIComponent(id));
  item.login = item.login || { uris: [] };
  if (c.servico !== undefined) item.name = c.servico;
  if (c.utilizador !== undefined) item.login.username = c.utilizador || null;
  if (c.url !== undefined) item.login.uris = c.url ? [{ uri: c.url, match: null }] : [];
  if (c.palavra_passe) item.login.password = c.palavra_passe;
  await pedir('PUT', '/object/item/' + encodeURIComponent(id), item);
}

/* Vai para o lixo do Bitwarden (recuperavel), nao e apagado de vez. */
async function apagar(id) {
  await sincronizar();
  try { await pedir('DELETE', '/object/item/' + encodeURIComponent(id)); }
  catch (e) { if (e.status !== 404) throw e; }
}

module.exports = { ativo, estado, gerar, criar, alterar, apagar };
