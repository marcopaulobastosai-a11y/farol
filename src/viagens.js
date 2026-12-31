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
 * o mesmo dinheiro nunca conta duas vezes.
 *
 * O EVENTO (26 dez 2026). Cada viagem tem um evento na Agenda (event_id), com
 * quem vai: e ele que poe a viagem no calendario do Farol e no Google de cada
 * pessoa. Mudar datas, nome ou destino num lado muda no outro.
 *
 * As DESPESAS ligam-se ao evento, nao a viagem: um movimento do banco ja sabia
 * ter event_id (Financas), e a viagem le-os de la. O que se escreve a mao
 * (dinheiro, ou o que o banco ainda nao mostra) fica nos itens; quando chega o
 * movimento do mesmo valor, os dois casam (movimento_id) e conta-se um so.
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
 *   GET    /api/viagens/:id/sugestoes    movimentos do banco que parecem ser da viagem
 *   POST   /api/viagens/:id/movimentos   { ligar: [ids], nao: [ids] }
 */
const { pool, query } = require('./db');
const google = require('./google');
const financas = require('./financas');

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
    pronto = Promise.resolve(financas.preparar()).then(() => query(`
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
      ALTER TABLE viagens ADD COLUMN IF NOT EXISTS event_id INTEGER REFERENCES events(id) ON DELETE SET NULL;
      ALTER TABLE viagens ADD COLUMN IF NOT EXISTS evento_dela BOOLEAN NOT NULL DEFAULT false;
      CREATE UNIQUE INDEX IF NOT EXISTS viagens_evento ON viagens (event_id) WHERE event_id IS NOT NULL;
      ALTER TABLE viagem_itens ADD COLUMN IF NOT EXISTS movimento_id INTEGER REFERENCES fin_movimentos(id) ON DELETE SET NULL;
      CREATE TABLE IF NOT EXISTS viagem_mov_nao (
        viagem_id    INTEGER NOT NULL REFERENCES viagens(id) ON DELETE CASCADE,
        movimento_id INTEGER NOT NULL REFERENCES fin_movimentos(id) ON DELETE CASCADE,
        PRIMARY KEY (viagem_id, movimento_id)
      );
    `)).catch((e) => { pronto = null; throw e; });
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
  movimento_id: (v) => Number(v) || null,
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

/* A categoria da viagem que corresponde a das Financas. */
function catDaViagem(grupo, nome) {
  const n = String(nome || '').toLowerCase(), g = String(grupo || '').toLowerCase();
  if (/alojamento|hot[eé]/.test(n)) return 'Alojamento';
  if (/voo|avi[aã]o/.test(n)) return 'Voos';
  if (/seguro/.test(n)) return 'Seguro';
  if (/abastec|combust|estacion|portag/.test(n)) return 'Carro e combustível';
  if (/comida|bebida|restaura/.test(g)) return 'Refeições';
  if (/transporte/.test(g)) return 'Transportes';
  if (/lembran|compras|presente/.test(n)) return 'Compras';
  if (/cultura|lazer/.test(n)) return 'Atividades';
  return 'Outros';
}

/* Os movimentos dos eventos das viagens, menos as transferencias entre contas. */
async function movimentosDosEventos() {
  return (await query(
    `SELECT m.id, m.event_id, to_char(m.data,'YYYY-MM-DD') AS data, COALESCE(m.titulo, m.descricao) AS titulo,
            m.valor::float AS valor, c.grupo, c.nome AS cat
       FROM fin_movimentos m
       JOIN viagens v ON v.event_id = m.event_id
       LEFT JOIN fin_categorias c ON c.id = m.categoria_id
      WHERE COALESCE(c.natureza, '') NOT IN ('transferencia', 'financiamento')
      ORDER BY m.data, m.id`)).rows;
}

/* Casar o que se escreveu a mao com o movimento que chegou do banco: o mesmo
   valor, de 5 dias antes a 10 depois, o mais perto primeiro, um para um. */
