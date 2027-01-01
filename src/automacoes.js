'use strict';
/**
 * Farol - tarefas que arrancam uma tarefa agendada do Claude.
 *
 * Uma tarefa do Farol pode ter `automacao` (ex.: 'extratos:ca-pessoal').
 * Quando passa a «em curso», o Farol dispara a tarefa agendada ligada a esse
 * tipo, pela API das rotinas do Claude, com o id da tarefa e o banco no texto.
 * A tarefa agendada corre no Mac do Marco (Chrome), pede-lhe os codigos de
 * entrada, extrai os documentos e no fim fecha a tarefa no Farol.
 *
 * Credenciais (do Marco, so nas Variables do Railway; tambem ROTINA_SAFT_* e
 * ROTINA_M365_* para as tarefas com automacao 'saft' e 'm365'):
 *   ROTINA_EXTRATOS_URL   - o URL /fire da tarefa agendada «Farol — Extratos mensais»
 *   ROTINA_EXTRATOS_TOKEN - o token dessa tarefa (sk-ant-oat01-...)
 *
 * Cada tarefa dispara no maximo uma vez por prazo (tabela automacao_disparos);
 * para repetir, «POST /api/automacoes/tarefas/:id/disparar» com {forcar:true}.
 */
const { query } = require('./db');
const all = async (sql, params) => (await query(sql, params)).rows;

/* Os portais com extratos mensais. A chave vai em tasks.automacao. */
const PORTAIS = {
  'extratos:ca-pessoal': 'Crédito Agrícola · Pessoal',
  'extratos:ca-empresa': 'Crédito Agrícola · Empresa (Cúpula Arejada)',
  'extratos:cgd': 'Caixa Geral de Depósitos',
  'extratos:bankinter': 'Bankinter',
  'extratos:activobank': 'ActivoBank',
  'extratos:openbank': 'Openbank',
  'extratos:revolut': 'Revolut',
  'extratos:t212': 'Trading 212',
  /* 3 dez 2026: as outras duas tarefas agendadas que arrancam pelo Farol. */
  'saft': 'SAF-T e mapa de faturação para a contabilidade (Cúpula Arejada)',
  'm365': 'Fatura mensal da licença M365 (Cúpula Arejada)',
  /* 4 dez 2026: tirar do CA Empresas o comprovativo de um movimento e
     pendura-lo no pagamento (tarefa-mae), por imprimir. */
  'comprovativo:ca-empresa': 'Comprovativo de movimento · CA Empresa (Cúpula Arejada)',
};

let pronto = null;
function preparar() {
  if (!pronto) pronto = (async () => {
    await query('ALTER TABLE tasks ADD COLUMN IF NOT EXISTS automacao TEXT');
    await query(`CREATE TABLE IF NOT EXISTS automacao_disparos (
      id SERIAL PRIMARY KEY,
      task_id INTEGER NOT NULL,
      automacao TEXT NOT NULL,
      prazo DATE,
      resultado TEXT,
      sessao TEXT,
      criado TIMESTAMPTZ NOT NULL DEFAULT now())`);
  })().catch((e) => { pronto = null; throw e; });
  return pronto;
}

function rotina(automacao) {
  if (String(automacao || '').startsWith('extratos:')) {
    return { url: process.env.ROTINA_EXTRATOS_URL, token: process.env.ROTINA_EXTRATOS_TOKEN };
  }
  if (automacao === 'saft') return { url: process.env.ROTINA_SAFT_URL, token: process.env.ROTINA_SAFT_TOKEN };
  if (automacao === 'm365') return { url: process.env.ROTINA_M365_URL, token: process.env.ROTINA_M365_TOKEN };
  return { url: null, token: null };
}

