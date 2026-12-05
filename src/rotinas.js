'use strict';
/**
 * Farol - as tarefas agendadas do Claude (3 dez 2026).
 *
 * Pedido do Marco: uma pagina com todas as tarefas agendadas no Claude, para
 * ver o que existe, quando corre, como correu a ultima vez, e chegar a
 * conversa de cada uma num clique.
 *
 * O Farol nao consegue ler sozinho a lista do Claude: quem a traz e uma
 * tarefa agendada de sincronizacao, que le a lista e a envia para
 * POST /api/rotinas/sync. Cada envio substitui a lista inteira (as que
 * desapareceram do Claude saem daqui). A ligacao de cada uma a uma tarefa do
 * Farol (`ligacao`) e do Farol: a sincronizacao nao a apaga.
 *
 * ligacao:
 *   'tarefa:183'          - arranca quando essa tarefa passa a «em curso»
 *   'automacao:extratos'  - as tarefas com tasks.automacao = 'extratos:*'
 *   'onedrive'            - a Entrada do OneDrive (ecra proprio, «Correr agora»)
 *   'comprovativos'       - comprovativos da Cupula a pedido (src/comprovativos.js)
 */
const { query } = require('./db');
const all = async (sql, params) => (await query(sql, params)).rows;

const CHAVE_SYNC = 'rotinas_sync';

let pronto = null;
function preparar() {
  if (!pronto) pronto = (async () => {
    await query(`CREATE TABLE IF NOT EXISTS claude_rotinas (
      id            TEXT PRIMARY KEY,
      nome          TEXT NOT NULL,
      tipo          TEXT NOT NULL DEFAULT 'agendada',
      cron          TEXT,
      uma_vez_em    TIMESTAMPTZ,
      proxima       TIMESTAMPTZ,
      ativa         BOOLEAN NOT NULL DEFAULT TRUE,
      terminada     TEXT,
      dispositivo   TEXT,
      sessao_fixa   TEXT,
      ultima_em     TIMESTAMPTZ,
      ultima_fim    TIMESTAMPTZ,
      ultimo_estado TEXT,
      ultima_sessao TEXT,
      resumo        TEXT,
      criada_em     TIMESTAMPTZ,
      ligacao       TEXT,
      lida_em       TIMESTAMPTZ NOT NULL DEFAULT now())`);
  })().catch((e) => { pronto = null; throw e; });
  return pronto;
}

const texto = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n || 500));
const data = (v) => { if (!v) return null; const d = new Date(v); return isNaN(d) ? null : d.toISOString(); };

/* O tipo sai da forma da tarefa agendada: com cron e recorrente; com data
   unica e um aviso; sem nenhum dos dois so arranca quando a chamam (pelo
   Farol, pelo Claude ou a mao). */
function tipoDe(r) {
  if (r.cron) return 'recorrente';
  if (r.uma_vez_em) return 'uma_vez';
  return 'a_pedido';
}

async function sincronizar(lista) {
  await preparar();
  const vistos = [];
  for (const r of lista) {
    const id = texto(r.id, 80);
    if (!id || !/^trig_/.test(id)) continue;
    const linha = {
      nome: texto(r.nome || r.name, 300) || id,
      cron: texto(r.cron || r.cron_expression, 120),
      uma_vez_em: data(r.uma_vez_em || r.run_once_at),
      proxima: data(r.proxima || r.next_run_at),
      ativa: r.ativa != null ? Boolean(r.ativa) : (r.enabled != null ? Boolean(r.enabled) : true),
      terminada: texto(r.terminada || r.ended_reason, 120),
      dispositivo: texto(r.dispositivo, 120),
      sessao_fixa: texto(r.sessao_fixa || r.persistent_session_id, 120),
      ultima_em: data(r.ultima_em),
      ultima_fim: data(r.ultima_fim),
      ultimo_estado: texto(r.ultimo_estado, 60),
      ultima_sessao: texto(r.ultima_sessao, 120),
      resumo: texto(r.resumo, 600),
      criada_em: data(r.criada_em || r.created_at)
    };
    linha.tipo = tipoDe(linha);
    await query(
      `INSERT INTO claude_rotinas (id, nome, tipo, cron, uma_vez_em, proxima, ativa, terminada, dispositivo, sessao_fixa,
                                   ultima_em, ultima_fim, ultimo_estado, ultima_sessao, resumo, criada_em, ligacao, lida_em)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17, now())
       ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome, tipo = EXCLUDED.tipo, cron = EXCLUDED.cron,
         uma_vez_em = EXCLUDED.uma_vez_em, proxima = EXCLUDED.proxima, ativa = EXCLUDED.ativa,
         terminada = EXCLUDED.terminada, dispositivo = COALESCE(EXCLUDED.dispositivo, claude_rotinas.dispositivo),
         sessao_fixa = EXCLUDED.sessao_fixa,
         ultima_em = COALESCE(EXCLUDED.ultima_em, claude_rotinas.ultima_em),
         ultima_fim = COALESCE(EXCLUDED.ultima_fim, claude_rotinas.ultima_fim),
         ultimo_estado = COALESCE(EXCLUDED.ultimo_estado, claude_rotinas.ultimo_estado),
         ultima_sessao = COALESCE(EXCLUDED.ultima_sessao, claude_rotinas.ultima_sessao),
         resumo = COALESCE(EXCLUDED.resumo, claude_rotinas.resumo),
         criada_em = EXCLUDED.criada_em,
         ligacao = COALESCE(claude_rotinas.ligacao, EXCLUDED.ligacao),
         lida_em = now()`,
      [id, linha.nome, linha.tipo, linha.cron, linha.uma_vez_em, linha.proxima, linha.ativa, linha.terminada,
        linha.dispositivo, linha.sessao_fixa, linha.ultima_em, linha.ultima_fim, linha.ultimo_estado,
        linha.ultima_sessao, linha.resumo, linha.criada_em, texto(r.ligacao, 80)]);
    vistos.push(id);
  }
  /* A lista vem inteira: as que ja nao estao no Claude saem. Uma lista vazia
     nunca apaga nada (seria mais provavel uma leitura falhada do que o Marco
     ter apagado tudo). */
  let saidas = 0;
  if (vistos.length) {
    saidas = (await query('DELETE FROM claude_rotinas WHERE NOT (id = ANY($1::text[]))', [vistos])).rowCount;
  }
  const info = JSON.stringify({ em: new Date().toISOString(), n: vistos.length, saidas });
  await query(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [CHAVE_SYNC, info]);
  return { ok: true, n: vistos.length, saidas };
}

