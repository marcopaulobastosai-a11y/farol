'use strict';
/**
 * Farol - Obras: o que um projeto de obra precisa a mais do que os outros.
 *
 * Uma obra e um projeto como os outros (programa > projeto > tarefa), mas
 * quem a faz nao e gente da casa: e o empreiteiro, o eletricista, o
 * carpinteiro. Por isso o «responsavel na obra» e os «intervenientes» de uma
 * tarefa sao texto livre e nao pessoas do agregado - o dono da tarefa no Farol
 * continua a ser quem a acompanha.
 *
 * Cada projeto ganha tambem uma lista de material e uma lista de contactos
 * (os do programa valem para todos os projetos dele), uma fase e uma ordem.
 *
 * Daqui saem ainda os dois ficheiros que se levam para fora do Farol: o
 * manual em PDF, com indice, e a apresentacao em PowerPoint. Os dois sao
 * feitos na hora, com o que estiver na base nesse momento.
 *
 * Os dados entram pela aplicacao - a mao, ou de uma vez por um ficheiro JSON
 * (POST /api/obras/importar). Nada de real vive neste repositorio.
 */
const express = require('express');
const { pool, query } = require('./db');

const all = async (sql, params) => (await query(sql, params)).rows;
const limpar = (v) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s : null;
};
const ESTADOS_MATERIAL = ['por_comprar', 'por_orcamentar', 'encomendado', 'comprado', 'na_obra',
  'por_trazer', 'trazido', 'por_fazer', 'por_confirmar', 'feito'];
/* Os estados em que ja nao ha nada a fazer com a linha. */
const MATERIAL_PRONTO = ['comprado', 'na_obra', 'trazido', 'feito'];
const PRIORIDADES = ['essencial', 'importante', 'pode_esperar'];
const ROTULO_PRIORIDADE = { essencial: 'Essencial', importante: 'Importante', pode_esperar: 'Pode esperar' };
const CAMPOS_MATERIAL = ['nome', 'quantidade', 'quem', 'estado', 'notas', 'lista', 'divisao', 'categoria',
  'prioridade', 'medidas', 'preco'];
/* «1.096,74 €», «1096.74» e «1096» sao o mesmo preco; o que nao se perceber fica vazio. */
function precoDe(v) {
  let s = String(v === undefined || v === null ? '' : v).replace(/[^0-9.,]/g, '');
  if (!s) return null;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) && n < 1e8 ? Math.round(n * 100) / 100 : null;
}
function valorMaterial(c, v) {
  if (c === 'estado') return ESTADOS_MATERIAL.includes(v) ? v : 'por_comprar';
  if (c === 'prioridade') return PRIORIDADES.includes(v) ? v : null;
  if (c === 'preco') return precoDe(v);
  return limpar(v);
}
const TIPOS_FOTO = ['foto', 'planta', 'simulacao'];
const MIMES_FOTO = ['image/jpeg', 'image/png'];
const MAX_FOTO = 3 * 1024 * 1024;
const ROTULO_MATERIAL = {
  por_comprar: 'Por comprar', por_orcamentar: 'Por orçamentar', encomendado: 'Encomendado',
  comprado: 'Comprado', na_obra: 'Na obra', por_trazer: 'Por trazer', trazido: 'Trazido',
  por_fazer: 'Por fazer', por_confirmar: 'Por confirmar', feito: 'Feito'
};

/* ---------------------------------------------------------------------------
 * LER
 * ------------------------------------------------------------------------- */

/* Tudo o que as obras acrescentam a um projeto. Para um programa, junta o que
   esta nos projetos dele: e o que o manual e a apresentacao precisam. */
async function ler(id) {
  const pr = (await all(
    `SELECT id, name, description, tipo, parent_id, status, fase, ordem_txt
       FROM projects WHERE id = $1 AND origin = 'real'`, [id]))[0];
  if (!pr) return null;
  const filhos = pr.tipo === 'programa'
    ? await all(
      `SELECT id, name, description, status, fase, ordem_txt
         FROM projects WHERE parent_id = $1 AND origin = 'real' ORDER BY sort, id`, [id])
    : [];
  const alvos = pr.tipo === 'programa' ? filhos.map((f) => f.id) : [id];
  /* Os contactos do programa valem para os projetos dele. */
  const donosContactos = [id].concat(pr.tipo === 'programa' ? alvos : (pr.parent_id ? [pr.parent_id] : []));
  const [materiais, contactos, tarefas, fotos] = await Promise.all([
    alvos.length ? all(
      `SELECT id, project_id, ${CAMPOS_MATERIAL.join(', ')}
         FROM project_materiais WHERE project_id = ANY($1::int[]) ORDER BY sort, id`, [alvos]) : [],
    all(
      `SELECT id, project_id, nome, papel, telefone, email, notas
         FROM project_contactos WHERE project_id = ANY($1::int[]) ORDER BY sort, id`, [donosContactos]),
    alvos.length ? all(
      `SELECT id, project_id, title, notes, status, executor, intervenientes
         FROM tasks
        WHERE project_id = ANY($1::int[]) AND origin = 'real' AND aprovado
          AND parent_id IS NULL AND status <> 'cancelada'
        ORDER BY sort_order, id`, [alvos]) : [],
    /* As fotos sem os bytes: a lista e leve, a imagem pede-se a parte. */
    all(
      `SELECT id, project_id, legenda, tipo, mime, largura, altura
         FROM project_fotos WHERE project_id = ANY($1::int[]) ORDER BY sort, id`,
      [[id].concat(pr.tipo === 'programa' ? alvos : [])])
  ]);
  return { projeto: pr, filhos, materiais, contactos, tarefas, fotos };
}

/* ---------------------------------------------------------------------------
 * O QUE VAI PARA OS FICHEIROS
 * ------------------------------------------------------------------------- */

/* Do que esta na base para a forma que o manual e a apresentacao leem: uma
   lista de obras, cada uma com o seu material e as suas tarefas. Um projeto
   sozinho e um programa de uma obra so. */
