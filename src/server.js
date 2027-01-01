'use strict';
const path = require('path');
const express = require('express');
const { query, ensureSchema } = require('./db');
const auth = require('./auth');
const inbox = require('./inbox');
const tarefas = require('./tarefas');
const acessos = require('./acessos');

/* Hoje e hoje. O seed deixou uma data fixa nas settings (28 de agosto) e a app
   inteira acreditava nela: o cabecalho mentia e a Agenda mostrava o dia errado.
   Estas quatro linhas passam a mandar sobre o que la estiver guardado. */
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_PT = ['janeiro', 'fevereiro', 'mar\u00e7o', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_PT = ['Domingo', 'Segunda-feira', 'Ter\u00e7a-feira', 'Quarta-feira',
  'Quinta-feira', 'Sexta-feira', 'S\u00e1bado'];

function doisDigitos(n) { return (n < 10 ? '0' : '') + n; }

function semanaDoAno(d) {
  const alvo = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dia = alvo.getUTCDay() || 7;
  alvo.setUTCDate(alvo.getUTCDate() + 4 - dia);
  const ano = new Date(Date.UTC(alvo.getUTCFullYear(), 0, 1));
  return Math.ceil(((alvo - ano) / 86400000 + 1) / 7);
}

function hojeMeta() {
  const d = new Date();
  const iso = d.getFullYear() + '-' + doisDigitos(d.getMonth() + 1) + '-' + doisDigitos(d.getDate());
  const mes = MESES_PT[d.getMonth()];
  const seg = new Date(d); seg.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const dom = new Date(seg); dom.setDate(seg.getDate() + 6);
  const curto = (x) => x.getDate() + ' ' + MESES[x.getMonth()].slice(0, 3);
  return {
    today: iso,
    today_label: DIAS_PT[d.getDay()] + ', ' + d.getDate() + ' de ' + mes +
      ' de ' + d.getFullYear() + ' \u00b7 semana ' + semanaDoAno(d),
    month: iso.slice(0, 7),
    month_label: mes.charAt(0).toUpperCase() + mes.slice(1) + ' de ' + d.getFullYear(),
    week_label: curto(seg) + ' \u2013 ' + curto(dom)
  };
}

const app = express();
const PORT = process.env.PORT || 3000;

/* 5 MB: a importacao do TickTick manda as tarefas aos lotes, com notas e
   passos; o limite por omissao (100 KB) cortava os lotes a meio. */
/* A importacao de um programa de obras traz as fotos e as plantas dentro do
   ficheiro, e por isso tem um limite proprio, posto na rota (src/obras.js),
   ja depois da barreira do login. */
const corpoJson = express.json({ limit: '5mb' });
app.use((req, res, next) => (req.path === '/api/obras/importar' ? next() : corpoJson(req, res, next)));
auth.instalar(app);
/* Uma hora de cache queria dizer uma hora a ver a versao antiga depois de cada
   deploy - e ninguem se lembra de recarregar a pagina a forca. Com maxAge 0 o
   browser continua a guardar os ficheiros, mas pergunta antes de os usar: se
   nada mudou o servidor responde 304 e nao se transfere nada. */
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: 0, etag: true, lastModified: true }));

const all = async (sql, params) => (await query(sql, params)).rows;

app.get('/api/health', async (_req, res) => {
  try {
    const [{ n: pessoas }] = await all('SELECT count(*)::int AS n FROM people');
    const [{ n: eventos }] = await all('SELECT count(*)::int AS n FROM events');
    res.json({ ok: true, db: 'up', pessoas, eventos });
  } catch (err) {
    res.status(503).json({ ok: false, db: 'down', error: err.message });
  }
});

/* Os eventos que se repetem todos os anos. Grava-se uma linha so; a Agenda
   recebe uma copia por ano - o ano passado, este e o proximo - com o mesmo id,
   o ano em serie_ano e o dia gravado em dia_base (e fim_base), para a janela
   gravar sem deslocar a serie. A 29 de fevereiro, nos anos comuns, e a 28. */
function repetirAnuais(lista) {
  const ano = new Date().getFullYear();
  const fora = [];
  lista.forEach((e) => {
    if (e.repete !== 'anual' || !e.day) { fora.push(e); return; }
    const a0 = Number(e.day.slice(0, 4));
    const desloca = (d, a) => {
      if (!d) return d;
      const y = Number(d.slice(0, 4)) + (a - a0);
      const m = d.slice(5, 7), dd = d.slice(8, 10);
      const bissexto = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      return y + '-' + m + '-' + (m === '02' && dd === '29' && !bissexto ? '28' : dd);
    };
    for (let a = Math.max(a0, ano - 1); a <= Math.max(a0, ano + 1); a++) {
      fora.push(Object.assign({}, e, { day: desloca(e.day, a), ends_on: desloca(e.ends_on, a),
        serie_ano: a, dia_base: e.day, fim_base: e.ends_on }));
    }
  });
  return fora.sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : 0));
}

function aniversarios(pessoas) {
  const hoje = new Date();
  const fora = [];
  pessoas.forEach((p) => {
    const [a, m, d] = p.birth_on.split('-').map(Number);
    [hoje.getFullYear(), hoje.getFullYear() + 1].forEach((ano) => {
      /* Quem nasceu a 29 de fevereiro faz anos a 28 nos anos comuns. */
      const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
      const dia = (m === 2 && d === 29 && !bissexto) ? 28 : d;
      const idade = ano - a;
      if (idade < 1) return;
      fora.push({
        id: 'nasc-' + p.id + '-' + ano,
        day: ano + '-' + String(m).padStart(2, '0') + '-' + String(dia).padStart(2, '0'),
        at: null,
        title: 'Aniversário · ' + p.name,
        calendar: 'aniversarios',
        detail: 'faz ' + idade + (idade === 1 ? ' ano' : ' anos')
      });
    });
  });
  return fora;
}

