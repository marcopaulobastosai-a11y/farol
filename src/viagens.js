'use strict';
/**
 * Farol - as viagens (25 dez 2026): Viagens e lazer > Viagens.
 *
 * Uma viagem tem datas, um orcamento e tudo o resto em itens:
 *
 *   plano     o roteiro, por dia e hora, com fotografia; marca-se o que ja se fez
 *   reserva   voo, hotel, carro, seguro...: estado, referencia, valor, prazo
 *   despesa   o que se vai gastando
 *   lista     a mala, os documentos, o que falta fazer antes de sair
 *   contacto  telefones que se querem a mao
 *
 * Pagar uma reserva com valor lanca a despesa (reserva_id) e desmarcar tira-a:
 * o mesmo dinheiro nunca conta duas vezes. As despesas da viagem vivem aqui e
 * NAO entram nas Financas - la chegam pelos movimentos do banco.
 *
 *   GET    /api/viagens                  tudo: viagens, dias e itens
 *   POST   /api/viagens                  { nome, inicio, fim, ..., modelo }
 *   POST   /api/viagens/importar         uma viagem inteira { ..., dias, itens }
 *   PATCH  /api/viagens/:id
 *   DELETE /api/viagens/:id
 *   PUT    /api/viagens/:id/dias/:dia    { titulo, nota }
 *   POST   /api/viagens/:id/trocar       { a, b } - troca o plano de dois dias
 *   POST   /api/viagens/:id/itens
 *   PATCH  /api/viagens/itens/:id
 *   DELETE /api/viagens/itens/:id
 */
const { pool, query } = require('./db');

const TIPOS = ['plano', 'reserva', 'despesa', 'lista', 'contacto'];
const ESTADOS = ['a_tratar', 'pedida', 'confirmada', 'nao_precisa'];

/* O que se costuma reservar e levar: a base de cada viagem nova. */
const MODELO = {
  reserva: [
    ['voo', 'Voos (ida e volta)'], ['voo', 'Check-in e cartões de embarque'], ['hotel', 'Alojamento'],
    ['carro', 'Carro de aluguer'], ['transfer', 'Transfer ou transporte do aeroporto'], ['seguro', 'Seguro de viagem'],
    ['atividade', 'Atividades e bilhetes'], ['restaurante', 'Restaurantes'], ['outro', 'Estacionamento no aeroporto']
  ],
  lista: [
    ['Antes de sair', 'Fechar água e gás'], ['Antes de sair', 'Regar as plantas e tratar dos animais'],
    ['Antes de sair', 'Fazer o check-in online'], ['Antes de sair', 'Descarregar mapas offline'],
    ['Documentos', 'Cartão de cidadão'], ['Documentos', 'Carta de condução'], ['Documentos', 'Cartões e algum dinheiro'],
    ['Documentos', 'Seguro de viagem'],
    ['Mala', 'Carregadores e powerbank'], ['Mala', 'Medicação habitual'], ['Mala', 'Artigos de higiene'],
    ['Mala', 'Calçado confortável'], ['Mala', 'Agasalho e impermeável']
  ]
};