function casar(itens, movs) {
  const dias = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
  const pares = [];
  itens.forEach((i) => movs.forEach((m) => {
    const n = i.dia ? dias(m.data, i.dia) : 99;
    if (Math.abs(i.valor + m.valor) < 0.005 && n >= -5 && n <= 10) pares.push([Math.abs(n), i.id, m.id]);
  }));
  const vi = new Set(), vm = new Set(), fora = [];
  pares.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).forEach(([, i, m]) => {
    if (vi.has(i) || vm.has(m)) return;
    vi.add(i); vm.add(m); fora.push([i, m]);
  });
  return fora;
}

/* ------------------------------ sugestoes do banco ------------------------------ */
const maisDias = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const semAcentos = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* Um movimento ainda sem evento parece desta viagem? Devolve null (nao tem
   nada a ver) ou { provavel, porque }. O banco lanca com 2 a 3 dias de atraso. */
function avaliar(m, v, itens) {
  const val = -m.valor, cat = semAcentos(m.cat), grupo = semAcentos(m.grupo), desc = semAcentos(m.descricao + ' ' + (m.titulo || ''));
  const nos = m.data >= v.inicio && m.data <= maisDias(v.fim, 3);
  const igual = itens.find((i) => {
    if (i.valor == null || Math.abs(i.valor - val) > 0.005) return false;
    if (i.tipo === 'despesa') return !i.movimento_id && i.dia && m.data >= maisDias(i.dia, -5) && m.data <= maisDias(i.dia, 10);
    return i.tipo === 'reserva' && !i.pago && i.valor >= 50;
  });
  if (igual) return { provavel: true, porque: 'mesmo valor que «' + igual.titulo + '»' };
  const nomes = semAcentos((v.destino || '') + ' ' + v.nome).split(/[^a-z0-9]+/).filter((p) => p.length >= 5 && !/^(viagem|ferias|lazer|natal|pascoa|verao|semana)$/.test(p));
  const nome = nomes.find((p) => new RegExp('\\b' + p + '\\b').test(desc));
  if (nome) return { provavel: true, porque: 'fala em «' + nome + '»' };
  if (nos) {
    const deViagem = !m.fixa && !/take-?away|ginasio|supermerc/.test(cat) &&
      (!cat || /comida|bebida|lazer/.test(grupo) || /abastec|combust|estacion|portag|taxi|publicos|lembran|alojamento/.test(cat));
    return { provavel: deViagem, porque: null };
  }
  if (m.data < v.inicio && /alojamento|viagens|voo|aviao/.test(cat)) return { provavel: false, porque: 'antes da viagem' };
  return null;
}
async function sugestoes(v) {
  const [ms, itens] = await Promise.all([
    query(`SELECT m.id, to_char(m.data,'YYYY-MM-DD') AS data, m.descricao, m.titulo, m.valor::float AS valor,
                  ct.nome AS conta, c.grupo, c.nome AS cat, COALESCE(c.fixa, false) AS fixa
             FROM fin_movimentos m
             JOIN fin_contas ct ON ct.id = m.conta_id AND ct.pessoal AND ct.empresa_id IS NULL AND NOT COALESCE(ct.das_meninas, false)
             LEFT JOIN fin_categorias c ON c.id = COALESCE(m.categoria_id, m.ia_categoria_id)
            WHERE m.valor < 0 AND m.event_id IS NULL AND m.par_id IS NULL AND m.project_id IS NULL AND m.repres_empresa_id IS NULL
              AND COALESCE(c.natureza, 'despesa') = 'despesa'
              AND m.data BETWEEN $2::date - 180 AND $3::date + 10
              AND NOT EXISTS (SELECT 1 FROM viagem_mov_nao n WHERE n.viagem_id = $1 AND n.movimento_id = m.id)
            ORDER BY m.data, m.id`, [v.id, v.inicio, v.fim]),
    query(`SELECT tipo, ${DT('dia')}, titulo, valor::float AS valor, movimento_id, pago FROM viagem_itens
            WHERE viagem_id = $1 AND tipo IN ('despesa', 'reserva')`, [v.id])
  ]);
  return ms.rows.map((m) => {
    const a = avaliar(m, v, itens.rows);
    return a && { id: m.id, data: m.data, titulo: m.titulo || m.descricao, valor: -m.valor, conta: m.conta, categoria: m.cat || null, provavel: a.provavel, porque: a.porque };
  }).filter(Boolean);
}