app.get('/api/bootstrap', async (_req, res) => {
  try {
    const settingsRows = await all('SELECT key, value FROM settings');
    const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

    /* O arranque lia vinte e nove tabelas; vinte e uma delas eram da maqueta e
       vinham sempre vazias - o ecra pagava-as a cada carregamento. Ficam as
       que tem dados a serio, mais as duas que sao contas feitas na hora. */
    const [people, calendars, events, attention, tiles, documents, notes, nascimentos] =
      await Promise.all([
      all(`SELECT id, code, name, role, initials, color, note,
                  (avatar IS NOT NULL) AS tem_avatar
             FROM people WHERE active ORDER BY sort`),
      all('SELECT code, name, color FROM calendars ORDER BY sort'),
      all(`SELECT e.id, to_char(e.day,'YYYY-MM-DD') AS day, e.at, e.title, e.calendar, e.detail, e.context_id,
                  e.duration_min, to_char(e.ends_on,'YYYY-MM-DD') AS ends_on, e.location,
                  e.remind_min, e.tentative, e.repete, e.nao_util, e.financas,
                  /* A Agenda (4 out): de onde veio, se e so «ocupado» e em
                     que calendarios Google tem copia. */
                  e.origin, e.google_pessoa, e.ocupado, e.no_google, e.trabalho,
                  ARRAY(SELECT eg.person_id FROM event_google eg
                         WHERE eg.event_id = e.id ORDER BY eg.person_id) AS no_google_de,
                  ARRAY(SELECT eg.person_id FROM event_google eg
                         WHERE eg.event_id = e.id AND eg.convidado IS NOT NULL) AS no_trabalho_de,
                  /* Quem vai: a janela do evento marca-os, a linha mostra-os. */
                  ARRAY(SELECT ep.person_id FROM event_people ep
                         WHERE ep.event_id = e.id ORDER BY ep.person_id) AS pessoas,
                  /* Os papeis agarrados ao evento: a convocatoria, o mapa. */
                  COALESCE((SELECT json_agg(json_build_object('id', i.document_id, 'papel', i.papel)
                                            ORDER BY i.document_id)
                              FROM item_documents i
                             WHERE i.tipo = 'evento' AND i.item_id = e.id), '[]'::json) AS papeis
             FROM events e ORDER BY e.day, e.at NULLS FIRST, e.id`),
      all(`SELECT * FROM (
             SELECT 'tarefa' AS origem, t.id,
                    t.title AS title,
                    COALESCE(c.name, '') AS detail,
                    to_char(t.due_on,'YYYY-MM-DD') AS quando,
                    t.context_id
               FROM tasks t LEFT JOIN contexts c ON c.id = t.context_id
              WHERE t.origin = 'real' AND t.aprovado AND NOT t.done AND t.status <> 'cancelada'
                AND t.tipo <> 'nota'
                AND t.due_on IS NOT NULL
                AND t.due_on <= CURRENT_DATE + INTERVAL '30 days'
             UNION ALL
             SELECT 'pessoa', p.id,
                    CASE p.id_doc_tipo WHEN 'tr' THEN 'Título de residência'
                                       ELSE 'Cartão de Cidadão' END || ' · ' || p.name,
                    'documento de identificação',
                    to_char(p.id_doc_validade,'YYYY-MM-DD'),
                    NULL::int
               FROM people p
              WHERE p.active AND p.id_doc_validade IS NOT NULL
                AND p.id_doc_validade <= CURRENT_DATE + INTERVAL '60 days'
             UNION ALL
             /* O lembrete de um evento: entra aqui quando chega a hora de
                avisar (remind_min antes do inicio; num evento de dia inteiro
                conta a partir das 9h) e sai quando o dia passa. As horas do
                evento sao de Lisboa; o servidor pode estar noutro fuso. */
             SELECT 'evento', e.id,
                    e.title,
                    concat_ws(' · ', e.at, e.location),
                    to_char(r.dia,'YYYY-MM-DD'),
                    e.context_id
               FROM events e
               /* Num evento que se repete todos os anos conta o proximo. */
               CROSS JOIN LATERAL (SELECT CASE WHEN e.repete = 'anual' THEN
                        (e.day + make_interval(years => GREATEST(0,
                           date_part('year', (now() AT TIME ZONE 'Europe/Lisbon')::date)::int - date_part('year', e.day)::int
                           + CASE WHEN (e.day + make_interval(years => GREATEST(0,
                                   date_part('year', (now() AT TIME ZONE 'Europe/Lisbon')::date)::int - date_part('year', e.day)::int)))::date
                                   < (now() AT TIME ZONE 'Europe/Lisbon')::date THEN 1 ELSE 0 END)))::date
                        ELSE e.day END AS dia) r
              WHERE e.origin = 'real' AND e.remind_min IS NOT NULL
                AND r.dia >= (now() AT TIME ZONE 'Europe/Lisbon')::date
                AND r.dia + CASE WHEN e.at ~ '^[0-2][0-9]:[0-5][0-9]$' AND e.at < '24:00'
                                 THEN e.at::time ELSE time '09:00' END
                      - make_interval(mins => e.remind_min)
                    <= (now() AT TIME ZONE 'Europe/Lisbon')
             UNION ALL
             SELECT 'documento', d.id,
                    d.name,
                    COALESCE(d.entity, ''),
                    to_char(d.valid_on,'YYYY-MM-DD'),
                    d.context_id
               FROM documents d
              WHERE d.aprovado AND d.valid_on IS NOT NULL AND d.archived_at IS NULL
                AND d.valid_on <= CURRENT_DATE + INTERVAL '60 days'
           ) x ORDER BY quando, title`),
      all(`SELECT 'Por fazer' AS label,
                  (SELECT count(*) FROM tasks
                    WHERE origin = 'real' AND aprovado AND NOT done AND status <> 'cancelada'
                      AND tipo = 'tarefa')::text AS value,
                  'tarefas abertas' AS note, 'tarefas' AS goto
           UNION ALL
           SELECT 'Com prazo a 7 dias',
                  (SELECT count(*) FROM tasks
                    WHERE origin = 'real' AND aprovado AND NOT done AND status <> 'cancelada'
                      AND tipo = 'tarefa'
                      AND due_on IS NOT NULL
                      AND due_on <= CURRENT_DATE + INTERVAL '7 days')::text,
                  'incluindo o que ja passou', 'tarefas'
           UNION ALL
           /* O dinheiro que ainda tem de sair este mes: e a pergunta que se
              faz ao pequeno-almoco, e nao estava em lado nenhum. */
           SELECT 'A pagar este mês',
                  (SELECT count(*) FROM tasks
                    WHERE origin = 'real' AND aprovado AND NOT done AND status <> 'cancelada'
                      AND tipo = 'pagamento'
                      AND due_on IS NOT NULL
                      AND due_on < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month')::text,
                  /* O separador decimal do Postgres nao sabe portugues: o
                     ponto passa a virgula a mao. */
                  COALESCE((SELECT replace(to_char(sum(amount), 'FM999999990.00'), '.', ',') || ' €' FROM tasks
                             WHERE origin = 'real' AND aprovado AND NOT done AND status <> 'cancelada'
                               AND tipo = 'pagamento' AND amount IS NOT NULL
                               AND due_on IS NOT NULL
                               AND due_on < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'),
                           'incluindo o que ja passou'), 'tarefas'
           UNION ALL
           SELECT 'Projetos a andar',
                  (SELECT count(*) FROM projects
                    WHERE origin = 'real' AND status = 'ativo')::text,
                  'sem contar os planeados', 'projetos'
           UNION ALL
           SELECT 'Na caixa por triar',
                  (SELECT count(*) FROM inbox_items WHERE status = 'por_triar')::text,
                  'ficheiros a espera de decisao', 'inbox'`),
      all(`SELECT d.id, d.name, d.entity, d.person_id, d.kind, d.context_id,
                  d.status_label, d.status_level,
                  to_char(d.issued_on, 'YYYY-MM-DD') AS issued_on,
                  to_char(d.valid_on,  'YYYY-MM-DD') AS valid_on,
                  d.valid_until, (d.read_at IS NOT NULL) AS lido,
                  to_char(d.archived_at AT TIME ZONE 'Europe/Lisbon', 'YYYY-MM-DD') AS arquivado_em,
                  d.contab_estado,
                  to_char(d.contab_impresso_em, 'YYYY-MM-DD') AS contab_impresso_em,
                  to_char(d.contab_entregue_em, 'YYYY-MM-DD') AS contab_entregue_em,
                  (SELECT l.inbox_id FROM inbox_links l
                    WHERE l.target_type = 'documento' AND l.target_id = d.id
                    ORDER BY l.inbox_id DESC LIMIT 1) AS inbox_id,
                  ARRAY(SELECT l.inbox_id FROM inbox_links l
                         WHERE l.target_type = 'documento' AND l.target_id = d.id
                         ORDER BY l.inbox_id) AS ficheiros,
                  /* As tarefas a que o papel ja esta agarrado: o seletor da
                     prova de um pagamento avisa quando o documento ja serviu
                     outro. */
                  COALESCE((SELECT json_agg(json_build_object(
                                     'task_id', t.id, 'title', t.title, 'tipo', t.tipo,
                                     'papel', td.papel,
                                     'paid_on', to_char(t.paid_on, 'YYYY-MM-DD'))
                                   ORDER BY t.paid_on DESC NULLS LAST, t.id DESC)
                              FROM task_documents td JOIN tasks t ON t.id = td.task_id
                             WHERE td.document_id = d.id), '[]'::json) AS tarefas
             FROM documents d
            WHERE d.aprovado
            ORDER BY d.sort, d.id DESC`),
      all('SELECT slug, body FROM notes'),
      all(`SELECT id, name, to_char(birth_on,'YYYY-MM-DD') AS birth_on
             FROM people WHERE active AND birth_on IS NOT NULL`)
    ]);

    /* Os aniversarios nao se escrevem na Agenda: saem da data de nascimento,
       este ano e o proximo, para a Agenda de dezembro ja ver janeiro. */
    const series = repetirAnuais(events);
    events.length = 0;
    events.push(...series);
    const anos = aniversarios(nascimentos);
    if (anos.length) {
      calendars.push({ code: 'aniversarios', name: 'Aniversários', color: 'var(--c4)' });
      events.push(...anos);
      events.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    }

    res.json({
      meta: { ...settings, ...hojeMeta() },
      people, calendars, events, attention, tiles, documents,
      notes: Object.fromEntries(notes.map((n) => [n.slug, n.body]))
    });
  } catch (err) {
    console.error('[farol] /api/bootstrap:', err.message);
    res.status(500).json({ error: 'Não foi possível ler a base de dados.' });
  }
});