let pronto = null;
function preparar() {
  if (!pronto) {
    pronto = query(`
      CREATE TABLE IF NOT EXISTS viagens (
        id           SERIAL PRIMARY KEY,
        nome         TEXT NOT NULL,
        destino      TEXT,
        inicio       DATE NOT NULL,
        fim          DATE NOT NULL,
        pessoas      INTEGER NOT NULL DEFAULT 2,
        orcamento    NUMERIC(10,2),
        foto         TEXT,
        foto_credito TEXT,
        notas        TEXT,
        pontos       JSONB NOT NULL DEFAULT '[]',
        created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        CHECK (fim >= inicio)
      );
      CREATE TABLE IF NOT EXISTS viagem_dias (
        viagem_id INTEGER NOT NULL REFERENCES viagens(id) ON DELETE CASCADE,
        dia       DATE NOT NULL,
        titulo    TEXT,
        nota      TEXT,
        PRIMARY KEY (viagem_id, dia)
      );
      CREATE TABLE IF NOT EXISTS viagem_itens (
        id           SERIAL PRIMARY KEY,
        viagem_id    INTEGER NOT NULL REFERENCES viagens(id) ON DELETE CASCADE,
        tipo         TEXT NOT NULL,
        dia          DATE,
        hora         TEXT,
        titulo       TEXT NOT NULL,
        nota         TEXT,
        local        TEXT,
        url          TEXT,
        telefone     TEXT,
        foto         TEXT,
        foto_credito TEXT,
        foto_pagina  TEXT,
        categoria    TEXT,
        estado       TEXT,
        referencia   TEXT,
        valor        NUMERIC(10,2),
        quem         TEXT,
        limite       DATE,
        fixo         BOOLEAN NOT NULL DEFAULT false,
        pago         BOOLEAN NOT NULL DEFAULT false,
        feito        BOOLEAN NOT NULL DEFAULT false,
        feito_em     TIMESTAMPTZ,
        reserva_id   INTEGER REFERENCES viagem_itens(id) ON DELETE CASCADE,
        ordem        INTEGER NOT NULL DEFAULT 0,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS viagem_itens_viagem ON viagem_itens (viagem_id, tipo, dia, hora);
      CREATE UNIQUE INDEX IF NOT EXISTS viagem_itens_reserva ON viagem_itens (reserva_id) WHERE reserva_id IS NOT NULL;
    `).catch((e) => { pronto = null; throw e; });
  }
  return pronto;
}

/* ------------------------------ limpar ------------------------------ */
class Erro extends Error { constructor(msg, codigo) { super(msg); this.codigo = codigo || 400; } }