async function disparar(taskId, opts) {
  await preparar();
  const t = (await all(`SELECT id, title, automacao, status, to_char(due_on,'YYYY-MM-DD') AS due_on FROM tasks WHERE id = $1`, [taskId]))[0];
  if (!t || !t.automacao) return { disparada: false, motivo: 'sem_automacao' };
  const forcar = opts && opts.forcar;
  if (!forcar) {
    const ja = await all(`SELECT 1 FROM automacao_disparos WHERE task_id = $1 AND prazo IS NOT DISTINCT FROM $2 AND resultado = 'disparada'`, [t.id, t.due_on]);
    if (ja.length) return { disparada: false, motivo: 'ja_disparada' };
  }
  const { url, token } = rotina(t.automacao);
  let resultado = 'sem_token', sessao = null;
  if (url && token) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01', 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Pedido do Farol: tarefa n.º ' + t.id + ' («' + t.title + '»), automacao=' + t.automacao +
          ' (' + (PORTAIS[t.automacao] || t.automacao) + '), prazo ' + (t.due_on || '—') + '. Usa este número como TAREFA.' }),
      });
      const txt = await r.text().catch(() => '');
      if (r.ok) { resultado = 'disparada'; try { sessao = JSON.parse(txt).claude_code_session_url || null; } catch (e) {} }
      else { resultado = 'http_' + r.status; console.warn('[farol] automacao: a rotina respondeu', r.status, txt.slice(0, 200)); }
    } catch (e) { resultado = 'rede'; console.warn('[farol] automacao:', e.message); }
  }
  await query('INSERT INTO automacao_disparos (task_id, automacao, prazo, resultado, sessao) VALUES ($1,$2,$3,$4,$5)', [t.id, t.automacao, t.due_on, resultado, sessao]);
  return { disparada: resultado === 'disparada', motivo: resultado, sessao };
}

/* Chamado pelo tarefas.js depois de gravar uma alteracao: so faz alguma coisa
   quando a tarefa passou a «em curso». Nunca deixa a gravacao falhar. */
async function aoMudarEstado(taskId, novoEstado) {
  if (novoEstado !== 'em_curso') return null;
  try { return await disparar(taskId); }
  catch (e) { console.error('[farol] automacao ' + taskId + ':', e.message); return null; }
}