app.patch('/api/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'id inválido' });
  if (typeof req.body.done !== 'boolean') return res.status(400).json({ error: 'done tem de ser booleano' });
  try {
    const rows = await all(
      'UPDATE tasks SET done = $1, updated_at = now() WHERE id = $2 RETURNING id, scope, title, tag, tag_level, done',
      [req.body.done, id]
    );
    if (!rows.length) return res.status(404).json({ error: 'tarefa não encontrada' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[farol] PATCH /api/tasks:', err.message);
    res.status(500).json({ error: 'Não foi possível gravar.' });
  }
});


/* ------------------------------------------------------------------ *
 * Gestão de tarefas — pessoas, projetos e tarefas reais (origin='real')
 * ------------------------------------------------------------------ */

const CORES = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'];
const KINDS = ['adulto', 'crianca', 'familiar', 'animal'];
const PAPEIS = ['responsavel', 'participante', 'informado'];

function slug(text) {
  return String(text || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'pessoa';
}
function iniciais(nome) {
  const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '—';
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}
const limpar = (v) => (v === undefined || v === '' ? null : v);

async function codigoLivre(base) {
  let code = base, n = 1;
  /* eslint-disable no-await-in-loop */
  while ((await all('SELECT 1 FROM people WHERE code = $1', [code])).length) {
    n += 1; code = base + '-' + n;
  }
  return code;
}

async function carregarGestao() {
  const [people, projects, members, tasks, contextos, contagens] = await Promise.all([
    all(`SELECT id, code, name, full_name, role, kind, initials, color, can_own_tasks, active, note,
                circulo, cuidados, preferencias
           FROM people WHERE origin = 'real' ORDER BY sort, id`),
    all(`SELECT id, name, description, area, context_id, depends_on_id, status,
                tipo, parent_id,
                to_char(started_on,'YYYY-MM-DD') AS started_on,
                to_char(target_on,'YYYY-MM-DD') AS target_on,
                to_char(closed_on,'YYYY-MM-DD') AS closed_on, sort
           FROM projects WHERE origin = 'real' ORDER BY sort, id`),
    all(`SELECT pm.project_id, pm.person_id, pm.member_role
           FROM project_members pm
           JOIN projects p ON p.id = pm.project_id
          WHERE p.origin = 'real'`),
    /* As tarefas vem do modulo proprio: abertas mais as fechadas ha pouco,
       com passos, etiquetas e repeticao. */
    tarefas.tarefasParaGestao(),
    /* As areas vao junto: e delas que os ecras de gestao precisam para
       mostrar onde cada coisa vive, e poupa-se um pedido. */
    all(`SELECT c.id, c.slug, c.name, c.parent_id, c.active, c.color, p.name AS parent_name
           FROM contexts c LEFT JOIN contexts p ON p.id = c.parent_id
          ORDER BY COALESCE(p.sort, c.sort), COALESCE(p.id, c.id), c.parent_id NULLS FIRST, c.sort, c.id`),
    /* Quantas tarefas tem cada projeto ao certo. Sem isto, a lista so podia
       contar as que o /api/gestao traz — as abertas e as fechadas ha duas
       semanas — e uma percentagem feita com essas mente por defeito, cada vez
       mais com o tempo. Uma consulta agregada chega, e e barata. */
    all(`SELECT project_id,
                count(*)::int AS total,
                count(*) FILTER (WHERE status = 'concluida')::int AS feitas,
                count(*) FILTER (WHERE status <> 'concluida'
                                   AND due_on IS NOT NULL
                                   AND due_on < CURRENT_DATE)::int AS atrasadas
           FROM tasks
          WHERE origin = 'real' AND aprovado AND project_id IS NOT NULL AND status <> 'cancelada'
          GROUP BY project_id`)
  ]);
  projects.forEach((p) => {
    p.members = members.filter((m) => m.project_id === p.id)
      .map((m) => ({ person_id: m.person_id, member_role: m.member_role }));
    const c = contagens.filter((x) => x.project_id === p.id)[0];
    p.contagem = {
      total: c ? c.total : 0,
      feitas: c ? c.feitas : 0,
      abertas: c ? c.total - c.feitas : 0,
      atrasadas: c ? c.atrasadas : 0
    };
  });
  return { people, projects, tasks, contextos };
}

app.get('/api/gestao', async (_req, res) => {
  try {
    res.json(await carregarGestao());
  } catch (err) {
    console.error('[farol] GET /api/gestao:', err.message);
    res.status(500).json({ error: 'Não foi possível ler a base de dados.' });
  }
});

app.post('/api/gestao/pessoas', async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (!name) return res.status(400).json({ error: 'O nome é obrigatório.' });
  const kind = KINDS.includes(b.kind) ? b.kind : 'adulto';
  try {
    const code = await codigoLivre(slug(name));
    const n = (await all("SELECT count(*)::int AS n FROM people WHERE origin = 'real'"))[0].n;
    const rows = await all(
      `INSERT INTO people (code, name, full_name, role, kind, initials, color, can_own_tasks, note, sort, origin)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'real')
       RETURNING id, code, name, full_name, role, kind, initials, color, can_own_tasks, active, note`,
      [code, name, limpar(b.full_name), limpar(b.role), kind,
       b.initials || iniciais(b.full_name || name), b.color || CORES[n % CORES.length],
       b.can_own_tasks !== false && kind !== 'animal', limpar(b.note), n + 1]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('[farol] POST /api/gestao/pessoas:', err.message);
    res.status(500).json({ error: 'Não foi possível gravar a pessoa.' });
  }
});

app.patch('/api/gestao/pessoas/:id', async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const campos = [], valores = [];
  ['name', 'full_name', 'role', 'kind', 'initials', 'color', 'note'].forEach((c) => {
    if (b[c] !== undefined) { campos.push(c + ' = $' + (campos.length + 1)); valores.push(limpar(b[c])); }
  });
  ['can_own_tasks', 'active'].forEach((c) => {
    if (typeof b[c] === 'boolean') { campos.push(c + ' = $' + (campos.length + 1)); valores.push(b[c]); }
  });
  if (!campos.length) return res.status(400).json({ error: 'Nada para alterar.' });
  try {
    valores.push(id);
    const rows = await all(
      `UPDATE people SET ${campos.join(', ')} WHERE id = $${valores.length} AND origin = 'real'
       RETURNING id, code, name, full_name, role, kind, initials, color, can_own_tasks, active, note`, valores);
    if (!rows.length) return res.status(404).json({ error: 'Pessoa não encontrada.' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[farol] PATCH pessoa:', err.message);
    res.status(500).json({ error: 'Não foi possível gravar.' });
  }
});

async function gravarMembros(projectId, members) {
  await query('DELETE FROM project_members WHERE project_id = $1', [projectId]);
  for (const m of members || []) {
    const papel = PAPEIS.includes(m.member_role) ? m.member_role : 'participante';
    await query(
      `INSERT INTO project_members (project_id, person_id, member_role) VALUES ($1,$2,$3)
       ON CONFLICT (project_id, person_id) DO UPDATE SET member_role = EXCLUDED.member_role`,
      [projectId, Number(m.person_id), papel]);
  }
}

const TIPOS_PROJETO = ['programa', 'projeto'];

/* As tres regras que fazem os niveis serem exactamente tres:
 *   1. um programa nunca tem pai;
 *   2. um projeto so pode pender de um programa;
 *   3. uma tarefa nunca pende de um programa (garantido no tarefas.js).
 * Da 1 e da 2 sai de graca a impossibilidade de um ciclo: o pai tem de ser um
 * programa, e um programa nao tem pai. Nao e preciso andar a subir a arvore. */
async function validarHierarquia(id, tipo, parentId) {
  if (tipo === 'programa') {
    if (parentId) return 'Um programa nao pende de nada: e o nivel de cima.';
    return null;
  }
  if (!parentId) return null;
  if (id && Number(parentId) === Number(id)) return 'Um projeto nao pode pender de si proprio.';
  const pai = (await all('SELECT tipo FROM projects WHERE id = $1', [Number(parentId)]))[0];
  if (!pai) return 'O programa indicado nao existe.';
  if (pai.tipo !== 'programa') {
    return 'Um projeto so pode pertencer a um programa \u2014 nao a outro projeto.';
  }
  return null;
}

app.post('/api/gestao/projetos', async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (!name) return res.status(400).json({ error: 'O nome do projeto é obrigatório.' });
  try {
    const tipo = TIPOS_PROJETO.includes(b.tipo) ? b.tipo : 'projeto';
    /* Valida-se o que foi pedido, nao o que sobrou depois de o limpar: deixar
       cair o pai de um programa em silencio e a app a fingir que percebeu. */
    const parentId = limpar(b.parent_id);
    const mal = await validarHierarquia(null, tipo, parentId);
    if (mal) return res.status(400).json({ error: mal });
    const n = (await all("SELECT count(*)::int AS n FROM projects WHERE origin = 'real'"))[0].n;
    const rows = await all(
      `INSERT INTO projects (name, description, area, context_id, depends_on_id, status,
                             started_on, target_on, sort, origin, progress, tipo, parent_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'real',0,$10,$11)
       RETURNING id, name, description, area, context_id, depends_on_id, status, tipo, parent_id,
                 to_char(started_on,'YYYY-MM-DD') AS started_on, to_char(target_on,'YYYY-MM-DD') AS target_on`,
      [name, limpar(b.description), limpar(b.area), limpar(b.context_id), limpar(b.depends_on_id),
       b.status || 'ativo', limpar(b.started_on), limpar(b.target_on), n + 1, tipo, parentId]);
    await gravarMembros(rows[0].id, b.members);
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('[farol] POST projeto:', err.message);
    res.status(500).json({ error: 'Não foi possível gravar o projeto.' });
  }
});

app.patch('/api/gestao/projetos/:id', async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const campos = [], valores = [];
  ['name', 'description', 'area', 'context_id', 'depends_on_id', 'status',
   'started_on', 'target_on', 'closed_on', 'parent_id'].forEach((c) => {
    if (b[c] !== undefined) { campos.push(c + ' = $' + (campos.length + 1)); valores.push(limpar(b[c])); }
  });
  try {
    /* Mudar de tipo e mudar de pai sao a mesma decisao vista de dois lados, e
       por isso validam-se juntos, contra o que a linha vai ficar a ser e nao
       contra o que era. */
    const atual = (await all('SELECT tipo, parent_id FROM projects WHERE id = $1', [id]))[0];
    if (!atual) return res.status(404).json({ error: 'Projeto nao encontrado.' });
    let tipo = atual.tipo;
    if (b.tipo !== undefined) {
      if (!TIPOS_PROJETO.includes(b.tipo)) return res.status(400).json({ error: 'Tipo invalido.' });
      tipo = b.tipo;
      campos.push('tipo = $' + (campos.length + 1));
      valores.push(tipo);
    }
    const parentId = b.parent_id !== undefined ? limpar(b.parent_id) : atual.parent_id;
    /* Um programa com projetos agarrados nao pode passar a projeto: os filhos
       ficariam a pender de um projeto, que e o nivel que nao existe. */
    if (tipo === 'projeto' && atual.tipo === 'programa') {
      const n = (await all(
        "SELECT count(*)::int AS n FROM projects WHERE parent_id = $1 AND origin = 'real'", [id]))[0].n;
      if (n) {
        return res.status(400).json({
          error: n === 1
            ? 'Este programa tem 1 projeto agarrado. Tira-o primeiro.'
            : 'Este programa tem ' + n + ' projetos agarrados. Tira-os primeiro.' });
      }
    }
    const mal = await validarHierarquia(id, tipo, parentId);
    if (mal) return res.status(400).json({ error: mal });
    /* Passar a programa deixa cair o pai: um programa nao pende de nada. */
    if (tipo === 'programa' && parentId && b.parent_id === undefined) {
      campos.push('parent_id = $' + (campos.length + 1));
      valores.push(null);
    }
    if (campos.length) {
      valores.push(id);
      const rows = await all(
        `UPDATE projects SET ${campos.join(', ')} WHERE id = $${valores.length} AND origin = 'real' RETURNING id`, valores);
      if (!rows.length) return res.status(404).json({ error: 'Projeto não encontrado.' });
    }
    if (Array.isArray(b.members)) await gravarMembros(id, b.members);
    res.json({ ok: true });
  } catch (err) {
    console.error('[farol] PATCH projeto:', err.message);
    res.status(500).json({ error: 'Não foi possível gravar.' });
  }
});

/* Um projeto visto por dentro. A lista do /api/gestao chega para os cartões,
   mas a página de um projeto precisa do que lhe está agarrado nas outras
   tabelas — e das tarefas todas, inclusive as já fechadas: sem elas a barra
   de progresso mente, porque o /api/gestao só traz as fechadas há pouco. */
app.get('/api/gestao/projetos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Projeto inválido.' });
  try {
    const rows = await all(
      `SELECT id, name, description, area, context_id, depends_on_id, status, sort, tipo, parent_id,
              to_char(started_on,'YYYY-MM-DD') AS started_on,
              to_char(target_on,'YYYY-MM-DD')  AS target_on,
              to_char(closed_on,'YYYY-MM-DD')  AS closed_on
         FROM projects WHERE id = $1 AND origin = 'real'`, [id]);
    if (!rows.length) return res.status(404).json({ error: 'Projeto não encontrado.' });
    const projeto = rows[0];

    /* Um programa nao tem trabalho proprio: o que se mostra nele e a soma do
       que esta nos projetos dele. Somam-se as tarefas, nunca as percentagens —
       a media de percentagens daria a um projeto de duas tarefas o mesmo peso
       que a um de vinte. */
    const filhos = projeto.tipo === 'programa'
      ? await all(
        `SELECT id, name, description, context_id, status, sort,
                to_char(started_on,'YYYY-MM-DD') AS started_on,
                to_char(target_on,'YYYY-MM-DD')  AS target_on,
                to_char(closed_on,'YYYY-MM-DD')  AS closed_on
           FROM projects WHERE parent_id = $1 AND origin = 'real' ORDER BY sort, id`, [id])
      : [];
    const alvos = projeto.tipo === 'programa' ? filhos.map((f) => f.id) : [id];

    const [membros, tarefas_, documentos, despesas, dependentes, pai, movimentos] = await Promise.all([
      all('SELECT person_id, member_role FROM project_members WHERE project_id = $1', [id]),
      alvos.length ? all(
        `SELECT t.id, t.title, t.status, t.tipo, t.priority, t.owner_id, t.done, t.tags, t.project_id,
                  to_char(t.due_on,'YYYY-MM-DD') AS due_on,
                  to_char(t.completed_at,'YYYY-MM-DD') AS completed_on
             FROM tasks t
            WHERE t.project_id = ANY($1::int[]) AND t.origin = 'real' AND t.aprovado
            ORDER BY (t.due_on IS NULL), t.due_on, t.sort_order, t.id`, [alvos]) : [],
      alvos.length ? all(
        `SELECT id, name, entity, kind, aprovado, project_id,
                  to_char(valid_on,'YYYY-MM-DD')  AS valid_on,
                  to_char(issued_on,'YYYY-MM-DD') AS issued_on
             FROM documents WHERE project_id = ANY($1::int[])
            ORDER BY COALESCE(issued_on, valid_on) DESC NULLS LAST, id DESC`, [alvos]) : [],
      alvos.length ? all(
        `SELECT id, description, amount::float8 AS amount, merchant, category, person_id, project_id,
                  to_char(spent_on,'YYYY-MM-DD') AS spent_on
             FROM expenses WHERE project_id = ANY($1::int[])
            ORDER BY spent_on DESC, id DESC`, [alvos]) : [],
      all(`SELECT id, name, status FROM projects
            WHERE depends_on_id = $1 AND origin = 'real' ORDER BY sort, id`, [id]),
      projeto.parent_id
        ? all('SELECT id, name, status FROM projects WHERE id = $1', [projeto.parent_id])
        : [],
      /* Os movimentos do banco postos neste projeto (o que entrou e o que
         saiu). Sem as Finanças instaladas, nao ha nenhum. */
      alvos.length ? all(
        `SELECT m.id, to_char(m.data,'YYYY-MM-DD') AS data, m.descricao, m.valor::float8 AS valor, m.project_id,
                c.nome AS conta, k.nome AS categoria, k.natureza
           FROM fin_movimentos m JOIN fin_contas c ON c.id = m.conta_id
           LEFT JOIN fin_categorias k ON k.id = m.categoria_id
          WHERE m.project_id = ANY($1::int[])
          ORDER BY m.data DESC, m.id DESC`, [alvos]).catch(() => []) : []
    ]);
    projeto.members = membros.map((m) => ({ person_id: m.person_id, member_role: m.member_role }));
    filhos.forEach((f) => {
      const suas = tarefas_.filter((t) => t.project_id === f.id && t.status !== 'cancelada');
      f.tarefas = suas.length;
      f.feitas = suas.filter((t) => t.status === 'concluida').length;
    });
    res.json({
      projeto, tarefas: tarefas_, documentos, despesas, dependentes,
      filhos, pai: pai[0] || null, movimentos
    });
  } catch (err) {
    console.error('[farol] GET projeto:', err.message);
    res.status(500).json({ error: 'Não foi possível ler o projeto.' });
  }
});