const txt = (v, max) => (v == null ? null : (String(v).trim().slice(0, max) || null));
const link = (v) => { const u = txt(v, 2000); return u && /^https?:\/\//i.test(u) ? u : null; };
const hora = (v) => { const h = txt(v, 5); return h && /^([01]\d|2[0-3]):[0-5]\d$/.test(h) ? h : null; };
function data(v) {
  const d = txt(v, 10);
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const t = new Date(d + 'T00:00:00Z');
  return !isNaN(t) && t.toISOString().slice(0, 10) === d ? d : null;
}
function dinheiro(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/\s|€/g, '').replace(',', '.'));
  if (!isFinite(n) || n < 0 || n > 9999999) throw new Erro('O valor não é válido.');
  return Math.round(n * 100) / 100;
}
function pontos(v) {
  return (Array.isArray(v) ? v : []).slice(0, 4)
    .map((p) => ({ nome: txt(p && p.nome, 40), lat: Number(p && p.lat), lon: Number(p && p.lon) }))
    .filter((p) => p.nome && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
}

const CAMPOS_V = {
  nome: (v) => { const n = txt(v, 160); if (!n) throw new Erro('A viagem precisa de um nome.'); return n; },
  destino: (v) => txt(v, 160),
  inicio: (v) => { const d = data(v); if (!d) throw new Erro('Falta a data de partida.'); return d; },
  fim: (v) => { const d = data(v); if (!d) throw new Erro('Falta a data de regresso.'); return d; },
  pessoas: (v) => Math.max(1, Math.min(50, Math.round(Number(v)) || 1)),
  orcamento: dinheiro,
  foto: link,
  foto_credito: (v) => txt(v, 200),
  notas: (v) => txt(v, 8000),
  pontos: (v) => JSON.stringify(pontos(v))
};
const CAMPOS_I = {
  dia: data, limite: data, hora,
  titulo: (v) => { const t = txt(v, 300); if (!t) throw new Erro('Falta o título.'); return t; },
  nota: (v) => txt(v, 4000), local: (v) => txt(v, 300), url: link, telefone: (v) => txt(v, 60),
  foto: link, foto_credito: (v) => txt(v, 200), foto_pagina: link,
  categoria: (v) => txt(v, 60), referencia: (v) => txt(v, 120), quem: (v) => txt(v, 80),
  estado: (v) => (ESTADOS.indexOf(v) >= 0 ? v : 'a_tratar'),
  valor: dinheiro,
  fixo: Boolean, pago: Boolean, feito: Boolean,
  ordem: (v) => Math.round(Number(v)) || 0
};
function ler(campos, b) {
  const o = {};
  Object.keys(campos).forEach((k) => { if (b[k] !== undefined) o[k] = campos[k](b[k]); });
  return o;
}

/* ------------------------------ ler ------------------------------ */
const DT = (c) => `to_char(${c}, 'YYYY-MM-DD') AS ${c}`;

async function tudo() {
  await preparar();
  const [v, d, i] = await Promise.all([
    query(`SELECT id, nome, destino, ${DT('inicio')}, ${DT('fim')}, pessoas, orcamento::float AS orcamento,
                  foto, foto_credito, notas, pontos
             FROM viagens ORDER BY viagens.inicio DESC, id DESC`),
    query(`SELECT viagem_id, ${DT('dia')}, titulo, nota FROM viagem_dias ORDER BY viagem_dias.dia`),
    query(`SELECT id, viagem_id, tipo, ${DT('dia')}, hora, titulo, nota, local, url, telefone, foto, foto_credito,
                  foto_pagina, categoria, estado, referencia, valor::float AS valor, quem, ${DT('limite')},
                  fixo, pago, feito, reserva_id, ordem
             FROM viagem_itens
            ORDER BY viagem_itens.dia NULLS LAST, hora NULLS LAST, ordem, id`)
  ]);
  return {
    viagens: v.rows.map((x) => Object.assign(x, {
      dias: d.rows.filter((y) => y.viagem_id === x.id),
      itens: i.rows.filter((y) => y.viagem_id === x.id)
    }))
  };
}

/* ------------------------------ gravar ------------------------------ */
async function comTransacao(fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { c.release(); }
}
async function inserir(c, tabela, o) {
  const ks = Object.keys(o);
  const r = await c.query(
    `INSERT INTO ${tabela} (${ks.join(', ')}) VALUES (${ks.map((_, n) => '$' + (n + 1)).join(', ')}) RETURNING *`,
    ks.map((k) => o[k]));
  return r.rows[0];
}
async function mudar(c, tabela, id, o) {
  const ks = Object.keys(o);
  if (!ks.length) throw new Erro('Nada para mudar.');
  const r = await c.query(
    `UPDATE ${tabela} SET ${ks.map((k, n) => k + ' = $' + (n + 1)).join(', ')}, updated_at = now()
      WHERE id = $${ks.length + 1} RETURNING *`,
    ks.map((k) => o[k]).concat(id));
  if (!r.rows.length) throw new Erro('Já não existe.', 404);
  return r.rows[0];
}

const CAT_DESPESA = {
  voo: 'Voos', hotel: 'Alojamento', carro: 'Carro e combustível', transfer: 'Transportes',
  seguro: 'Seguro', atividade: 'Atividades', restaurante: 'Refeições'
};
/* A reserva paga e a despesa dela andam sempre juntas. */
async function acertarDespesa(c, r) {
  if (r.tipo !== 'reserva') return;
  if (!r.pago || r.valor == null) {
    await c.query('DELETE FROM viagem_itens WHERE reserva_id = $1', [r.id]);
    return;
  }
  const ja = await c.query('SELECT id FROM viagem_itens WHERE reserva_id = $1', [r.id]);
  if (ja.rows.length) {
    await mudar(c, 'viagem_itens', ja.rows[0].id, { titulo: r.titulo, valor: r.valor });
  } else {
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());
    await inserir(c, 'viagem_itens', {
      viagem_id: r.viagem_id, tipo: 'despesa', titulo: r.titulo, valor: r.valor, dia: hoje, quem: r.quem,
      categoria: CAT_DESPESA[r.categoria] || 'Outros', pago: true, reserva_id: r.id
    });
  }
}