/* Junta a cada viagem o seu evento e os movimentos que nao tem par escrito. */
async function juntarEvento(viagens) {
  const ids = viagens.map((v) => v.event_id).filter(Boolean);
  if (!ids.length) return;
  const [evs, movs] = await Promise.all([
    query(`SELECT e.id, e.title, to_char(e.day,'YYYY-MM-DD') AS day, to_char(e.ends_on,'YYYY-MM-DD') AS ends_on, e.fora_mes,
                  ARRAY(SELECT ep.person_id FROM event_people ep WHERE ep.event_id = e.id ORDER BY ep.person_id) AS pessoas,
                  ARRAY(SELECT eg.person_id FROM event_google eg WHERE eg.event_id = e.id ORDER BY eg.person_id) AS no_google_de
             FROM events e WHERE e.id = ANY($1::int[])`, [ids]),
    movimentosDosEventos()
  ]);
  /* O que a pessoa disse nas Financas que NAO e da viagem (31 dez 2026): os
     movimentos tirados do evento ficam em viagem_mov_nao. A despesa escrita a
     mao que corresponde a um deles (ou que ja estava casada com ele) deixa de
     contar aqui - a decisao do banco ganha. */
  const vids = viagens.filter((v) => v.event_id).map((v) => v.id);
  const pares = viagens.flatMap((v) => v.itens.filter((i) => i.tipo === 'despesa' && i.movimento_id).map((i) => i.movimento_id));
  const [naoR, casR] = await Promise.all([
    query(`SELECT n.viagem_id, m.id, to_char(m.data,'YYYY-MM-DD') AS data, m.valor::float AS valor
             FROM viagem_mov_nao n JOIN fin_movimentos m ON m.id = n.movimento_id WHERE n.viagem_id = ANY($1::int[])`, [vids]),
    query('SELECT id, event_id FROM fin_movimentos WHERE id = ANY($1::int[])', [pares])
  ]);
  const eventoDe = new Map(casR.rows.map((r) => [r.id, r.event_id]));
  for (const v of viagens) {
    if (!v.event_id) continue;
    v.evento = evs.rows.find((e) => e.id === v.event_id) || null;
    const nao = naoR.rows.filter((r) => r.viagem_id === v.id);
    const fora = new Set();
    v.itens.forEach((i) => {
      if (i.tipo !== 'despesa' || !i.movimento_id || i.reserva_id) return;
      const ev = eventoDe.get(i.movimento_id);
      if (ev !== undefined && ev !== v.event_id) fora.add(i.id);
    });
    for (const [item] of casar(v.itens.filter((i) => i.tipo === 'despesa' && !i.movimento_id && !i.reserva_id), nao)) fora.add(item);
    if (fora.size) v.itens = v.itens.filter((i) => !fora.has(i.id));
    const desp = v.itens.filter((i) => i.tipo === 'despesa');
    const usados = new Set(desp.map((i) => i.movimento_id).filter(Boolean));
    let livres = movs.filter((m) => m.event_id === v.event_id && !usados.has(m.id));
    for (const [item, mov] of casar(desp.filter((i) => !i.movimento_id), livres)) {
      await query('UPDATE viagem_itens SET movimento_id = $1 WHERE id = $2 AND movimento_id IS NULL', [mov, item]);
      desp.find((i) => i.id === item).movimento_id = mov;
      livres = livres.filter((m) => m.id !== mov);
    }
    livres.forEach((m) => v.itens.push({
      id: -m.id, viagem_id: v.id, tipo: 'despesa', dia: m.data, titulo: m.titulo, valor: -m.valor,
      categoria: catDaViagem(m.grupo, m.cat), pago: true, movimento_id: m.id, banco: true
    }));
  }
}