/* A ordem é do Marco, não da base de dados: grava-se a lista inteira de uma
   vez porque arrastar uma linha mexe na posição de todas as outras. */
app.post('/api/gestao/projetos/ordem', async (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length || ids.some((x) => !Number.isInteger(x))) {
    return res.status(400).json({ error: 'Ordem inválida.' });
  }
  try {
    for (let i = 0; i < ids.length; i += 1) {
      await query("UPDATE projects SET sort = $1 WHERE id = $2 AND origin = 'real'", [i + 1, ids[i]]);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[farol] ordem projetos:', err.message);
    res.status(500).json({ error: 'Não foi possível gravar a ordem.' });
  }
});

/* Apagar um projeto não apaga o trabalho: as tarefas, os documentos e as
   despesas ficam, só deixam de ter projeto (ON DELETE SET NULL). Quem apaga
   fica a saber quanto é que isso afectou. */
app.delete('/api/gestao/projetos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Projeto inválido.' });
  try {
    const antes = (await all(
      `SELECT (SELECT count(*)::int FROM tasks     WHERE project_id = $1) AS tarefas,
              (SELECT count(*)::int FROM documents WHERE project_id = $1) AS documentos,
              (SELECT count(*)::int FROM expenses  WHERE project_id = $1) AS despesas,
              (SELECT count(*)::int FROM projects  WHERE parent_id  = $1
                                                     AND origin = 'real') AS projetos`, [id]))[0];
    const rows = await all("DELETE FROM projects WHERE id = $1 AND origin = 'real' RETURNING id", [id]);
    if (!rows.length) return res.status(404).json({ error: 'Projeto não encontrado.' });
    res.json({ ok: true, soltos: antes });
  } catch (err) {
    console.error('[farol] DELETE projeto:', err.message);
    res.status(500).json({ error: 'Não foi possível apagar o projeto.' });
  }
});