async function criarItem(c, viagemId, b) {
  if (TIPOS.indexOf(b.tipo) < 0) throw new Erro('Tipo desconhecido.');
  const o = ler(CAMPOS_I, b);
  if (!o.titulo) throw new Erro('Falta o título.');
  if (b.tipo === 'despesa') {
    if (o.valor == null) throw new Erro('Falta o valor da despesa.');
    o.pago = true;
  }
  if (b.tipo === 'reserva' && !o.estado) o.estado = 'a_tratar';
  const r = await inserir(c, 'viagem_itens', Object.assign({ viagem_id: viagemId, tipo: b.tipo }, o));
  await acertarDespesa(c, r);
  return r;
}

async function criarViagem(c, b) {
  const o = ler(CAMPOS_V, b);
  if (!o.nome) CAMPOS_V.nome(null);
  if (!o.inicio) CAMPOS_V.inicio(null);
  if (!o.fim) CAMPOS_V.fim(null);
  if (o.fim < o.inicio) throw new Erro('O regresso não pode ser antes da partida.');
  return inserir(c, 'viagens', o);
}

async function existe(c, id) {
  const r = await c.query(`SELECT id, ${DT('inicio')}, ${DT('fim')} FROM viagens WHERE id = $1`, [id]);
  if (!r.rows.length) throw new Erro('Essa viagem já não existe.', 404);
  return r.rows[0];
}
function dentro(v, d) {
  if (!d || d < v.inicio || d > v.fim) throw new Erro('Esse dia não é desta viagem.');
}

/* ------------------------------ rotas ------------------------------ */
function rota(nome, fn) {
  return async (req, res) => {
    try {
      await preparar();
      const extra = await fn(req);
      res.json(Object.assign(await tudo(), extra || {}));
    } catch (err) {
      if (err instanceof Erro) return res.status(err.codigo).json({ error: err.message });
      console.error('[farol] viagens (' + nome + '):', err.message);
      res.status(500).json({ error: 'Não foi possível gravar a viagem.' });
    }
  };
}

