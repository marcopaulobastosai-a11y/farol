'use strict';
/**
 * Farol - comprovativos de pagamentos da Cupula Arejada, a pedido (5 dez 2026).
 *
 * Pedido do Marco: nao quer uma tarefa na lista das Tarefas para isto. E uma
 * coisa pontual, que ele decide quando correr. Em Transversal > Tarefas do
 * Claude, a tarefa agendada «Comprovativos de pagamentos CA Cupula Arejada»
 * (ligacao 'comprovativos') tem o botao «Escolher e correr»: abre a lista dos
 * pagamentos da Cupula sem comprovativo, ele escolhe, e fica um pedido.
 *
 * O despachante (de hora a hora no Mac) le o pedido pendente, assume-o e
 * dispara a tarefa agendada com o numero do pedido. A tarefa agendada vai ao
 * CA Empresas, anexa cada comprovativo ao pagamento e fecha o pedido.
 *
 * Estados do pedido: pendente -> a_correr -> feito | parcial | falhou
 * (ou cancelado, se o Marco o tirar antes de arrancar).
 */
const { query } = require('./db');
const all = async (sql, params) => (await query(sql, params)).rows;

const AREA = 9; // Profissional > Cupula Arejada (e as sub-areas dela)
const ESTADOS_FIM = ['feito', 'parcial', 'falhou'];

let pronto = null;
function preparar() {
  if (!pronto) pronto = (async () => {
    await query(`CREATE TABLE IF NOT EXISTS comprovativo_pedidos (
      id           SERIAL PRIMARY KEY,
      pagamentos   INTEGER[] NOT NULL DEFAULT '{}',
      nota         TEXT,
      estado       TEXT NOT NULL DEFAULT 'pendente',
      pedido_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
      iniciado_em  TIMESTAMPTZ,
      terminado_em TIMESTAMPTZ,
      resultado    TEXT,
      sessao       TEXT)`);
  })().catch((e) => { pronto = null; throw e; });
  return pronto;
}

/* Os pagamentos da Cupula que ainda nao tem comprovativo nem recibo: os pagos
   (18 meses, valor diferente de zero) e os por pagar com o prazo ja passado
   (90 dias) - um debito direto pode ter saido sem ninguem o dar por pago. */
async function candidatos() {
  return all(
    `SELECT t.id, t.title, t.payee, t.amount, t.paid_amount, t.payment_method,
            to_char(t.paid_on,'YYYY-MM-DD') AS paid_on, to_char(t.due_on,'YYYY-MM-DD') AS due_on
       FROM tasks t
      WHERE t.origin = 'real' AND t.tipo = 'pagamento' AND t.status <> 'cancelada'
        AND t.context_id IN (SELECT id FROM contexts WHERE id = $1 OR parent_id = $1)
        AND NOT EXISTS (SELECT 1 FROM task_documents d
                         WHERE d.task_id = t.id AND d.papel IN ('comprovativo','recibo'))
        AND ( (t.paid_on IS NOT NULL AND t.paid_on >= CURRENT_DATE - INTERVAL '18 months'
               AND COALESCE(t.paid_amount, t.amount, 1) <> 0)
           OR (t.paid_on IS NULL AND t.due_on IS NOT NULL AND t.due_on <= CURRENT_DATE
               AND t.due_on >= CURRENT_DATE - INTERVAL '90 days') )
      ORDER BY COALESCE(t.paid_on, t.due_on) DESC, t.id DESC
      LIMIT 100`, [AREA]);
}

async function pedidos(limite) {
  await preparar();
  return all(
    `SELECT id, pagamentos, nota, estado, pedido_em, iniciado_em, terminado_em, resultado, sessao
       FROM comprovativo_pedidos ORDER BY id DESC LIMIT $1`, [limite || 10]);
}

function falha(res, err, onde) {
  console.error('[farol] comprovativos ' + onde + ':', err.message);
  res.status(500).json({ error: 'Não foi possível ' + onde + '.' });
}