/* ---------------------------------------------------------------------------
 * EVENTOS DE UMA AREA
 *
 * O que a area tem marcado no calendario: uma vistoria, uma reuniao, uma
 * entrega. Sao eventos como os outros - aparecem no Hoje e na Agenda - so que
 * sabem de que area sao.
 * ------------------------------------------------------------------------- */

const DIA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{2}:\d{2}$/;

/* O que um evento sabe alem do dia e da hora. Devolve so os campos que
   vieram no pedido, ja validados, ou um erro para mostrar. */
const EV_MAX_DURACAO = 60 * 24 * 14;   // duas semanas, em minutos
const EV_MAX_LEMBRETE = 60 * 24 * 60;  // dois meses antes
function extrasDoEvento(b) {
  const out = [];
  const inteiro = (v, max, nome) => {
    if (v === null || v === '' || v === undefined) return { v: null };
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > max) return { erro: nome };
    return { v: n };
  };
  if (b.duration_min !== undefined) {
    const r = inteiro(b.duration_min, EV_MAX_DURACAO, 'A duração não está bem escrita.');
    if (r.erro) return { erro: r.erro };
    out.push(['duration_min', r.v || null]);
  }
  if (b.ends_on !== undefined) {
    const d = String(b.ends_on || '').trim().slice(0, 10);
    if (d && !DIA_ISO.test(d)) return { erro: 'O último dia não está bem escrito.' };
    if (d && b.day && d < String(b.day).slice(0, 10)) return { erro: 'O último dia é antes do primeiro.' };
    out.push(['ends_on', d && d !== String(b.day || '').slice(0, 10) ? d : null]);
  }
  if (b.location !== undefined) {
    const l = String(b.location || '').trim().slice(0, 500);
    out.push(['location', l || null]);
  }
  if (b.remind_min !== undefined) {
    const r = inteiro(b.remind_min, EV_MAX_LEMBRETE, 'O lembrete não está bem escrito.');
    if (r.erro) return { erro: r.erro };
    out.push(['remind_min', r.v]);
  }
  if (b.tentative !== undefined) out.push(['tentative', Boolean(b.tentative)]);
  /* Pôr uma copia no calendario Google de quem vai (google.espelhar). */
  if (b.no_google !== undefined) out.push(['no_google', Boolean(b.no_google)]);
  /* Ir tambem ao calendario do trabalho; null = conforme a area. */
  if (b.trabalho !== undefined) out.push(['trabalho', b.trabalho === null ? null : Boolean(b.trabalho)]);
  /* Todos os anos no mesmo dia - os aniversarios de quem nao e da casa. */
  if (b.repete !== undefined) out.push(['repete', b.repete === 'anual' ? 'anual' : null]);
  /* Feriado: dia nao util, pintado na Agenda como o fim de semana. */
  if (b.nao_util !== undefined) out.push(['nao_util', Boolean(b.nao_util)]);
  /* Juntar nas Financas as despesas e receitas deste evento. */
  if (b.financas !== undefined) out.push(['financas', Boolean(b.financas)]);
  return { campos: out };
}