async function tudo() {
  await preparar();
  const [v, d, i] = await Promise.all([
    query(`SELECT id, nome, destino, ${DT('inicio')}, ${DT('fim')}, pessoas, orcamento::float AS orcamento,
                  foto, foto_credito, notas, pontos, event_id
             FROM viagens ORDER BY viagens.inicio DESC, id DESC`),
    query(`SELECT viagem_id, ${DT('dia')}, titulo, nota FROM viagem_dias ORDER BY viagem_dias.dia`),
    query(`SELECT id, viagem_id, tipo, ${DT('dia')}, hora, titulo, nota, local, url, telefone, foto, foto_credito,
                  foto_pagina, categoria, estado, referencia, valor::float AS valor, quem, ${DT('limite')},
                  fixo, pago, feito, reserva_id, movimento_id, ordem
             FROM viagem_itens
            ORDER BY viagem_itens.dia NULLS LAST, hora NULLS LAST, ordem, id`)
  ]);
  const viagens = v.rows.map((x) => Object.assign(x, {
    dias: d.rows.filter((y) => y.viagem_id === x.id),
    itens: i.rows.filter((y) => y.viagem_id === x.id)
  }));
  await juntarEvento(viagens);
  return { viagens };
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
  const r = await c.query(`SELECT id, nome, destino, event_id, ${DT('inicio')}, ${DT('fim')} FROM viagens WHERE id = $1`, [id]);
  if (!r.rows.length) throw new Erro('Essa viagem já não existe.', 404);
  return r.rows[0];
}
function dentro(v, d) {
  if (!d || d < v.inicio || d > v.fim) throw new Erro('Esse dia não é desta viagem.');
}