function montar(d, filtro) {
  const f = filtro || {};
  const pr = d.projeto;
  const linhas = pr.tipo === 'programa' ? d.filhos : [pr];
  const pessoa = limpar(f.pessoa);
  let obras = linhas.map((o) => ({
    id: o.id, nome: o.name, descricao: o.description || '', fase: o.fase || '', ordem: o.ordem_txt || '',
    materiais: d.materiais.filter((m) => m.project_id === o.id),
    fotos: d.fotos.filter((x) => x.project_id === o.id),
    tarefas: d.tarefas.filter((t) => t.project_id === o.id)
      .filter((t) => !pessoa || (t.executor || '') === pessoa)
      .map((t) => ({
        titulo: t.title, notas: t.notes || '', feita: t.status === 'concluida',
        executor: t.executor || '', intervenientes: t.intervenientes || ''
      }))
  }));
  if (limpar(f.fase)) obras = obras.filter((o) => o.fase === f.fase);
  if (pessoa) obras = obras.filter((o) => o.tarefas.length);
  /* As fases pela ordem em que aparecem: e a ordem que o Marco lhes deu. */
  const fases = [];
  obras.forEach((o) => { if (fases.indexOf(o.fase) < 0) fases.push(o.fase); });
  return {
    titulo: pr.name, descricao: pr.description || '', programa: pr.tipo === 'programa',
    pessoa, obras, fases, contactos: d.contactos,
    /* As fotos do proprio programa (as plantas gerais) vao a frente. */
    fotos: pr.tipo === 'programa' ? d.fotos.filter((x) => x.project_id === pr.id) : [],
    feito: new Date().toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })
  };
}

/* Os bytes das fotos que vao para o ficheiro, de uma vez. */
async function carregarFotos(m) {
  const todas = m.fotos.concat.apply(m.fotos, m.obras.map((o) => o.fotos));
  if (!todas.length) return;
  const linhas = await all('SELECT id, dados FROM project_fotos WHERE id = ANY($1::int[])', [todas.map((x) => x.id)]);
  const por = new Map(linhas.map((l) => [l.id, l.dados]));
  todas.forEach((x) => { x.dados = por.get(x.id) || null; });
}
const nomeMaterial = (x) => (x.divisao ? x.divisao + ': ' : '') + x.nome;
const ROTULO_FOTO = { foto: 'Foto', planta: 'Planta', simulacao: 'Simulação' };
const legendaDe = (x) => [ROTULO_FOTO[x.tipo] || 'Foto', x.legenda].filter(Boolean).join(': ');

function responsaveis(m) {
  const conta = new Map();
  m.obras.forEach((o) => o.tarefas.forEach((t) => {
    const k = t.executor || 'Sem responsável';
    conta.set(k, (conta.get(k) || 0) + 1);
  }));
  return Array.from(conta.entries()).sort((a, b) => b[1] - a[1]);
}

/* ---------------------------------------------------------------------------
 * O MANUAL EM PDF
 * ------------------------------------------------------------------------- */

/* A Helvetica do PDF so conhece o cp1252. O que nao couber troca-se por algo
   legivel, em vez de partir o ficheiro a meio. */
const TROCAS = { '\u2033': '"', '\u2032': "'", '\u2265': '>=', '\u2264': '<=', '\u2192': '->',
  '\u203a': '>', '\u2039': '<', '\u00a0': ' ', '\u2009': ' ', '\u202f': ' ', '\u2212': '-', '\u2011': '-' };
const CP1252 = '\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178';
function limpo(s) {
  let out = '';
  for (const ch of String(s == null ? '' : s)) {
    if (TROCAS[ch] !== undefined) { out += TROCAS[ch]; continue; }
    const c = ch.codePointAt(0);
    if (c === 10) { out += '\n'; continue; }
    if ((c >= 32 && c < 127) || (c >= 160 && c <= 255) || CP1252.indexOf(ch) >= 0) out += ch;
    else if (c === 9) out += ' ';
    else out += '?';
  }
  return out;
}