/* O Google de quem vai fica igual ao evento. Um Google em baixo nao impede
   de gravar no Farol: a janela diz o que nao foi. */
async function espelharSemRebentar(id) {
  try { return await google.espelhar(id); }
  catch (err) {
    console.warn('[farol] copias Google:', err.message);
    return { copiados: [], sem_licenca: [], falhas: [err.message] };
  }
}

/* Quem vai ao evento: a lista inteira substitui a que la estava. */
async function pessoasDoEvento(id, lista) {
  const ids = [...new Set((Array.isArray(lista) ? lista : [])
    .map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  await query('DELETE FROM event_people WHERE event_id = $1', [id]);
  if (ids.length) {
    await query(
      `INSERT INTO event_people (event_id, person_id)
       SELECT $1, p.id FROM people p WHERE p.id = ANY($2::int[])
       ON CONFLICT DO NOTHING`, [id, ids]);
  }
}

/* O evento como o /api/bootstrap o manda, para o ecra o por na lista sem
   ter de reler tudo. */
async function linhaDoEvento(id) {
  return (await all(
    `SELECT e.id, to_char(e.day,'YYYY-MM-DD') AS day, e.at, e.title, e.calendar, e.detail, e.context_id,
            e.duration_min, to_char(e.ends_on,'YYYY-MM-DD') AS ends_on, e.location,
            e.remind_min, e.tentative, e.repete, e.nao_util, e.financas,
            e.origin, e.google_pessoa, e.ocupado, e.no_google, e.trabalho,
            ARRAY(SELECT eg.person_id FROM event_google eg
                   WHERE eg.event_id = e.id ORDER BY eg.person_id) AS no_google_de,
                  ARRAY(SELECT eg.person_id FROM event_google eg
                         WHERE eg.event_id = e.id AND eg.convidado IS NOT NULL) AS no_trabalho_de,
            ARRAY(SELECT ep.person_id FROM event_people ep
                   WHERE ep.event_id = e.id ORDER BY ep.person_id) AS pessoas,
            COALESCE((SELECT json_agg(json_build_object('id', i.document_id, 'papel', i.papel)
                                      ORDER BY i.document_id)
                        FROM item_documents i
                       WHERE i.tipo = 'evento' AND i.item_id = e.id), '[]'::json) AS papeis
       FROM events e WHERE e.id = $1`, [id]))[0] || null;
}

const viagens = require('./viagens');

app.post('/api/gestao/eventos', async (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const day = String(b.day || '').trim();
  if (!title) return res.status(400).json({ error: 'O evento tem de ter uma descrição.' });
  if (!DIA_ISO.test(day)) return res.status(400).json({ error: 'O evento tem de ter uma data.' });
  const at = String(b.at || '').trim();
  if (at && !HORA.test(at)) return res.status(400).json({ error: 'A hora não está bem escrita.' });
  const ex = extrasDoEvento(b);
  if (ex.erro) return res.status(400).json({ error: ex.erro });
  try {
    const cols = ['day', 'at', 'title', 'calendar', 'detail', 'context_id', 'origin', 'sort'];
    const vals = [day, limpar(at), title, 'areas', limpar(String(b.detail || '').trim()),
      limpar(b.context_id), 'real', 0];
    ex.campos.forEach(([c, v]) => { cols.push(c); vals.push(v); });
    const rows = await all(
      `INSERT INTO events (${cols.join(', ')})
       VALUES (${vals.map((_, k) => '$' + (k + 1)).join(', ')}) RETURNING id`, vals);
    const id = rows[0].id;
    if (b.person_ids !== undefined) await pessoasDoEvento(id, b.person_ids);
    const g = await espelharSemRebentar(id);
    const linha = await linhaDoEvento(id);
    linha.google = g;
    res.status(201).json(linha);
  } catch (err) {
    console.error('[farol] POST evento:', err.message);
    res.status(500).json({ error: 'Não foi possível guardar o evento.' });
  }
});

/* Corrigir um evento: titulo, dia, hora, nota, area, duracao, local,
   lembrete e quem vai. Ate 26 set um evento so se corrigia apagando-o e
   voltando a catalogar o ficheiro.
   «De quem» (person_id, o botao Pessoa da caixa): num evento com uma pessoa
   so troca-se; num evento com varias, a escolhida junta-se as que la estao,
   para nao se perder a boleia de quem acompanha. A janela do evento manda a
   lista inteira (person_ids), que substitui. */
app.patch('/api/gestao/eventos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'id inválido' });
  const b = req.body || {};
  const campos = [], valores = [];
  const por = (c, v) => { campos.push(c + ' = $' + (campos.length + 1)); valores.push(v); };
  if (b.title !== undefined) {
    const t = String(b.title || '').trim();
    if (!t) return res.status(400).json({ error: 'O evento tem de ter uma descrição.' });
    por('title', t);
  }
  if (b.day !== undefined) {
    const d = String(b.day || '').trim().slice(0, 10);
    if (!DIA_ISO.test(d)) return res.status(400).json({ error: 'O evento tem de ter uma data.' });
    por('day', d);
  }
  if (b.at !== undefined) {
    const h = String(b.at || '').trim().slice(0, 5);
    if (h && !HORA.test(h)) return res.status(400).json({ error: 'A hora não está bem escrita.' });
    por('at', h || null);
  }
  if (b.detail !== undefined) por('detail', limpar(String(b.detail || '').trim()));
  if (b.context_id !== undefined) por('context_id', limpar(b.context_id));
  const ex = extrasDoEvento(b);
  if (ex.erro) return res.status(400).json({ error: ex.erro });
  ex.campos.forEach(([c, v]) => por(c, v));
  try {
    const antes = (await all(`SELECT title, location, to_char(day,'YYYY-MM-DD') AS day, to_char(ends_on,'YYYY-MM-DD') AS ends_on
                                FROM events WHERE id = $1`, [id]))[0];
    if (campos.length) {
      valores.push(id);
      const rows = await all(
        `UPDATE events SET ${campos.join(', ')} WHERE id = $${valores.length} AND origin = 'real' RETURNING id`,
        valores);
      if (!rows.length) return res.status(404).json({ error: 'Evento não encontrado.' });
    }
    if (b.person_ids !== undefined) {
      await pessoasDoEvento(id, b.person_ids);
    } else if (b.person_id !== undefined) {
      const pid = b.person_id === null || b.person_id === '' || b.person_id === '-' ? null : Number(b.person_id);
      const [{ n }] = await all('SELECT count(*)::int AS n FROM event_people WHERE event_id = $1', [id]);
      if (n <= 1) await query('DELETE FROM event_people WHERE event_id = $1', [id]);
      if (pid) {
        await query('INSERT INTO event_people (event_id, person_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
          [id, pid]);
      }
    }
    /* Se e o evento de uma viagem, as datas dela acompanham. */
    await viagens.doEvento(id, antes).catch((err) => console.warn('[farol] viagem do evento:', err.message));
    const g = await espelharSemRebentar(id);
    res.json({ ok: true, id, google: g, evento: await linhaDoEvento(id) });
  } catch (err) {
    console.error('[farol] PATCH evento:', err.message);
    res.status(500).json({ error: 'Não foi possível gravar o evento.' });
  }
});

app.delete('/api/gestao/eventos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'id inválido' });
  try {
    /* As copias no Google saem primeiro: depois de apagar o evento ja nao
       se sabe onde estavam. */
    await google.apagarCopias(id).catch((err) => console.warn('[farol] copias Google:', err.message));
    const rows = await all("DELETE FROM events WHERE id = $1 AND origin = 'real' RETURNING id", [id]);
    if (!rows.length) return res.status(404).json({ error: 'Evento não encontrado.' });
    res.json({ ok: true });
  } catch (err) {
    console.error('[farol] DELETE evento:', err.message);
    res.status(500).json({ error: 'Não foi possível apagar o evento.' });
  }
});