function instalar(app) {
  preparar().catch((e) => console.error('[farol] comprovativos preparar:', e.message));

  app.get('/api/comprovativos/candidatos', async (_req, res) => {
    try { res.json(await candidatos()); } catch (e) { falha(res, e, 'ler os pagamentos'); }
  });

  app.get('/api/comprovativos/pedidos', async (_req, res) => {
    try { res.json(await pedidos(10)); } catch (e) { falha(res, e, 'ler os pedidos'); }
  });

  /* O despachante pergunta se ha um pedido por arrancar. */
  app.get('/api/comprovativos/pedidos/pendente', async (_req, res) => {
    try {
      await preparar();
      const r = (await all(
        `SELECT id, pagamentos, nota, pedido_em FROM comprovativo_pedidos
          WHERE estado = 'pendente' ORDER BY id LIMIT 1`))[0] || null;
      res.json(r);
    } catch (e) { falha(res, e, 'ler o pedido pendente'); }
  });

  /* O Marco escolhe os pagamentos (e/ou escreve outro) e pede. */
  app.post('/api/comprovativos/pedidos', async (req, res) => {
    const b = req.body || {};
    const ids = (Array.isArray(b.pagamentos) ? b.pagamentos : []).map(Number).filter((n) => Number.isInteger(n) && n > 0);
    const nota = String(b.nota || '').trim().slice(0, 2000) || null;
    if (!ids.length && !nota) return res.status(400).json({ error: 'Escolhe pelo menos um pagamento ou descreve o comprovativo.' });
    try {
      await preparar();
      const aberto = (await all(`SELECT id, estado FROM comprovativo_pedidos WHERE estado IN ('pendente','a_correr') LIMIT 1`))[0];
      if (aberto) return res.status(409).json({ error: 'Já há um pedido ' + (aberto.estado === 'pendente' ? 'à espera de arrancar' : 'a correr') + ' (n.º ' + aberto.id + ').' });
      const r = (await all('INSERT INTO comprovativo_pedidos (pagamentos, nota) VALUES ($1::int[], $2) RETURNING id', [ids, nota]))[0];
      res.status(201).json({ ok: true, id: r.id, pedidos: await pedidos(10) });
    } catch (e) { falha(res, e, 'gravar o pedido'); }
  });

  /* A tarefa agendada pega no pedido (409 se ja nao estiver pendente). */
  app.post('/api/comprovativos/pedidos/:id(\\d+)/assumir', async (req, res) => {
    try {
      await preparar();
      const r = await all(
        `UPDATE comprovativo_pedidos SET estado = 'a_correr', iniciado_em = now(), sessao = COALESCE($2, sessao)
          WHERE id = $1 AND estado = 'pendente' RETURNING id, pagamentos, nota`,
        [req.params.id, (req.body && req.body.sessao) || null]);
      if (!r.length) return res.status(409).json({ error: 'O pedido já não está pendente.' });
      res.json(r[0]);
    } catch (e) { falha(res, e, 'assumir o pedido'); }
  });

  /* A tarefa agendada fecha o pedido com o resumo. */
  app.post('/api/comprovativos/pedidos/:id(\\d+)/fim', async (req, res) => {
    const b = req.body || {};
    const estado = ESTADOS_FIM.includes(b.estado) ? b.estado : 'feito';
    try {
      await preparar();
      const r = await all(
        `UPDATE comprovativo_pedidos SET estado = $2, terminado_em = now(), resultado = $3
          WHERE id = $1 RETURNING id`, [req.params.id, estado, String(b.resultado || '').slice(0, 4000) || null]);
      if (!r.length) return res.status(404).json({ error: 'Pedido não encontrado.' });
      res.json({ ok: true });
    } catch (e) { falha(res, e, 'fechar o pedido'); }
  });

  /* O Marco desiste de um pedido que ainda nao arrancou. */
  app.delete('/api/comprovativos/pedidos/:id(\\d+)', async (req, res) => {
    try {
      await preparar();
      const r = await all(
        `UPDATE comprovativo_pedidos SET estado = 'cancelado', terminado_em = now()
          WHERE id = $1 AND estado = 'pendente' RETURNING id`, [req.params.id]);
      if (!r.length) return res.status(409).json({ error: 'Só se cancela um pedido que ainda não arrancou.' });
      res.json({ ok: true, pedidos: await pedidos(10) });
    } catch (e) { falha(res, e, 'cancelar o pedido'); }
  });
}

module.exports = { instalar, pedidos };