async function manualPdf(m) {
  const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
  const doc = await PDFDocument.create();
  const F = await doc.embedFont(StandardFonts.Helvetica);
  const B = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, ME = 48, MD = 48, MT = 56, MB = 56, LARG = W - ME - MD;
  const TINTA = rgb(0.08, 0.13, 0.24), CINZA = rgb(0.36, 0.39, 0.47), LINHA = rgb(0.89, 0.88, 0.85);
  const FUNDO = rgb(0.96, 0.96, 0.95), AMBAR = rgb(0.95, 0.76, 0.48);
  let pag = null, y = 0;
  const indice = [];

  const nova = () => { pag = doc.addPage([W, H]); y = H - MT; };
  const cabe = (alt) => { if (y - alt < MB) nova(); };
  const partir = (txt, fonte, corpo, max) => {
    const out = [];
    limpo(txt).split('\n').forEach((par) => {
      let atual = '';
      par.split(/\s+/).filter(Boolean).forEach((p) => {
        const t = atual ? atual + ' ' + p : p;
        if (fonte.widthOfTextAtSize(t, corpo) <= max) { atual = t; return; }
        if (atual) out.push(atual);
        atual = p;
        while (fonte.widthOfTextAtSize(atual, corpo) > max && atual.length > 1) {
          let n = atual.length;
          while (n > 1 && fonte.widthOfTextAtSize(atual.slice(0, n), corpo) > max) n -= 1;
          out.push(atual.slice(0, n));
          atual = atual.slice(n);
        }
      });
      out.push(atual);
    });
    return out.length ? out : [''];
  };
  const texto = (txt, o) => {
    const op = Object.assign({ fonte: F, corpo: 10.5, cor: TINTA, x: ME, larg: LARG, entre: 1.4, depois: 6 }, o || {});
    partir(txt, op.fonte, op.corpo, op.larg).forEach((l) => {
      cabe(op.corpo * op.entre);
      y -= op.corpo * op.entre;
      pag.drawText(l, { x: op.x, y: y + op.corpo * 0.3, size: op.corpo, font: op.fonte, color: op.cor });
    });
    y -= op.depois;
  };
  const titulo = (txt, nv) => {
    const nivel = nv || 1;
    const corpo = nivel === 1 ? 20 : nivel === 2 ? 15 : 12;
    if (nivel === 1) nova(); else cabe(corpo * 3.2);
    if (nivel <= 2) indice.push({ txt, nivel, pagina: doc.getPageCount() });
    y -= nivel === 1 ? 0 : 8;
    texto(txt, { fonte: B, corpo, depois: nivel === 3 ? 3 : 8 });
  };
  /* Uma tabela que parte pelas paginas e repete o cabecalho. `caixas` diz que
     colunas sao um quadrado de «feito» em vez de texto. */
  const tabela = (cab, linhas, larguras, caixas) => {
    const corpo = 9, pad = 5, xs = [];
    let x = ME;
    larguras.forEach((w) => { xs.push(x); x += w * LARG; });
    const desenhar = (cels, negrito, fundo) => {
      const partes = cels.map((c, i) => (caixas && caixas[i] && !negrito)
        ? [''] : partir(c, negrito ? B : F, corpo, larguras[i] * LARG - 2 * pad));
      const alt = Math.max.apply(null, partes.map((p) => p.length)) * corpo * 1.3 + 2 * pad;
      if (y - alt < MB) { nova(); if (!negrito) desenhar(cab, true, true); }
      if (fundo) pag.drawRectangle({ x: ME, y: y - alt, width: LARG, height: alt, color: FUNDO });
      partes.forEach((ls, i) => {
        if (caixas && caixas[i] && !negrito) {
          const s = 9, cx = xs[i] + pad, cy = y - pad - s;
          pag.drawRectangle({ x: cx, y: cy, width: s, height: s, borderColor: CINZA, borderWidth: 0.8,
            color: cels[i] ? TINTA : undefined });
          return;
        }
        ls.forEach((l, k) => pag.drawText(l, {
          x: xs[i] + pad, y: y - pad - corpo * (1 + k * 1.3) + 1.5, size: corpo,
          font: negrito ? B : F, color: negrito ? CINZA : TINTA }));
      });
      y -= alt;
      pag.drawLine({ start: { x: ME, y }, end: { x: ME + LARG, y }, thickness: 0.5, color: LINHA });
    };
    cabe(60);
    desenhar(cab, true, true);
    linhas.forEach((l) => desenhar(l, false, false));
    y -= 10;
  };
  /* As fotos em duas colunas, cada uma com a sua legenda por baixo. Uma
     imagem que nao se consiga ler salta-se, em vez de partir o manual. */
  const fotos = async (lista) => {
    const prontas = [];
    for (const x of lista) {
      if (!x.dados) continue;
      try {
        const img = x.mime === 'image/png' ? await doc.embedPng(x.dados) : await doc.embedJpg(x.dados);
        prontas.push({ img, legenda: legendaDe(x) });
      } catch (_e) { /* imagem ilegivel */ }
    }
    const entre = 14, lw = (LARG - entre) / 2, maxAlt = 250;
    for (let i = 0; i < prontas.length; i += 2) {
      const par = prontas.slice(i, i + 2).map((p) => {
        const esc = Math.min(lw / p.img.width, maxAlt / p.img.height);
        return { p, w: p.img.width * esc, h: p.img.height * esc, linhas: partir(p.legenda, F, 8.5, lw) };
      });
      const alt = Math.max.apply(null, par.map((c) => c.h + 6 + c.linhas.length * 11)) + 10;
      cabe(alt);
      par.forEach((c, j) => {
        const x = ME + j * (lw + entre);
        pag.drawImage(c.p.img, { x, y: y - c.h, width: c.w, height: c.h });
        c.linhas.forEach((l, q) => pag.drawText(l, { x, y: y - c.h - 12 - q * 11, size: 8.5, font: F, color: CINZA }));
      });
      y -= alt;
    }
  };
  const contactoDe = (nome) => m.contactos.find((c) =>
    c.nome && nome && (nome.toLowerCase().indexOf(c.nome.toLowerCase()) === 0
      || c.nome.toLowerCase().indexOf(nome.toLowerCase().split(' (')[0]) === 0));

  /* ---- capa ---- */
  nova();
  pag.drawRectangle({ x: 0, y: 0, width: W, height: H, color: TINTA });
  pag.drawRectangle({ x: ME, y: H - 330, width: 64, height: 5, color: AMBAR });
  let yc = H - 380;
  partir(m.titulo, B, 30, LARG).forEach((l) => {
    pag.drawText(l, { x: ME, y: yc, size: 30, font: B, color: rgb(1, 1, 1) }); yc -= 38;
  });
  pag.drawText(limpo(m.lista ? m.lista.nome : m.pessoa ? 'Trabalhos de ' + m.pessoa : 'Manual de obra'),
    { x: ME, y: yc - 6, size: 14, font: F, color: AMBAR });
  yc -= 44;
  partir(m.descricao, F, 11, LARG * 0.8).slice(0, 6).forEach((l) => {
    pag.drawText(l, { x: ME, y: yc, size: 11, font: F, color: rgb(0.9, 0.92, 0.95) }); yc -= 16;
  });
  pag.drawText(limpo('Farol · ' + m.feito), { x: ME, y: MB, size: 10, font: F, color: rgb(0.56, 0.6, 0.7) });

  const rodape = () => doc.getPages().forEach((p, i) => {
    if (!i) return;
    p.drawText(limpo(m.titulo), { x: ME, y: 30, size: 8, font: F, color: CINZA });
    const num = String(i + 1);
    p.drawText(num, { x: W - MD - F.widthOfTextAtSize(num, 8), y: 30, size: 8, font: F, color: CINZA });
  });

  /* ---- so uma lista (a do carpinteiro, a de compras): sem indice nem obras ---- */
  if (m.lista) {
    titulo(m.lista.nome);
    texto(m.lista.linhas.length + (m.lista.linhas.length === 1 ? ' linha.' : ' linhas.'), { cor: CINZA });
    const divisoes = [];
    m.lista.linhas.forEach((x) => { if (divisoes.indexOf(x.divisao || '') < 0) divisoes.push(x.divisao || ''); });
    const medidas = m.lista.linhas.some((x) => x.medidas);
    divisoes.forEach((dv) => {
      titulo(dv || 'Sem divisão', 3);
      tabela(['Feito', 'O quê', medidas ? 'Medidas' : 'Quantidade', medidas ? 'Estado' : 'Prioridade', 'Notas'],
        m.lista.linhas.filter((x) => (x.divisao || '') === dv).map((x) => [
          MATERIAL_PRONTO.includes(x.estado), x.nome, (medidas ? x.medidas : x.quantidade) || '',
          (medidas ? ROTULO_MATERIAL[x.estado] : ROTULO_PRIORIDADE[x.prioridade]) || '', x.notas || '']),
        [0.07, 0.28, 0.2, 0.14, 0.31], [true]);
    });
    rodape();
    doc.setTitle(limpo(m.lista.nome));
    return Buffer.from(await doc.save());
  }

  /* ---- indice: a pagina fica reservada e escreve-se no fim ---- */
  const pagIndice = doc.addPage([W, H]);

  /* ---- 1. resumo ---- */
  titulo('Resumo');
  texto((m.programa ? m.obras.length + ' obras' : 'Uma obra')
    + (m.fases.filter(Boolean).length > 1 ? ' em ' + m.fases.filter(Boolean).length + ' fases' : '')
    + ', ' + m.obras.reduce((s, o) => s + o.tarefas.length, 0) + ' tarefas.', { cor: CINZA });
  tabela(['Obra', 'Fase', 'Ordem', 'Tarefas'],
    m.obras.map((o) => [o.nome, o.fase, o.ordem,
      o.tarefas.filter((t) => t.feita).length + ' de ' + o.tarefas.length]),
    [0.44, 0.16, 0.26, 0.14]);
  titulo('Quem faz o quê', 3);
  tabela(['Responsável na obra', 'Tarefas'], responsaveis(m).map((r) => [r[0], String(r[1])]), [0.7, 0.3]);
  if (m.fotos.length) { cabe(320); titulo('Plantas e fotos gerais', 2); await fotos(m.fotos); }

  /* ---- uma seccao por fase, uma subseccao por obra ---- */
  for (const fase of m.fases) {
    titulo(fase || 'Obras');
    for (const o of m.obras.filter((x) => x.fase === fase)) {
      titulo(o.nome, 2);
      if (o.ordem) texto('Ordem: ' + o.ordem, { cor: CINZA, corpo: 9.5 });
      if (o.descricao) { titulo('O que é para fazer', 3); texto(o.descricao); }
      if (o.fotos.length) { cabe(300); titulo('Fotos e plantas', 3); await fotos(o.fotos); }
      if (o.materiais.length) {
        titulo('Lista de material', 3);
        tabela(['Material', 'Quantidade', 'Quem indica', 'Estado'],
          o.materiais.map((x) => [nomeMaterial(x), x.quantidade || '', x.quem || '', ROTULO_MATERIAL[x.estado] || x.estado || '']),
          [0.4, 0.2, 0.22, 0.18]);
      }
      const nomes = [];
      o.tarefas.forEach((t) => [t.executor].concat((t.intervenientes || '').split(';'))
        .map((s) => s.trim()).filter(Boolean).forEach((s) => { if (nomes.indexOf(s) < 0) nomes.push(s); }));
      if (nomes.length) {
        titulo('Pessoas a contactar', 3);
        tabela(['Nome', 'Papel', 'Telefone'], nomes.map((nome) => {
          const c = contactoDe(nome);
          return [nome, (c && c.papel) || '', (c && c.telefone) || ''];
        }), [0.42, 0.33, 0.25]);
      }
      if (o.tarefas.length) {
        titulo('Checklist', 3);
        tabela(['Feito', 'Tarefa', 'Responsável na obra', 'Intervenientes', 'Notas'],
          o.tarefas.map((t) => [t.feita, t.titulo, t.executor, t.intervenientes, t.notas]),
          [0.07, 0.38, 0.17, 0.19, 0.19], [true]);
      }
    }
  }

  /* ---- listas completas ---- */
  const todoMaterial = [];
  m.obras.forEach((o) => o.materiais.forEach((x) => todoMaterial.push(
    [o.nome, nomeMaterial(x), x.quantidade || '', ROTULO_MATERIAL[x.estado] || x.estado || ''])));
  if (todoMaterial.length) {
    titulo('Lista de material completa');
    tabela(['Obra', 'Material', 'Quantidade', 'Estado'], todoMaterial, [0.3, 0.36, 0.18, 0.16]);
  }
  if (m.contactos.length) {
    titulo('Contactos');
    tabela(['Nome', 'Papel', 'Telefone', 'Email'],
      m.contactos.map((c) => [c.nome, c.papel || '', c.telefone || '', c.email || '']), [0.28, 0.3, 0.2, 0.22]);
  }
  titulo('Checklist geral, por responsável');
  responsaveis(m).forEach((r) => {
    titulo(r[0] + ' · ' + r[1] + (r[1] === 1 ? ' tarefa' : ' tarefas'), 3);
    const ls = [];
    m.obras.forEach((o) => o.tarefas.filter((t) => (t.executor || 'Sem responsável') === r[0])
      .forEach((t) => ls.push([t.feita, o.nome, t.titulo, t.intervenientes])));
    tabela(['Feito', 'Obra', 'Tarefa', 'Intervenientes'], ls, [0.07, 0.27, 0.44, 0.22], [true]);
  });

  /* ---- o indice, agora que se sabe em que pagina ficou cada coisa ---- */
  let yi = H - MT - 20;
  pagIndice.drawText(limpo('Índice'), { x: ME, y: yi, size: 20, font: B, color: TINTA });
  yi -= 34;
  indice.forEach((e) => {
    if (yi < MB) return;
    const corpo = e.nivel === 1 ? 11.5 : 10, fonte = e.nivel === 1 ? B : F, x = ME + (e.nivel === 1 ? 0 : 16);
    const t = partir(e.txt, fonte, corpo, LARG - 60)[0];
    pagIndice.drawText(t, { x, y: yi, size: corpo, font: fonte, color: TINTA });
    const num = String(e.pagina);
    pagIndice.drawText(num, { x: ME + LARG - F.widthOfTextAtSize(num, corpo), y: yi, size: corpo, font: F, color: CINZA });
    yi -= e.nivel === 1 ? 20 : 16;
  });

  /* ---- rodape em todas as paginas menos a capa ---- */
  rodape();
  doc.setTitle(limpo(m.titulo));
  return Buffer.from(await doc.save());
}