tarefas.instalar(app, {
  carregarGestao,
  quem: (req) => { const x = auth.sessao(req); return x ? (x.nome || x.email) : null; },
  ehAdmin: (req) => { if (!auth.ativa()) return true; const x = auth.sessao(req); return Boolean(x && acessos.ehAdmin(x.email)); }
});

inbox.instalar(app);

/* A despesa que se divide com alguem, no Splitwise. */
require('./splitwise').instalar(app, {
  ehAdmin: (req) => { if (!auth.ativa()) return true; const x = auth.sessao(req); return Boolean(x && acessos.ehAdmin(x.email)); }
});

/* Financas e Patrimonio: contas, movimentos, orcamentos, contas correntes. */
const financas = require('./financas');
require('./reembolso-ca').instalar(app);
financas.instalar(app);
/* Open Banking (Enable Banking): o Farol le sozinho os movimentos do banco. */
const banco = require('./banco');
banco.instalar(app, { financas });
const automacoes = require('./automacoes');
automacoes.instalar(app);
const t212 = require('./t212');
t212.instalar(app, { financas });

/* O calendario Google de cada pessoa da casa, na Agenda do Farol. */
const google = require('./google');
google.instalar(app);

/* A Familia por sub-areas: o cofre de cada pessoa e os sonhos da casa. */
const familia = require('./familia');
familia.instalar(app, {
  sessao: (req) => auth.sessao(req),
  authAtiva: () => auth.ativa(),
  ehAdmin: (email) => acessos.ehAdmin(email)
});