async function carregar() {
  await preparar();
  const rotinas = await all(
    `SELECT id, nome, tipo, cron, uma_vez_em, proxima, ativa, terminada, dispositivo, sessao_fixa,
            ultima_em, ultima_fim, ultimo_estado, ultima_sessao, resumo, criada_em, ligacao, lida_em
       FROM claude_rotinas ORDER BY ativa DESC, proxima NULLS LAST, nome`);
  const s = (await all('SELECT value FROM settings WHERE key = $1', [CHAVE_SYNC]))[0];
  let sync = null;
  try { sync = s ? JSON.parse(s.value) : null; } catch (_e) { sync = null; }

  /* As tarefas do Farol a que cada uma esta ligada, com o estado. */
  const ids = [];
  rotinas.forEach((r) => { const m = /^tarefa:(\d+)$/.exec(r.ligacao || ''); if (m) ids.push(Number(m[1])); });
  let tarefas = [];
  const temAutomacao = rotinas.some((r) => /^automacao:/.test(r.ligacao || ''));
  const col = (await all(
    "SELECT 1 FROM information_schema.columns WHERE table_name = 'tasks' AND column_name = 'automacao'")).length;
  tarefas = await all(
    `SELECT id, title, status, done, to_char(due_on,'YYYY-MM-DD') AS due_on${col ? ', automacao' : ', NULL::text AS automacao'}
       FROM tasks
      WHERE id = ANY($1::int[])${col && temAutomacao ? " OR (automacao LIKE '%:%' AND NOT done AND status <> 'cancelada')" : ''}
      ORDER BY due_on NULLS LAST, title`, [ids]);

  /* O que o Farol sabe por si: os disparos das tarefas e as execucoes da
     Entrada do OneDrive. */
  let disparos = [];
  try {
    disparos = await all(
      `SELECT d.task_id, d.automacao, d.resultado, d.sessao, d.criado
         FROM automacao_disparos d ORDER BY d.criado DESC LIMIT 30`);
  } catch (_e) { disparos = []; }
  let onedrive = null;
  try {
    onedrive = (await all(
      `SELECT id, estado, origem, pedida_em, iniciada_em, terminada_em, atualizado_em
         FROM onedrive_execucoes ORDER BY id DESC LIMIT 1`))[0] || null;
  } catch (_e) { onedrive = null; }

  let comprovativos = [];
  try { comprovativos = await require('./comprovativos').pedidos(3); } catch (_e) { comprovativos = []; }

  return { rotinas, sync, tarefas, disparos, onedrive, comprovativos };
}

function falha(res, err, onde) {
  console.error('[farol] rotinas ' + onde + ':', err.message);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Não foi possível ' + onde + '.' });
}

function instalar(app) {
  preparar().catch((e) => console.error('[farol] rotinas preparar:', e.message));

  app.get('/api/rotinas', async (_req, res) => {
    try { res.json(await carregar()); } catch (e) { falha(res, e, 'ler as tarefas do Claude'); }
  });

  /* A lista inteira, enviada pela tarefa agendada de sincronizacao. */
  app.post('/api/rotinas/sync', async (req, res) => {
    const lista = (req.body || {}).rotinas;
    if (!Array.isArray(lista)) return res.status(400).json({ error: 'Falta a lista «rotinas».' });
    if (lista.length > 500) return res.status(400).json({ error: 'Lista demasiado grande.' });
    try { res.json(await sincronizar(lista)); } catch (e) { falha(res, e, 'gravar a lista'); }
  });

  /* Ligar (ou desligar) uma tarefa agendada a uma tarefa do Farol. */
  app.patch('/api/rotinas/:id', async (req, res) => {
    const b = req.body || {};
    const lig = b.ligacao == null || b.ligacao === '' ? null : String(b.ligacao);
    if (lig && !/^(tarefa:\d+|automacao:[a-z0-9-]+|onedrive|comprovativos)$/.test(lig)) return res.status(400).json({ error: 'Ligação desconhecida.' });
    try {
      await preparar();
      const r = await query('UPDATE claude_rotinas SET ligacao = $2 WHERE id = $1', [String(req.params.id), lig]);
      if (!r.rowCount) return res.status(404).json({ error: 'Tarefa agendada não encontrada.' });
      res.json(await carregar());
    } catch (e) { falha(res, e, 'gravar a ligação'); }
  });
}

module.exports = { instalar };