/* ---------------------------------------------------------------------------
 * A APRESENTACAO
 * ------------------------------------------------------------------------- */

/* O tema das apresentacoes da casa: titulos em Cambria, texto em Calibri,
   verde-azulado e carvalho. */
async function apresentacao(m) {
  const Pptx = require('pptxgenjs');
  const pres = new Pptx();
  pres.layout = 'LAYOUT_WIDE';
  pres.title = m.titulo;
  pres.theme = { headFontFace: 'Cambria', bodyFontFace: 'Calibri' };
  const C = { tinta: '2F3A40', verde: '177A80', carvalho: 'B98B5E', cinza: '5E6B73', areia: 'D9C3A3', fundo: 'F1F3F4', linha: 'D9DDE0' };
  const W = 13.33, M = 0.6;
  const rodape = (s) => {
    s.addText(m.titulo + ' · ' + m.feito, { x: M, y: 7.0, w: 9, h: 0.3, fontSize: 10, color: C.cinza, fontFace: 'Calibri', isTextBox: true, margin: 0 });
    s.slideNumber = { x: W - M - 0.6, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: C.cinza, align: 'right' };
  };
  const folha = (tit) => {
    const s = pres.addSlide();
    s.background = { color: 'FFFFFF' };
    s.addText(tit, { x: M, y: 0.45, w: W - 2 * M, h: 0.9, fontSize: 26, bold: true, color: C.tinta, fontFace: 'Cambria', valign: 'top', isTextBox: true, margin: 0 });
    rodape(s);
    return s;
  };
  const divisor = (tit, sub) => {
    const s = pres.addSlide();
    s.background = { color: C.tinta };
    s.addText(tit, { x: M, y: 2.6, w: W - 2 * M, h: 1.2, fontSize: 40, bold: true, color: 'FFFFFF', fontFace: 'Cambria', isTextBox: true, margin: 0 });
    if (sub) s.addText(sub, { x: M, y: 3.9, w: W - 2 * M, h: 1.0, fontSize: 18, color: C.areia, fontFace: 'Calibri', valign: 'top', isTextBox: true, margin: 0 });
    return s;
  };
  /* Uma tabela que nao cabe parte-se por varios diapositivos, com o mesmo
     titulo. O numero de linhas por diapositivo conta as que dobram. */
  const tabelas = (tit, cab, linhas, larguras, porLinha) => {
    const total = W - 2 * M, cw = larguras.map((l) => l * total);
    const peso = (l) => Math.max.apply(null, l.map((c, i) =>
      Math.max(1, Math.ceil(String(c || '').length / Math.max(8, Math.floor(larguras[i] * (porLinha || 150)))))));
    let lote = [], cheio = 0, parte = 0;
    const fechar = () => {
      if (!lote.length) return;
      parte += 1;
      const s = folha(tit + (parte > 1 ? ' (cont.)' : ''));
      const cabecalho = cab.map((c) => ({ text: c, options: { bold: true, color: 'FFFFFF', fill: { color: C.tinta }, fontSize: 13, valign: 'middle' } }));
      const corpo = lote.map((l, i) => l.map((c, j) => ({ text: String(c == null ? '' : c),
        options: { bold: j === 0, fontSize: 13, color: '23272B', fill: { color: i % 2 ? 'FFFFFF' : C.fundo }, valign: 'middle' } })));
      s.addTable([cabecalho].concat(corpo), { x: M, y: 1.5, w: total, colW: cw, border: { type: 'solid', pt: 0.5, color: C.linha }, fontFace: 'Calibri' });
      lote = []; cheio = 0;
    };
    linhas.forEach((l) => {
      const p = peso(l);
      if (cheio + p > 12) fechar();
      lote.push(l); cheio += p;
    });
    fechar();
  };

  /* As fotos, duas por diapositivo, cada uma inteira dentro da sua caixa. */
  const fotos = (tit, lista) => {
    const boas = lista.filter((x) => x.dados && x.largura && x.altura);
    for (let i = 0; i < boas.length; i += 2) {
      const s = folha(tit + (i ? ' (cont.)' : ''));
      const grupo = boas.slice(i, i + 2), entre = 0.3;
      const cw = (W - 2 * M - entre) / 2, ch = 4.7;
      grupo.forEach((x, j) => {
        const esc = Math.min(cw / x.largura, ch / x.altura), w = x.largura * esc, h = x.altura * esc;
        const bx = M + j * (cw + entre);
        s.addImage({ data: x.mime + ';base64,' + Buffer.from(x.dados).toString('base64'),
          x: bx + (cw - w) / 2, y: 1.5 + (ch - h) / 2, w, h, altText: legendaDe(x) });
        s.addText(legendaDe(x), { x: bx, y: 1.5 + ch + 0.08, w: cw, h: 0.6, fontSize: 12, color: C.cinza, fontFace: 'Calibri', valign: 'top', isTextBox: true, margin: 0 });
      });
    }
  };

  /* ---- capa ---- */
  const capa = pres.addSlide();
  capa.background = { color: C.tinta };
  capa.addShape(pres.ShapeType.rect, { x: M, y: 2.3, w: 0.9, h: 0.08, fill: { color: C.carvalho }, line: { color: C.carvalho } });
  capa.addText(m.titulo, { x: M, y: 2.6, w: W - 2 * M, h: 1.6, fontSize: 44, bold: true, color: 'FFFFFF', fontFace: 'Cambria', valign: 'top', isTextBox: true, margin: 0 });
  capa.addText(m.pessoa ? 'Trabalhos de ' + m.pessoa : (m.descricao || 'Programa de obras'),
    { x: M, y: 4.3, w: W - 2 * M - 2, h: 1.4, fontSize: 18, color: C.areia, fontFace: 'Calibri', valign: 'top', isTextBox: true, margin: 0 });
  capa.addText(m.feito, { x: M, y: 6.6, w: 6, h: 0.3, fontSize: 12, color: C.areia, fontFace: 'Calibri', isTextBox: true, margin: 0 });

  /* ---- quadro ---- */
  tabelas(m.programa ? 'As obras, por fase e por ordem' : 'A obra', ['Obra', 'Fase', 'Ordem', 'Tarefas'],
    m.obras.map((o) => [o.nome, o.fase, o.ordem, o.tarefas.filter((t) => t.feita).length + ' de ' + o.tarefas.length]),
    [0.42, 0.14, 0.3, 0.14]);
  tabelas('Quem faz o quê', ['Responsável na obra', 'Tarefas'],
    responsaveis(m).map((r) => [r[0], String(r[1])]), [0.7, 0.3]);
  fotos('Plantas e fotos gerais', m.fotos);

  /* ---- por fase, por obra ---- */
  m.fases.forEach((fase) => {
    const desta = m.obras.filter((o) => o.fase === fase);
    if (m.fases.length > 1) divisor(fase || 'Obras', desta.map((o) => o.nome).join(' · '));
    desta.forEach((o) => {
      const s = folha(o.nome);
      const feitas = o.tarefas.filter((t) => t.feita).length;
      [[String(o.tarefas.length), 'tarefas'], [String(feitas), 'feitas'], [String(o.materiais.length), 'materiais']]
        .forEach((x, i) => {
          const xx = 9.4 + i * 1.15;
          s.addText(x[0], { x: xx, y: 1.5, w: 1.1, h: 0.6, fontSize: 28, bold: true, color: C.verde, fontFace: 'Calibri', isTextBox: true, margin: 0 });
          s.addText(x[1], { x: xx, y: 2.1, w: 1.1, h: 0.35, fontSize: 12, color: C.cinza, fontFace: 'Calibri', isTextBox: true, margin: 0 });
        });
      if (o.ordem) s.addText('Ordem: ' + o.ordem, { x: 9.4, y: 2.7, w: 3.3, h: 0.9, fontSize: 14, color: C.tinta, fontFace: 'Calibri', valign: 'top', isTextBox: true, margin: 0 });
      s.addText(o.descricao || 'Sem descrição.', { x: M, y: 1.5, w: 8.3, h: 5.2, fontSize: 16, color: '23272B', fontFace: 'Calibri', valign: 'top', isTextBox: true, margin: 0, fit: 'shrink' });
      fotos(o.nome + ': fotos e plantas', o.fotos);
      if (o.materiais.length) {
        tabelas(o.nome + ': lista de material', ['Material', 'Quantidade', 'Quem indica', 'Estado'],
          o.materiais.map((x) => [nomeMaterial(x), x.quantidade || '', x.quem || '', ROTULO_MATERIAL[x.estado] || x.estado || '']),
          [0.42, 0.2, 0.2, 0.18]);
      }
      if (o.tarefas.length) {
        tabelas(o.nome + ': checklist', ['Tarefa', 'Responsável na obra', 'Intervenientes', 'Feito'],
          o.tarefas.map((t) => [t.titulo, t.executor, t.intervenientes, t.feita ? 'Sim' : '']),
          [0.5, 0.2, 0.22, 0.08]);
      }
    });
  });
  if (m.contactos.length) {
    tabelas('Contactos', ['Nome', 'Papel', 'Telefone'],
      m.contactos.map((c) => [c.nome, c.papel || '', c.telefone || '']), [0.34, 0.4, 0.26]);
  }
  const buf = await pres.write({ outputType: 'nodebuffer' });
  /* O pptxgenjs deixa as pastas como entradas do zip, e ha servicos na nuvem
     que nao abrem um ficheiro assim. Tiram-se; se nao der, vai como saiu. */
  try {
    const JSZip = require('jszip');
    const zip = await JSZip.loadAsync(buf);
    Object.keys(zip.files).filter((n) => zip.files[n].dir).forEach((n) => { delete zip.files[n]; });
    return await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  } catch (_e) {
    return buf;
  }
}