/* ------------------------------ o evento ------------------------------ */
const idsDe = (l) => [...new Set((Array.isArray(l) ? l : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];

async function pessoasNoEvento(c, eventId, lista) {
  await c.query('DELETE FROM event_people WHERE event_id = $1', [eventId]);
  await c.query(`INSERT INTO event_people (event_id, person_id) SELECT $1, p.id FROM people p WHERE p.id = ANY($2::int[])
                 ON CONFLICT DO NOTHING`, [eventId, idsDe(lista)]);
}
/* Um evento de dia inteiro, da partida ao regresso, na area das viagens,
   marcado para juntar as despesas nas Financas e para ir para o Google. */
async function criarEvento(c, viagemId, pessoas) {
  const v = (await c.query(`SELECT nome, destino, ${DT('inicio')}, ${DT('fim')} FROM viagens WHERE id = $1`, [viagemId])).rows[0];
  const ctx = (await c.query("SELECT id FROM contexts WHERE name ILIKE 'viagens%' ORDER BY id LIMIT 1")).rows[0];
  const e = await inserir(c, 'events', {
    day: v.inicio, ends_on: v.fim > v.inicio ? v.fim : null, title: v.nome, location: v.destino,
    calendar: 'areas', context_id: ctx ? ctx.id : null, origin: 'real', sort: 0, financas: true, no_google: true
  });
  await pessoasNoEvento(c, e.id, pessoas);
  await c.query('UPDATE viagens SET event_id = $1, evento_dela = true WHERE id = $2', [e.id, viagemId]);
  return e.id;
}
/* Ligar a um evento que ja esta na Agenda: fica como esta, so passa a juntar
   as despesas. */
async function ligarEvento(c, viagemId, eventId) {
  const r = await c.query("UPDATE events SET financas = true WHERE id = $1 AND origin = 'real' RETURNING id", [eventId]);
  if (!r.rows.length) throw new Erro('Esse evento já não existe.', 404);
  const o = await c.query('SELECT nome FROM viagens WHERE event_id = $1 AND id <> $2', [eventId, viagemId]);
  if (o.rows.length) throw new Erro('Esse evento já é da viagem «' + o.rows[0].nome + '».', 409);
  await c.query('UPDATE viagens SET event_id = $1, evento_dela = false WHERE id = $2', [eventId, viagemId]);
  return eventId;
}
/* A viagem mudou: o evento acompanha so no que mudou. O nome e o local so
   seguem se ainda eram iguais, para nao apagar o que se escreveu no evento. */
async function acertarEvento(c, antes, depois, pessoas) {
  const e = (await c.query('SELECT title, location FROM events WHERE id = $1', [antes.event_id])).rows[0];
  if (!e) return null;
  const o = {};
  if (antes.inicio !== depois.inicio || antes.fim !== depois.fim) {
    o.day = depois.inicio; o.ends_on = depois.fim > depois.inicio ? depois.fim : null;
  }
  if (antes.nome !== depois.nome && e.title === antes.nome) o.title = depois.nome;
  if (antes.destino !== depois.destino && (e.location || null) === (antes.destino || null)) o.location = depois.destino;
  const ks = Object.keys(o);
  if (ks.length) {
    await c.query(`UPDATE events SET ${ks.map((k, n) => k + ' = $' + (n + 1)).join(', ')} WHERE id = $${ks.length + 1}`,
      ks.map((k) => o[k]).concat(antes.event_id));
  }
  if (pessoas) await pessoasNoEvento(c, antes.event_id, pessoas);
  return ks.length || pessoas ? antes.event_id : null;
}
/* O outro sentido: mexeu-se no evento, na Agenda. */
async function doEvento(eventId, antes) {
  await preparar();
  const e = (await query(`SELECT title, location, ${DT('day')}, ${DT('ends_on')} FROM events WHERE id = $1`, [eventId])).rows[0];
  const v = (await query('SELECT id, nome, destino FROM viagens WHERE event_id = $1', [eventId])).rows[0];
  if (!e || !v || !antes) return;
  const o = {};
  if (e.day !== antes.day || e.ends_on !== antes.ends_on) { o.inicio = e.day; o.fim = e.ends_on || e.day; }
  if (e.title !== antes.title && antes.title === v.nome) o.nome = e.title;
  if (e.location !== antes.location && (antes.location || null) === (v.destino || null)) o.destino = e.location;
  if (Object.keys(o).length) await mudar({ query }, 'viagens', v.id, o);
}
/* Depois de gravar: as copias no Google e a linha para a Agenda do ecra. Um
   Google em baixo nao impede de gravar a viagem. */
let linhaDoEvento = async () => null;
async function mostrarEvento(id) {
  if (!id) return {};
  let g;
  try { g = await google.espelhar(id); }
  catch (e) { g = { copiados: [], sem_licenca: [], falhas: [e.message] }; }
  return { evento: await linhaDoEvento(id), google: g };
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

function instalar(app, deps) {
  if (deps && deps.linhaDoEvento) linhaDoEvento = deps.linhaDoEvento;
  app.get('/api/viagens', rota('ler', async () => {}));

  const comEvento = (fn) => async (req) => {
    const r = await comTransacao((c) => fn(req, c));
    return Object.assign({ id: r.id }, await mostrarEvento(r.evento));
  };

  app.post('/api/viagens', rota('criar', comEvento(async (req, c) => {
    const b = req.body || {};
    const v = await criarViagem(c, b);
    if (b.modelo) {
      let n = 0;
      for (const [cat, titulo] of MODELO.reserva) await criarItem(c, v.id, { tipo: 'reserva', categoria: cat, titulo, ordem: n++ });
      for (const [cat, titulo] of MODELO.lista) await criarItem(c, v.id, { tipo: 'lista', categoria: cat, titulo, ordem: n++ });
    }
    const ev = Number(b.event_id) ? await ligarEvento(c, v.id, Number(b.event_id)) : await criarEvento(c, v.id, b.person_ids);
    return { id: v.id, evento: ev };
  })));

  app.post('/api/viagens/importar', rota('importar', comEvento(async (req, c) => {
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
    const ev = Number(b.event_id) ? await ligarEvento(c, v.id, Number(b.event_id)) : await criarEvento(c, v.id, b.person_ids);
    return { id: v.id, evento: ev };
  })));

  app.patch('/api/viagens/:id(\\d+)', rota('mudar', comEvento(async (req, c) => {
    const b = req.body || {};
    const v = await existe(c, Number(req.params.id));
    const o = ler(CAMPOS_V, b);
    if ((o.fim || v.fim) < (o.inicio || v.inicio)) throw new Erro('O regresso não pode ser antes da partida.');
    if (Object.keys(o).length) await mudar(c, 'viagens', v.id, o);
    let ev = null;
    if (v.event_id) {
      ev = await acertarEvento(c, v, Object.assign({}, v, o), b.person_ids !== undefined ? b.person_ids : null);
    } else if (Number(b.event_id)) ev = await ligarEvento(c, v.id, Number(b.event_id));
    else if (b.event_id === 'novo') ev = await criarEvento(c, v.id, b.person_ids);
    return { evento: ev };
  })));

  /* O evento que nasceu com a viagem sai com ela, a nao ser que ja tenha
     movimentos do banco: esses continuam a precisar dele. */
  app.delete('/api/viagens/:id(\\d+)', rota('apagar', async (req) => {
    const id = Number(req.params.id);
    const v = (await query('SELECT event_id, evento_dela FROM viagens WHERE id = $1', [id])).rows[0];
    if (!v) return {};
    await query('DELETE FROM viagens WHERE id = $1', [id]);
    if (!v.event_id || !v.evento_dela) return {};
    if ((await query('SELECT 1 FROM fin_movimentos WHERE event_id = $1 LIMIT 1', [v.event_id])).rows.length) return {};
    await google.apagarCopias(v.event_id).catch((e) => console.warn('[farol] copias Google:', e.message));
    await query('DELETE FROM events WHERE id = $1', [v.event_id]);
    return { evento_apagado: v.event_id };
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

  app.get('/api/viagens/:id(\\d+)/sugestoes', async (req, res) => {
    try {
      await preparar();
      const v = await existe({ query }, Number(req.params.id));
      res.json({ sugestoes: v.event_id ? await sugestoes(v) : [] });
    } catch (e) {
      if (e instanceof Erro) return res.status(e.codigo).json({ error: e.message });
      console.error('[farol] viagens (sugestoes):', e.message);
      res.status(500).json({ error: 'Não foi possível procurar os movimentos.' });
    }
  });
  /* So liga os que ainda nao sao de evento nenhum. Os «nao» nao voltam a ser sugeridos. */
  app.post('/api/viagens/:id(\\d+)/movimentos', rota('movimentos', (req) => comTransacao(async (c) => {
    const v = await existe(c, Number(req.params.id)), b = req.body || {};
    if (!v.event_id) throw new Erro('Põe primeiro a viagem no calendário.');
    const r = await c.query('UPDATE fin_movimentos SET event_id = $1 WHERE id = ANY($2::int[]) AND event_id IS NULL AND valor < 0 RETURNING id, valor::float AS valor, to_char(data,\'YYYY-MM-DD\') AS data', [v.event_id, idsDe(b.ligar)]);
    /* O movimento que paga uma reserva marca-a como paga: a despesa dela fica
       ligada a ele, para nao contar duas vezes nem continuar por pagar. */
    for (const m of r.rows.filter((x) => x.valor <= -50)) {
      const re = (await c.query(`SELECT * FROM viagem_itens WHERE viagem_id = $1 AND tipo = 'reserva' AND NOT pago AND valor = $2
                                  ORDER BY id LIMIT 1`, [v.id, -m.valor])).rows[0];
      if (!re) continue;
      await acertarDespesa(c, await mudar(c, 'viagem_itens', re.id, { pago: true }));
      await c.query('UPDATE viagem_itens SET dia = $1, movimento_id = $2 WHERE reserva_id = $3', [m.data, m.id, re.id]);
    }
    await c.query(`INSERT INTO viagem_mov_nao (viagem_id, movimento_id) SELECT $1, m.id FROM fin_movimentos m WHERE m.id = ANY($2::int[])
                   ON CONFLICT DO NOTHING`, [v.id, idsDe(b.nao)]);
    return { ligados: r.rows.length };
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

/* Chamado pelas Financas quando um movimento muda de evento (31 dez 2026):
   sair do evento de uma viagem fica registado como «nao e desta viagem»;
   entrar nele apaga esse registo. antes = [{id, event_id}]. */
async function eventoMudou(antes, novo) {
  try {
    await preparar();
    const novoId = Number(novo) || null;
    const sai = antes.filter((m) => m.event_id && m.event_id !== novoId);
    if (sai.length) {
      await query(`INSERT INTO viagem_mov_nao (viagem_id, movimento_id)
                   SELECT v.id, x.mid FROM unnest($1::int[], $2::int[]) AS x(mid, ev) JOIN viagens v ON v.event_id = x.ev
                   ON CONFLICT DO NOTHING`, [sai.map((m) => m.id), sai.map((m) => m.event_id)]);
    }
    if (novoId) {
      await query(`DELETE FROM viagem_mov_nao n USING viagens v
                    WHERE v.id = n.viagem_id AND v.event_id = $1 AND n.movimento_id = ANY($2::int[])`, [novoId, antes.map((m) => m.id)]);
    }
  } catch (e) { console.warn('[farol] viagens: evento do movimento', e.message); }
}

module.exports = { instalar, doEvento, eventoMudou, _teste: { avaliar, casar, catDaViagem } };
