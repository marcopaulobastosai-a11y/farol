/* Reembolso de despesas do Crédito Agrícola Serviços (25 dez 2026).
 *
 * As despesas de representação (e de serviço) que o Marco paga do seu
 * bolso - cartão ou conta pessoal - juntam-se no fim do mês: o Farol
 * preenche o formulário «Reembolso de Despesas pelo GAF» (modelo em
 * assets/, tirado do de abril de 2026, sem assinatura) com as despesas
 * desse mês, e a tarefa mensal leva o formulário e os talões por email.
 *
 * Que despesas entram: movimentos com repres_empresa_id = Crédito Agrícola,
 * de contas que não são da empresa (o cartão da empresa vai no extrato),
 * com data no mês e ainda não reembolsados. O valor é a parte do CA (numa
 * despesa dividida, a parte que ficou para o CA).
 */
const fs = require('fs');
const path = require('path');
const { query } = require('./db');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

const all = async (sql, p) => (await query(sql, p)).rows;
const H = 841.92;
const MODELO = path.join(__dirname, '..', 'assets', 'reembolso-ca-modelo.pdf');
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const cent = (x) => Math.round(Number(x || 0) * 100) / 100;
const eur = (v) => cent(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';

async function empresaCA() {
  const r = await all("SELECT id FROM fin_cc_pessoas WHERE tipo = 'empresa' AND nome ILIKE '%cr%dito agr%cola%' ORDER BY id LIMIT 1");
  return r[0] ? r[0].id : null;
}

/* O tipo de despesa no formulário, pela categoria do movimento. */
function tipoDe(cat) {
  const c = String(cat || '').toLowerCase();
  if (/lavage/.test(c)) return { grupo: 'viatura', tipo: 'Lavagem' };
  if (/portage|via verde/.test(c)) return { grupo: 'viatura', tipo: 'Portagens' };
  if (/estaciona/.test(c)) return { grupo: 'viatura', tipo: 'Estacionamento' };
  if (/combust|abastec/.test(c)) return { grupo: 'viatura', tipo: 'Combustível' };
  /* Só «Refeições em serviço» quando a categoria o diz; um jantar ou almoço
     pago pelo CA é despesa de representação. */
  if (/refei[cç][oõ]es? em servi/.test(c)) return { grupo: 'outras', tipo: 'Refeições em serviço' };
  return { grupo: 'outras', tipo: 'Despesas de representação' };
}

/* As despesas de representação do CA pagas do bolso. Três maneiras de as
   escolher: as de um mês (pela data do talão), uma lista de movimentos à
   escolha (podem ser de vários meses), ou todas as que ainda não foram
   apresentadas (a lista de onde se escolhe). */
async function despesas(filtro) {
  const emp = await empresaCA();
  if (!emp) return { empresa: null, movimentos: [], viatura: [], outras: [], total: 0, documentos: [] };
  const vals = [emp];
  let onde = '';
  if (filtro.ids) {
    vals.push(filtro.ids); onde = `AND m.id = ANY($2::int[])`;
  } else if (filtro.pendentes) {
    onde = `AND COALESCE(m.repres_estado, '') NOT IN ('apresentado', 'reembolsado')`;
  } else {
    vals.push(`${filtro.ano}-${String(filtro.mes).padStart(2, '0')}-01`);
    onde = `AND COALESCE(to_date(m.mes_ref || '-01', 'YYYY-MM-DD'), m.data) >= $2::date
            AND COALESCE(to_date(m.mes_ref || '-01', 'YYYY-MM-DD'), m.data) < ($2::date + interval '1 month')
            AND COALESCE(m.repres_estado, '') <> 'reembolsado'`;
  }
  const ms = await all(
    `SELECT m.id, to_char(m.data,'YYYY-MM-DD') AS data, COALESCE(m.mes_ref, to_char(m.data,'YYYY-MM')) AS mes_talao,
            COALESCE(m.titulo, m.descricao) AS nome, m.valor::float AS valor,
            m.repres_estado AS estado, m.expense_id, ct.nome AS conta, c.nome AS categoria,
            (SELECT -SUM(p.valor)::float FROM fin_mov_partes p WHERE p.movimento_id = m.id AND p.pessoa_id = m.repres_empresa_id) AS parte_ca,
            EXISTS (SELECT 1 FROM fin_mov_partes p WHERE p.movimento_id = m.id) AS dividido,
            (SELECT count(*)::int FROM item_documents i WHERE (i.tipo = 'movimento' AND i.item_id = m.id) OR (i.tipo = 'despesa' AND i.item_id = m.expense_id)) AS n_docs
       FROM fin_movimentos m
       JOIN fin_contas ct ON ct.id = m.conta_id
       LEFT JOIN fin_categorias c ON c.id = m.categoria_id
      WHERE m.repres_empresa_id = $1 AND m.valor < 0
        AND (ct.empresa_id IS NULL OR ct.empresa_id <> $1)
        ${onde}
      ORDER BY m.data, m.id`, vals);
  const linhas = { viatura: {}, outras: {} };
  ms.forEach((m) => {
    m.valor_ca = cent(m.dividido ? (m.parte_ca || 0) : -m.valor);
    const t = tipoDe(m.categoria);
    m.tipo = t.tipo; m.grupo = t.grupo;
    linhas[t.grupo][t.tipo] = cent((linhas[t.grupo][t.tipo] || 0) + m.valor_ca);
  });
  const lista = (o) => Object.keys(o).map((k) => ({ tipo: k, valor: o[k] })).filter((l) => l.valor > 0);
  const viatura = lista(linhas.viatura).slice(0, 4);
  const outras = lista(linhas.outras).slice(0, 6);
  const total = cent([...viatura, ...outras].reduce((t, l) => t + l.valor, 0));
  /* O mês do formulário: o dos talões; com talões de vários meses, «Out–Dez». */
  const meses = [...new Set(ms.map((m) => m.mes_talao))].sort();
  let ano = filtro.ano ? Number(filtro.ano) : null, mes = filtro.mes ? Number(filtro.mes) : null, mesTexto = null;
  if (!filtro.ano && meses.length) {
    const [a1, m1] = meses[0].split('-').map(Number); const [a2, m2] = meses[meses.length - 1].split('-').map(Number);
    ano = a2; mes = m2;
    if (meses.length > 1) mesTexto = MESES[m1 - 1].slice(0, 3) + (a1 !== a2 ? ' ' + a1 : '') + '–' + MESES[m2 - 1].slice(0, 3);
  }
  const ids = ms.map((m) => m.id);
  const exps = ms.map((m) => m.expense_id).filter(Boolean);
  const documentos = ids.length ? await all(
    `SELECT DISTINCT d.id, d.name FROM documents d JOIN item_documents i ON i.document_id = d.id
      WHERE (i.tipo = 'movimento' AND i.item_id = ANY($1::int[])) OR (i.tipo = 'despesa' AND i.item_id = ANY($2::int[]))
      ORDER BY d.id`, [ids, exps.length ? exps : [0]]) : [];
  return { empresa: emp, ano, mes, mes_texto: mesTexto, meses, movimentos: ms, viatura, outras, total, documentos };
}
const despesasDoMes = (ano, mes) => despesas({ ano, mes });

async function gerarPdf(d, quando) {
  const pdf = await PDFDocument.load(fs.readFileSync(MODELO));
  const pg = pdf.getPages()[0];
  const f = await pdf.embedFont(StandardFonts.Helvetica);
  const azul = rgb(0, 0, 1), teal = rgb(0, 0.5, 0.5), preto = rgb(0, 0, 0), branco = rgb(1, 1, 1);
  const caixa = (x0, y0, x1, y1, cheia) => pg.drawRectangle({ x: x0, y: H - y1, width: x1 - x0, height: y1 - y0,
    color: cheia ? teal : branco, borderColor: preto, borderWidth: 0.6 });
  const centro = (txt, x0, x1, y0, cor) => {
    const s = 8.4, w = f.widthOfTextAtSize(txt, s);
    pg.drawText(txt, { x: x0 + (x1 - x0 - w) / 2, y: H - y0 - 9, size: s, font: f, color: cor || azul });
  };
  caixa(96.5, 176, 170.5, 187.5); centro(d.mes_texto || (d.mes ? MESES[d.mes - 1] : ''), 96.5, 170.5, 176.5);
  caixa(198.5, 176, 263, 187.5); centro(d.ano ? String(d.ano) : '', 198.5, 263, 176.5);
  const linha = (y, l) => {
    caixa(68.5, y, 411, y + 11.5, !l); caixa(424, y, 506, y + 11.5, !l);
    if (l) { centro(l.tipo, 68.5, 411, y + 0.3); centro(eur(l.valor), 424, 506, y + 0.3); }
    else centro('(Seleccione)', 68.5, 411, y + 0.3, branco);
  };
  [235, 249, 263, 276.5].forEach((y, i) => linha(y, d.viatura[i]));
  [305.5, 319, 332, 346.5, 360.5, 374.5].forEach((y, i) => linha(y, d.outras[i]));
  caixa(424, 396, 506, 407.5); centro(eur(d.total), 424, 506, 396.3);
  /* A data em que se assina (a do colaborador); a da validação fica para
     quem valida. */
  if (quando) {
    const [a, m, dia] = quando.split('-');
    const pos = (txt, x0, x1) => centro(txt, x0, x1, 472.8, preto);
    pos(String(Number(dia)), 436, 466); pos(String(Number(m)), 478, 506); pos(a, 518, 548);
  }
  pdf.setTitle(`Reembolso de Despesas ${d.mes_texto || (d.mes ? MESES[d.mes - 1] : '')} ${d.ano || ''} - 1158 Marco Bastos`);
  return Buffer.from(await pdf.save());
}

/* ?ids=1,2,3 (os escolhidos), ?pendentes=1 (por apresentar) ou ?ano=&mes=. */
const lerFiltro = (q) => {
  if (q.ids) {
    const ids = String(q.ids).split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (!ids.length) { const e = new Error('Não escolheste despesas.'); e.status = 400; throw e; }
    return { ids };
  }
  if (q.pendentes) return { pendentes: true };
  const ano = Number(q.ano), mes = Number(q.mes);
  if (!(ano > 2000 && mes >= 1 && mes <= 12)) { const e = new Error('Escolhe as despesas (ids) ou o mês.'); e.status = 400; throw e; }
  return { ano, mes };
};
const nomeFicheiro = (d) => {
  const ym = d.ano && d.mes ? `${d.ano}.${String(d.mes).padStart(2, '0')}` : new Date().toISOString().slice(0, 7).replace('-', '.');
  return `${ym} Reembolso de Despesas - 1158 Marco Bastos.pdf`;
};

function instalar(app) {
  app.get('/api/financas/reembolso-ca', async (req, res) => {
    try { const d = await despesas(lerFiltro(req.query)); d.ficheiro = nomeFicheiro(d); res.json(d); }
    catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  });
  app.get('/api/financas/reembolso-ca/formulario.pdf', async (req, res) => {
    try {
      const d = await despesas(lerFiltro(req.query));
      const hoje = new Date().toISOString().slice(0, 10);
      const buf = await gerarPdf(d, /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.data || '')) ? String(req.query.data) : hoje);
      const nome = nomeFicheiro(d);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(nome)}"; filename*=UTF-8''${encodeURIComponent(nome)}`);
      res.send(buf);
    } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  });
}

module.exports = { instalar, despesas, despesasDoMes, gerarPdf };