function instalar(app) {
  preparar().catch((e) => console.error('[farol] automacoes:', e.message));
  app.get('/api/automacoes', async (_req, res) => {
    try {
      await preparar();
      const tarefas = await all(`SELECT id, title, automacao, status, to_char(due_on,'YYYY-MM-DD') AS due_on, repeat_rule
                                   FROM tasks WHERE automacao IS NOT NULL AND origin = 'real' ORDER BY id`);
      const disparos = await all('SELECT task_id, automacao, to_char(prazo,\'YYYY-MM-DD\') AS prazo, resultado, sessao, criado FROM automacao_disparos ORDER BY id DESC LIMIT 50');
      res.json({ portais: PORTAIS, configurado: { extratos: Boolean(process.env.ROTINA_EXTRATOS_URL && process.env.ROTINA_EXTRATOS_TOKEN), saft: Boolean(process.env.ROTINA_SAFT_URL && process.env.ROTINA_SAFT_TOKEN), m365: Boolean(process.env.ROTINA_M365_URL && process.env.ROTINA_M365_TOKEN), entrada: Boolean(process.env.ROTINA_ENTRADA_URL && process.env.ROTINA_ENTRADA_TOKEN) }, tarefas, disparos });
    } catch (e) { res.status(500).json({ error: 'Não foi possível ler as automações.' }); }
  });
  /* Liga uma tarefa a um portal (ou desliga, com automacao null). */
  app.put('/api/automacoes/tarefas/:id(\\d+)', async (req, res) => {
    try {
      await preparar();
      const a = req.body && req.body.automacao ? String(req.body.automacao) : null;
      if (a && !PORTAIS[a]) return res.status(400).json({ error: 'Automação desconhecida.' });
      const r = await all("UPDATE tasks SET automacao = $2, updated_at = now() WHERE id = $1 AND origin = 'real' RETURNING id", [req.params.id, a]);
      if (!r.length) return res.status(404).json({ error: 'Tarefa não encontrada.' });
      res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: 'Não foi possível gravar.' }); }
  });
  /* A tarefa agendada (no Mac do Marco) corre de hora a hora e pergunta aqui
     se ha tarefas de extratos «em curso» que ainda ninguem pegou neste prazo. */
  /* ?tipo=extratos (por omissao), saft ou m365: cada tarefa agendada so ve as
     suas, para a dos extratos nunca pegar no SAF-T ou na fatura M365. */
  app.get('/api/automacoes/pendentes', async (req, res) => {
    try {
      await preparar();
      const tipo = /^[a-z0-9-]+$/.test(String(req.query.tipo || '')) ? String(req.query.tipo) : 'extratos';
      const r = await all(`SELECT t.id, t.title, t.automacao, to_char(t.due_on,'YYYY-MM-DD') AS due_on
          FROM tasks t
         WHERE t.automacao IS NOT NULL AND t.origin = 'real'
           AND (t.status = 'em_curso'
                /* 1 jan 2027: o SAF-T e a fatura M365 nao precisam de login do
                   Marco, por isso arrancam sozinhos quando chega o prazo. */
                OR ($1 IN ('saft', 'm365') AND t.status = 'aberta' AND t.due_on IS NOT NULL
                    AND t.due_on <= (now() AT TIME ZONE 'Europe/Lisbon')::date))
           AND (t.automacao = $1 OR t.automacao LIKE $1 || ':%')
           AND NOT EXISTS (SELECT 1 FROM automacao_disparos d WHERE d.task_id = t.id
                            AND d.prazo IS NOT DISTINCT FROM t.due_on AND d.resultado = 'assumida')
         ORDER BY t.due_on NULLS LAST, t.id`, [tipo]);
      res.json(r.map((t) => Object.assign(t, { portal: PORTAIS[t.automacao] || t.automacao })));
    } catch (e) { res.status(500).json({ error: 'Não foi possível ler as pendentes.' }); }
  });
  /* A tarefa agendada marca que pegou nesta tarefa (409 se outra ja pegou). */
  app.post('/api/automacoes/tarefas/:id(\\d+)/assumir', async (req, res) => {
    try {
      await preparar();
      const t = (await all(`SELECT id, automacao, to_char(due_on,'YYYY-MM-DD') AS due_on FROM tasks WHERE id = $1`, [req.params.id]))[0];
      if (!t || !t.automacao) return res.status(404).json({ error: 'Tarefa sem automação.' });
      const ja = await all(`SELECT 1 FROM automacao_disparos WHERE task_id = $1 AND prazo IS NOT DISTINCT FROM $2 AND resultado = 'assumida'`, [t.id, t.due_on]);
      if (ja.length && !(req.body && req.body.forcar)) return res.status(409).json({ error: 'Já assumida neste prazo.' });
      await query('INSERT INTO automacao_disparos (task_id, automacao, prazo, resultado, sessao) VALUES ($1,$2,$3,\'assumida\',$4)',
        [t.id, t.automacao, t.due_on, (req.body && req.body.sessao) || null]);
      /* Quem arrancou sozinho pelo prazo fica «em execucao», como se o Marco o tivesse posto. */
      await query(`UPDATE tasks SET status = 'em_curso', updated_at = now() WHERE id = $1 AND status = 'aberta'`, [t.id]);
      res.json({ ok: true, task_id: t.id, automacao: t.automacao, portal: PORTAIS[t.automacao], due_on: t.due_on });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
  /* 5 dez 2026: tarefas manuais que se reutilizam (sem prazo, ex. os
     comprovativos da Cupula). Quando a tarefa agendada acaba, liberta a tarefa:
     o «assumida» passa a «feita» e a proxima vez que a tarefa for posta «em
     curso» volta a aparecer nas pendentes. */
  app.post('/api/automacoes/tarefas/:id(\\d+)/libertar', async (req, res) => {
    try {
      await preparar();
      const r = await all(`UPDATE automacao_disparos SET resultado = 'feita'
                            WHERE task_id = $1 AND resultado = 'assumida' RETURNING id`, [req.params.id]);
      res.json({ ok: true, libertadas: r.length });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
  app.post('/api/automacoes/tarefas/:id(\\d+)/disparar', async (req, res) => {
    try { res.json(await disparar(Number(req.params.id), { forcar: Boolean(req.body && req.body.forcar) })); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });
}

module.exports = { instalar, preparar, disparar, aoMudarEstado, PORTAIS };