function instalar(app) {
  app.get('/api/viagens', rota('ler', async () => {}));

  app.post('/api/viagens', rota('criar', (req) => comTransacao(async (c) => {
    const b = req.body || {};
    const v = await criarViagem(c, b);
    if (b.modelo) {
      let n = 0;
      for (const [cat, titulo] of MODELO.reserva) await criarItem(c, v.id, { tipo: 'reserva', categoria: cat, titulo, ordem: n++ });
      for (const [cat, titulo] of MODELO.lista) await criarItem(c, v.id, { tipo: 'lista', categoria: cat, titulo, ordem: n++ });
    }
    return { id: v.id };
  })));

  app.post('/api/viagens/importar', rota('importar', (req) => comTransacao(async (c) => {
    const b = req.body || {};
    const ja = await c.query('SELECT id FROM viagens WHERE lower(nome) = lower($1) AND inicio = $2',
      [txt(b.nome, 160), data(b.inicio)]);
    if (ja.rows.length) throw new Erro('Essa viagem já cá está.', 409);
    const v = await criarViagem(c, b);
    const quando = { inicio: data(b.inicio), fim: data(b.fim) };
    for (const d of (Array.isArray(b.dias) ? b.dias : []).slice(0, 120)) {
      dentro(quando, data(d.dia));
      await inserir(c, 'viagem_dias', { viagem_id: v.id, dia: data(d.dia), titulo: txt(d.titulo, 200), nota: txt(d.nota, 4000) });
    }
    let n = 0;
    for (const i of (Array.isArray(b.itens) ? b.itens : []).slice(0, 500)) {
      await criarItem(c, v.id, Object.assign({ ordem: n++ }, i));
    }
    return { id: v.id };
  })));

  app.patch('/api/viagens/:id(\\d+)', rota('mudar', (req) => comTransacao(async (c) => {
    const v = await existe(c, Number(req.params.id));
    const o = ler(CAMPOS_V, req.body || {});
    if ((o.fim || v.fim) < (o.inicio || v.inicio)) throw new Erro('O regresso não pode ser antes da partida.');
    await mudar(c, 'viagens', v.id, o);
  })));

  app.delete('/api/viagens/:id(\\d+)', rota('apagar', async (req) => {
    await query('DELETE FROM viagens WHERE id = $1', [Number(req.params.id)]);
  }));

  app.put('/api/viagens/:id(\\d+)/dias/:dia', rota('dia', (req) => comTransacao(async (c) => {
    const v = await existe(c, Number(req.params.id));
    const dia = data(req.params.dia);
    dentro(v, dia);
    const b = req.body || {};
    await c.query(
      `INSERT INTO viagem_dias (viagem_id, dia, titulo, nota) VALUES ($1, $2, $3, $4)
       ON CONFLICT (viagem_id, dia) DO UPDATE SET titulo = EXCLUDED.titulo, nota = EXCLUDED.nota`,
      [v.id, dia, txt(b.titulo, 200), txt(b.nota, 4000)]);
  })));

  /* Trocar dois dias (o tempo mudou): o que e fixo - voos, entrega do carro -
     fica onde esta; o resto do plano, o titulo e a nota trocam. */
  app.post('/api/viagens/:id(\\d+)/trocar', rota('trocar', (req) => comTransacao(async (c) => {
    const v = await existe(c, Number(req.params.id));
    const a = data((req.body || {}).a); const b = data((req.body || {}).b);
    dentro(v, a); dentro(v, b);
    if (a === b) throw new Erro('Escolhe dois dias diferentes.');
    await c.query(
      `UPDATE viagem_itens SET dia = CASE WHEN dia = $2::date THEN $3::date ELSE $2::date END, updated_at = now()
        WHERE viagem_id = $1 AND tipo = 'plano' AND NOT fixo AND dia IN ($2::date, $3::date)`, [v.id, a, b]);
    const d = await c.query(`SELECT ${DT('dia')}, titulo, nota FROM viagem_dias WHERE viagem_id = $1 AND dia IN ($2::date, $3::date)`, [v.id, a, b]);
    await c.query('DELETE FROM viagem_dias WHERE viagem_id = $1 AND dia IN ($2::date, $3::date)', [v.id, a, b]);
    for (const x of d.rows) {
      await inserir(c, 'viagem_dias', { viagem_id: v.id, dia: x.dia === a ? b : a, titulo: x.titulo, nota: x.nota });
    }
  })));

  app.post('/api/viagens/:id(\\d+)/itens', rota('item novo', (req) => comTransacao(async (c) => {
    const v = await existe(c, Number(req.params.id));
    const i = await criarItem(c, v.id, req.body || {});
    return { item_id: i.id };
  })));

  app.patch('/api/viagens/itens/:id(\\d+)', rota('item', (req) => comTransacao(async (c) => {
    const id = Number(req.params.id);
    const antes = (await c.query('SELECT * FROM viagem_itens WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!antes) throw new Erro('Já não existe.', 404);
    const o = ler(CAMPOS_I, req.body || {});
    if (antes.tipo === 'despesa') {
      if (o.valor === null) throw new Erro('Falta o valor da despesa.');
      if (antes.reserva_id && o.valor !== undefined && o.valor !== Number(antes.valor)) {
        throw new Erro('Este valor vem da reserva: muda-o nas Reservas.');
      }
    }
    if (o.feito !== undefined) o.feito_em = o.feito ? new Date() : null;
    await acertarDespesa(c, await mudar(c, 'viagem_itens', id, o));
  })));

  app.delete('/api/viagens/itens/:id(\\d+)', rota('apagar item', (req) => comTransacao(async (c) => {
    const id = Number(req.params.id);
    const x = (await c.query('SELECT reserva_id FROM viagem_itens WHERE id = $1', [id])).rows[0];
    if (!x) return;
    if (x.reserva_id) throw new Erro('Esta despesa vem de uma reserva paga: desmarca o «Pago» nas Reservas.');
    await c.query('DELETE FROM viagem_itens WHERE id = $1', [id]);
  })));
}

module.exports = { instalar };