/* ---------------------------------------------------------------------------
 * IMPORTAR
 * ------------------------------------------------------------------------- */

/* Um programa inteiro de uma vez: as obras, as tarefas, o material e os
   contactos. Corre numa transacao - ou entra tudo, ou nao entra nada. */
/* Uma foto que chega em base64, do browser ou do ficheiro de importacao. */
function fotoDe(x) {
  if (!x || !MIMES_FOTO.includes(x.mime) || typeof x.dados !== 'string') return null;
  const dados = Buffer.from(x.dados.replace(/^data:[^,]*,/, ''), 'base64');
  if (!dados.length || dados.length > MAX_FOTO) return null;
  const n = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  return { legenda: limpar(x.legenda), tipo: TIPOS_FOTO.includes(x.tipo) ? x.tipo : 'foto',
    mime: x.mime, largura: n(x.largura), altura: n(x.altura), dados };
}

async function importar(b) {
  const prog = b && b.programa;
  const obras = Array.isArray(b && b.obras) ? b.obras : [];
  const nome = limpar(prog && prog.name);
  if (!nome) return { status: 400, error: 'Falta o nome do programa.' };
  if (!obras.length) return { status: 400, error: 'O ficheiro não tem obras.' };
  if (obras.some((o) => !limpar(o && o.name))) return { status: 400, error: 'Há uma obra sem nome.' };
  const ja = await all("SELECT id FROM projects WHERE name = $1 AND tipo = 'programa' AND origin = 'real'", [nome]);
  if (ja.length) return { status: 409, error: 'Já existe um programa com este nome. Apaga-o ou muda o nome antes de importar.' };

  const cli = await pool.connect();
  try {
    await cli.query('BEGIN');
    const base = (await cli.query("SELECT COALESCE(max(sort),0)::int AS n FROM projects WHERE origin = 'real'")).rows[0].n;
    const pid = (await cli.query(
      `INSERT INTO projects (name, description, context_id, status, sort, origin, progress, tipo)
       VALUES ($1,$2,$3,'ativo',$4,'real',0,'programa') RETURNING id`,
      [nome, limpar(prog.description), limpar(prog.context_id), base + 1])).rows[0].id;
    let nf = 0;
    const porFotos = async (dono, lista) => {
      let q = 0;
      for (const bruto of (Array.isArray(lista) ? lista : [])) {
        const x = fotoDe(bruto);
        if (!x) continue;
        q += 1; nf += 1;
        await cli.query(
          `INSERT INTO project_fotos (project_id, legenda, tipo, mime, largura, altura, dados, sort)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [dono, x.legenda, x.tipo, x.mime, x.largura, x.altura, x.dados, q]);
      }
    };
    await porFotos(pid, prog.fotos);
    let c = 0;
    for (const x of (Array.isArray(prog.contactos) ? prog.contactos : [])) {
      if (!limpar(x && x.nome)) continue;
      c += 1;
      await cli.query(
        `INSERT INTO project_contactos (project_id, nome, papel, telefone, email, notas, sort)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [pid, limpar(x.nome), limpar(x.papel), limpar(x.telefone), limpar(x.email), limpar(x.notas), c]);
    }
    let nt = 0, nm = 0, i = 0;
    for (const o of obras) {
      i += 1;
      const oid = (await cli.query(
        `INSERT INTO projects (name, description, context_id, status, sort, origin, progress, tipo, parent_id, fase, ordem_txt)
         VALUES ($1,$2,$3,'ativo',$4,'real',0,'projeto',$5,$6,$7) RETURNING id`,
        [limpar(o.name), limpar(o.description), limpar(prog.context_id), base + 1 + i, pid, limpar(o.fase), limpar(o.ordem)])).rows[0].id;
      let k = 0;
      for (const t of (Array.isArray(o.tarefas) ? o.tarefas : [])) {
        if (!limpar(t && t.title)) continue;
        k += 1; nt += 1;
        await cli.query(
          `INSERT INTO tasks (title, notes, context_id, project_id, status, origin, sort_order, executor, intervenientes)
           VALUES ($1,$2,$3,$4,'aberta','real',$5,$6,$7)`,
          [limpar(t.title), limpar(t.notes), limpar(prog.context_id), oid, k, limpar(t.executor), limpar(t.intervenientes)]);
      }
      k = 0;
      for (const x of (Array.isArray(o.materiais) ? o.materiais : [])) {
        if (!limpar(x && x.nome)) continue;
        k += 1; nm += 1;
        await cli.query(
          `INSERT INTO project_materiais (project_id, nome, quantidade, quem, estado, notas, sort)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [oid, limpar(x.nome), limpar(x.quantidade), limpar(x.quem),
           ESTADOS_MATERIAL.includes(x.estado) ? x.estado : 'por_comprar', limpar(x.notas), k]);
      }
      await porFotos(oid, o.fotos);
    }
    await cli.query('COMMIT');
    return { status: 201, id: pid, obras: obras.length, tarefas: nt, materiais: nm, contactos: c, fotos: nf };
  } catch (err) {
    await cli.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    cli.release();
  }
}

/* ---------------------------------------------------------------------------
 * ROTAS
 * ------------------------------------------------------------------------- */

function nomeFicheiro(s) {
  return String(s || 'obras').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'obras';
}

function instalar(app) {
  const mal = (res, err, frase) => {
    console.error('[farol] obras:', err.message);
    res.status(500).json({ error: frase });
  };
  const idDe = (req) => { const n = Number(req.params.id); return Number.isInteger(n) ? n : null; };

  app.post('/api/obras/importar', express.json({ limit: '80mb' }), async (req, res) => {
    try {
      const r = await importar(req.body || {});
      if (r.error) return res.status(r.status).json({ error: r.error });
      res.status(201).json(r);
    } catch (err) { mal(res, err, 'Não foi possível importar as obras.'); }
  });

  app.get('/api/obras/:id', async (req, res) => {
    const id = idDe(req);
    if (!id) return res.status(400).json({ error: 'Projeto inválido.' });
    try {
      const d = await ler(id);
      if (!d) return res.status(404).json({ error: 'Projeto não encontrado.' });
      res.json({
        fase: d.projeto.fase, ordem: d.projeto.ordem_txt,
        filhos: d.filhos.map((f) => ({ id: f.id, fase: f.fase, ordem: f.ordem_txt })),
        materiais: d.materiais, contactos: d.contactos, fotos: d.fotos,
        tarefas: d.tarefas.map((t) => ({ id: t.id, executor: t.executor, intervenientes: t.intervenientes }))
      });
    } catch (err) { mal(res, err, 'Não foi possível ler a obra.'); }
  });

  app.patch('/api/obras/:id', async (req, res) => {
    const id = idDe(req), b = req.body || {};
    if (!id) return res.status(400).json({ error: 'Projeto inválido.' });
    try {
      const campos = [], valores = [];
      if (b.fase !== undefined) { valores.push(limpar(b.fase)); campos.push('fase = $' + valores.length); }
      if (b.ordem !== undefined) { valores.push(limpar(b.ordem)); campos.push('ordem_txt = $' + valores.length); }
      if (!campos.length) return res.json({ ok: true });
      valores.push(id);
      const r = await all(`UPDATE projects SET ${campos.join(', ')} WHERE id = $${valores.length} AND origin = 'real' RETURNING id`, valores);
      if (!r.length) return res.status(404).json({ error: 'Projeto não encontrado.' });
      res.json({ ok: true });
    } catch (err) { mal(res, err, 'Não foi possível gravar.'); }
  });

  app.patch('/api/obras/tarefas/:id', async (req, res) => {
    const id = idDe(req), b = req.body || {};
    if (!id) return res.status(400).json({ error: 'Tarefa inválida.' });
    try {
      const r = await all(
        `UPDATE tasks SET executor = $1, intervenientes = $2, updated_at = now()
          WHERE id = $3 AND origin = 'real' RETURNING id`,
        [limpar(b.executor), limpar(b.intervenientes), id]);
      if (!r.length) return res.status(404).json({ error: 'Tarefa não encontrada.' });
      res.json({ ok: true });
    } catch (err) { mal(res, err, 'Não foi possível gravar.'); }
  });

  /* O material e os contactos sao duas listas com a mesma vida: acrescentar,
     corrigir, tirar. */
  const listas = {
    materiais: { tabela: 'project_materiais', campos: CAMPOS_MATERIAL },
    contactos: { tabela: 'project_contactos', campos: ['nome', 'papel', 'telefone', 'email', 'notas'] }
  };
  Object.keys(listas).forEach((qual) => {
    const L = listas[qual];
    const valor = qual === 'materiais' ? valorMaterial : (_c, v) => limpar(v);
    app.post('/api/obras/:id/' + qual, async (req, res) => {
      const id = idDe(req), b = req.body || {};
      if (!id) return res.status(400).json({ error: 'Projeto inválido.' });
      if (!limpar(b.nome)) return res.status(400).json({ error: 'Falta o nome.' });
      try {
        const existe = await all("SELECT 1 FROM projects WHERE id = $1 AND origin = 'real'", [id]);
        if (!existe.length) return res.status(404).json({ error: 'Projeto não encontrado.' });
        const n = (await all(`SELECT COALESCE(max(sort),0) AS n FROM ${L.tabela} WHERE project_id = $1`, [id]))[0].n;
        const r = await all(
          `INSERT INTO ${L.tabela} (project_id, ${L.campos.join(', ')}, sort)
           VALUES ($1, ${L.campos.map((_c, i) => '$' + (i + 2)).join(', ')}, $${L.campos.length + 2}) RETURNING id`,
          [id].concat(L.campos.map((c) => valor(c, b[c])), [Number(n) + 1]));
        res.status(201).json({ id: r[0].id });
      } catch (err) { mal(res, err, 'Não foi possível gravar.'); }
    });
    app.patch('/api/obras/' + qual + '/:id', async (req, res) => {
      const id = idDe(req), b = req.body || {};
      if (!id) return res.status(400).json({ error: 'Linha inválida.' });
      try {
        const campos = [], valores = [];
        L.campos.forEach((c) => {
          if (b[c] === undefined) return;
          if (c === 'nome' && !limpar(b[c])) return;
          valores.push(valor(c, b[c])); campos.push(c + ' = $' + valores.length);
        });
        if (!campos.length) return res.json({ ok: true });
        valores.push(id);
        const r = await all(`UPDATE ${L.tabela} SET ${campos.join(', ')} WHERE id = $${valores.length} RETURNING id`, valores);
        if (!r.length) return res.status(404).json({ error: 'Linha não encontrada.' });
        res.json({ ok: true });
      } catch (err) { mal(res, err, 'Não foi possível gravar.'); }
    });
    app.delete('/api/obras/' + qual + '/:id', async (req, res) => {
      const id = idDe(req);
      if (!id) return res.status(400).json({ error: 'Linha inválida.' });
      try {
        await query(`DELETE FROM ${L.tabela} WHERE id = $1`, [id]);
        res.json({ ok: true });
      } catch (err) { mal(res, err, 'Não foi possível apagar.'); }
    });
  });

  /* Uma lista inteira de uma vez. O que ja la estiver com o mesmo nome, na
     mesma lista e na mesma divisao salta-se: importar duas vezes nao duplica. */
  app.post('/api/obras/:id/materiais/importar', async (req, res) => {
    const id = idDe(req);
    const linhas = (Array.isArray(req.body && req.body.materiais) ? req.body.materiais : [])
      .filter((x) => x && limpar(x.nome));
    if (!id) return res.status(400).json({ error: 'Projeto inválido.' });
    if (!linhas.length) return res.status(400).json({ error: 'O ficheiro não tem linhas.' });
    const cli = await pool.connect();
    try {
      await cli.query('BEGIN');
      const pr = (await cli.query(
        "SELECT tipo FROM projects WHERE id = $1 AND origin = 'real' FOR UPDATE", [id])).rows[0];
      if (!pr || pr.tipo === 'programa') {
        await cli.query('ROLLBACK');
        return res.status(pr ? 400 : 404).json({ error: pr
          ? 'O material entra em cada projeto, não no programa.' : 'Projeto não encontrado.' });
      }
      const chave = (x) => [x.nome, x.lista, x.divisao].map((s) => (limpar(s) || '').toLowerCase()).join('|');
      const ja = new Set((await cli.query(
        'SELECT nome, lista, divisao FROM project_materiais WHERE project_id = $1', [id])).rows.map(chave));
      let n = Number((await cli.query(
        'SELECT COALESCE(max(sort),0) AS n FROM project_materiais WHERE project_id = $1', [id])).rows[0].n);
      let novas = 0;
      for (const x of linhas) {
        if (ja.has(chave(x))) continue;
        ja.add(chave(x));
        n += 1; novas += 1;
        await cli.query(
          `INSERT INTO project_materiais (project_id, ${CAMPOS_MATERIAL.join(', ')}, sort)
           VALUES ($1, ${CAMPOS_MATERIAL.map((_c, i) => '$' + (i + 2)).join(', ')}, $${CAMPOS_MATERIAL.length + 2})`,
          [id].concat(CAMPOS_MATERIAL.map((c) => valorMaterial(c, x[c])), [n]));
      }
      await cli.query('COMMIT');
      res.status(201).json({ novas, repetidas: linhas.length - novas });
    } catch (err) {
      await cli.query('ROLLBACK').catch(() => {});
      mal(res, err, 'Não foi possível importar a lista.');
    } finally { cli.release(); }
  });

  /* Uma lista em PDF, para levar ou para mandar a quem a faz. ?falta=1 deixa
     de fora o que ja esta comprado, trazido ou feito. */
  app.get('/api/obras/:id/lista.pdf', async (req, res) => {
    const id = idDe(req);
    if (!id) return res.status(400).json({ error: 'Projeto inválido.' });
    try {
      const d = await ler(id);
      if (!d) return res.status(404).json({ error: 'Projeto não encontrado.' });
      const qual = limpar(req.query.lista);
      const m = montar(d, {});
      m.lista = { nome: qual || 'Lista de material', linhas: d.materiais
        .filter((x) => !qual || x.lista === qual)
        .filter((x) => !req.query.falta || !MATERIAL_PRONTO.includes(x.estado)) };
      const buf = await manualPdf(m);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="' + nomeFicheiro(m.lista.nome) + '.pdf"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buf);
    } catch (err) { mal(res, err, 'Não foi possível fazer o ficheiro.'); }
  });

  /* As fotos e as plantas. Chegam ja reduzidas pelo browser, em base64. */
  app.post('/api/obras/:id/fotos', async (req, res) => {
    const id = idDe(req);
    if (!id) return res.status(400).json({ error: 'Projeto inválido.' });
    const x = fotoDe(req.body);
    if (!x) return res.status(400).json({ error: 'A imagem não serve: tem de ser JPEG ou PNG, até 3 MB.' });
    try {
      const existe = await all("SELECT 1 FROM projects WHERE id = $1 AND origin = 'real'", [id]);
      if (!existe.length) return res.status(404).json({ error: 'Projeto não encontrado.' });
      const n = (await all('SELECT COALESCE(max(sort),0) AS n FROM project_fotos WHERE project_id = $1', [id]))[0].n;
      const r = await all(
        `INSERT INTO project_fotos (project_id, legenda, tipo, mime, largura, altura, dados, sort)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [id, x.legenda, x.tipo, x.mime, x.largura, x.altura, x.dados, Number(n) + 1]);
      res.status(201).json({ id: r[0].id });
    } catch (err) { mal(res, err, 'Não foi possível guardar a imagem.'); }
  });
  app.get('/api/obras/fotos/:id', async (req, res) => {
    const id = idDe(req);
    if (!id) return res.status(400).end();
    try {
      const r = await all('SELECT mime, dados FROM project_fotos WHERE id = $1', [id]);
      if (!r.length) return res.status(404).end();
      res.setHeader('Content-Type', r[0].mime);
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.send(r[0].dados);
    } catch (err) { mal(res, err, 'Não foi possível ler a imagem.'); }
  });
  app.patch('/api/obras/fotos/:id', async (req, res) => {
    const id = idDe(req), b = req.body || {};
    if (!id) return res.status(400).json({ error: 'Imagem inválida.' });
    try {
      const campos = [], valores = [];
      if (b.legenda !== undefined) { valores.push(limpar(b.legenda)); campos.push('legenda = $' + valores.length); }
      if (b.tipo !== undefined && TIPOS_FOTO.includes(b.tipo)) { valores.push(b.tipo); campos.push('tipo = $' + valores.length); }
      if (!campos.length) return res.json({ ok: true });
      valores.push(id);
      const r = await all(`UPDATE project_fotos SET ${campos.join(', ')} WHERE id = $${valores.length} RETURNING id`, valores);
      if (!r.length) return res.status(404).json({ error: 'Imagem não encontrada.' });
      res.json({ ok: true });
    } catch (err) { mal(res, err, 'Não foi possível gravar.'); }
  });
  app.delete('/api/obras/fotos/:id', async (req, res) => {
    const id = idDe(req);
    if (!id) return res.status(400).json({ error: 'Imagem inválida.' });
    try {
      await query('DELETE FROM project_fotos WHERE id = $1', [id]);
      res.json({ ok: true });
    } catch (err) { mal(res, err, 'Não foi possível apagar.'); }
  });

  /* Os dois ficheiros. ?pessoa= fica so com as tarefas de um responsavel;
     ?fase= com as obras de uma fase. */
  const ficheiro = (rota, tipo, ext, fazer) => {
    app.get('/api/obras/:id/' + rota, async (req, res) => {
      const id = idDe(req);
      if (!id) return res.status(400).json({ error: 'Projeto inválido.' });
      try {
        const d = await ler(id);
        if (!d) return res.status(404).json({ error: 'Projeto não encontrado.' });
        const m = montar(d, { pessoa: req.query.pessoa, fase: req.query.fase });
        await carregarFotos(m);
        const buf = await fazer(m);
        res.setHeader('Content-Type', tipo);
        res.setHeader('Content-Disposition', 'attachment; filename="' + nomeFicheiro(m.titulo) + ext + '"');
        res.setHeader('Cache-Control', 'no-store');
        res.send(buf);
      } catch (err) { mal(res, err, 'Não foi possível fazer o ficheiro.'); }
    });
  };
  ficheiro('manual.pdf', 'application/pdf', '.pdf', manualPdf);
  ficheiro('apresentacao.pptx',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation', '.pptx', apresentacao);
}

module.exports = { instalar, ler, montar, manualPdf, apresentacao, importar, ESTADOS_MATERIAL, ROTULO_MATERIAL };