/* A papelada que se espera de cada empresa (e do sitio onde ele trabalha). */
require('./papelada').instalar(app);
/* A pesquisa global: a caixa do menu e a pagina «Pesquisa». */
require('./pesquisa').instalar(app);
require('./relatorios').instalar(app);
/* A revisao da semana: quando cada semana foi fechada (fase 6 do menu novo). */
require('./revisao').instalar(app);
/* A captura universal: o + parte uma frase em cartoes (fase 5 do menu novo). */
require('./captar').instalar(app);
/* O stock de emergencia: Casa > Emergencia (19 nov 2026). */
require('./emergencia').instalar(app, { tarefas });
/* Os presentes: Transversal > Presentes (23 nov 2026), em vez da Gift List. */
require('./presentes').instalar(app, { tarefas });
/* Curiosidades: Transversal > Curiosidades (12 dez 2026), links e sitios para ver mais tarde. */
require('./curiosidades').instalar(app);
/* Viagens: Viagens e lazer > Viagens (25 dez 2026), roteiro, reservas, despesas e listas. */
viagens.instalar(app, { linhaDoEvento });

// Entrada do OneDrive: o rasto da rotina que esvazia a pasta 00_Entrada.
require('./onedrive').instalar(app, { tarefas });
/* As tarefas agendadas do Claude: Transversal > Tarefas do Claude (3 dez 2026). */
require('./rotinas').instalar(app);
// As obras: material, contactos, quem faz o que, e o manual e a apresentacao.
require('./obras').instalar(app);
/* Comprovativos da Cupula a pedido, a partir das Tarefas do Claude (5 dez 2026). */
require('./comprovativos').instalar(app);
/* Notificacoes push (26 out 2026): src/notificacoes.js. */
const notificacoes = require('./notificacoes');
notificacoes.instalar(app);

/* Mandar os papeis de um pagamento a quem se paga, pelo Gmail. */
require('./emails').instalar(app, {
  ehAdmin: (req) => { if (!auth.ativa()) return true; const x = auth.sessao(req); return Boolean(x && acessos.ehAdmin(x.email)); }
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

(async () => {
  try {
    await ensureSchema();
    /* Nada entra sozinho na base de dados: a app mostra o que la esta, e o
       que la esta foi alguem que o poe. */
    console.log('[farol] base de dados pronta.');
    /* Os calendarios ligados relem-se sozinhos, a partir de agora. */
    await google.arrancar();
    await financas.preparar();
    banco.arrancar().catch((err) => console.error('[farol] banco:', err.message));
    t212.arrancar().catch((err) => console.error('[farol] t212:', err.message));
    await familia.preparar().catch((err) => console.error('[farol] familia:', err.message));
    notificacoes.arrancar();
  } catch (err) {
    console.error('[farol] arranque sem base de dados:', err.message);
  }
  app.listen(PORT, () => console.log(
    `[farol] a servir na porta ${PORT}` +
    (auth.ativa()
      ? ` · login Google activo (${auth.permitidos.length} conta(s) autorizada(s))`
      : ' · SEM autenticação — falta GOOGLE_CLIENT_ID ou SESSION_SECRET') +
  (inbox.bucketPronto() ? ' \u00b7 inbox com bucket' : ' \u00b7 inbox SEM bucket')));
})();
