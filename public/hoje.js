/* Farol - o Hoje por periodos (27 set).
 *
 * O Hoje era uma lista corrida de trinta avisos, com o que ja passou numa
 * gaveta. Passa a estar partido pelo tempo, que e a pergunta que se faz ao
 * abrir a app: o que e para hoje, para amanha, para esta semana.
 *
 *   Em atraso · Hoje · Amanha · Esta semana · Proxima semana · Este mes ·
 *   e depois um bloco por mes (outubro, novembro...).
 *
 * Cada periodo recolhe-se clicando no titulo; comecam abertos, salvo o Em
 * atraso, que comeca recolhido, e a escolha fica no browser. Cada aviso diz o que e por um icone (tarefa,
 * pagamento, lembrete, aniversario, documento, identificacao) e as tarefas e
 * os pagamentos tem a caixinha para fechar ali mesmo - um pagamento abre a
 * janela de pagar, como nas Tarefas e nas areas.
 *
 * Nao toca no app.js: embrulha o renderHoje e redesenha so a lista dos
 * avisos (#attnList). O cartao e o mesmo attnCard, com as cores das areas.
 */
'use strict';

/* Ao abrir: Tudo e Agregado (26 dez 2026, pedido do Marco) - o que se
   escolhe vale ate recarregar, nao fica guardado. */
var HJ = { fechados: {}, pendente: false, quem: 'todos', lado: 'tudo', eu: null };
try { HJ.fechados = JSON.parse(localStorage.getItem('hjFechados') || '{}') || {}; } catch (e) { HJ.fechados = {}; }
function hjGuardar() { try { localStorage.setItem('hjFechados', JSON.stringify(HJ.fechados)); } catch (e) {} }

var HJ_CSS =
  '.hj-topo{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin-bottom:6px}' +
  '.hj-topo #attnLabel{margin-bottom:0!important;margin-right:auto}' +
  '.hj-filtros{display:inline-flex;gap:6px;flex-wrap:wrap}' +
  '.hj-quem{display:inline-flex;padding:2px;border-radius:8px;background:var(--line-soft);gap:1px}' +
  '.hj-quem[hidden]{display:none}' +
  '.hj-quem button{font:inherit;font-size:.75rem;padding:0 9px;min-height:24px;border-radius:6px;color:var(--muted);background:none;border:none;cursor:pointer}' +
  '@media (max-width:760px){.hj-quem button{min-height:30px;padding:0 10px}}' +
  '.hj-quem button.on{background:var(--surface);color:var(--ink);font-weight:500;box-shadow:0 1px 2px rgba(0,0,0,.08)}' +
  '#attnList .hj-per{margin-bottom:6px}' +
  '#attnList .hj-per > h4{display:flex;align-items:center;gap:8px;font-family:var(--mono);font-size:.6875rem;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:500;padding:8px 2px 6px;cursor:pointer;user-select:none;margin:0}' +
  '#attnList .hj-per > h4:hover{color:var(--ink)}' +
  '#attnList .hj-per > h4 .hj-n{color:var(--faint)}' +
  '#attnList .hj-per > h4 svg{transition:transform .15s;flex:none}' +
  '#attnList .hj-per.fechado > h4 svg{transform:rotate(-90deg)}' +
  '#attnList .hj-per.fechado > .attn{display:none}' +
  '#attnList .hj-per.atraso > h4{color:var(--bad)}' +
  '#attnList .hj-per.hoje > h4{color:var(--accent-ink)}' +
  '#attnList .hj-per > h4::after{content:"";flex:1;height:1px;background:var(--line-soft);margin-left:4px}' +
  '#attnList .hj-ico{flex:none;width:22px;height:22px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;color:var(--muted);background:color-mix(in srgb, var(--surface) 70%, transparent)}' +
  '#attnList .hj-ico.pag{color:#b7791f}' +
  '#attnList .hj-ico.lem{color:#6b7fa8}' +
  '#attnList .hj-ico.ani{color:#c05688}' +
  '#attnList .hj-ico.doc{color:#5f7478}' +
  '#attnList .hj-ico.ev{color:var(--accent-ink)}' +
  '#attnList .hj-box{flex:none;display:inline-flex}' +
  '#attnList .hj-box .tf-box{margin-top:0}' +
  '#attnList .hj-sem{flex:none;width:17px}' +
  '#attnList .when{display:flex;align-items:center;gap:8px}' +
  '.hj-pv{position:fixed;z-index:1200;width:min(380px,calc(100vw - 24px));background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:12px 14px;pointer-events:none;font-size:.8125rem}' +
  '.hj-pv-tipo{font-family:var(--mono);font-size:.625rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:4px}' +
  '.hj-pv-tit{font-size:.9375rem;font-weight:600;line-height:1.35;margin-bottom:8px;white-space:normal}' +
  '.hj-pv-dl{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;margin:0}' +
  '.hj-pv-dl dt{color:var(--muted)}' +
  '.hj-pv-dl dd{margin:0;font-weight:500;font-variant-numeric:tabular-nums}' +
  '.hj-pv-notas{margin:8px 0 0;padding-top:8px;border-top:1px solid var(--line-soft);color:var(--ink-2);white-space:pre-wrap;line-height:1.45}' +
  '#attnList .hj-q{font-size:.8125rem;color:var(--ink-2);font-variant-numeric:tabular-nums;white-space:nowrap;min-width:64px;text-align:right}' +
  '#attnList .hj-q.bad{color:var(--bad);font-weight:500}' +
  '#attnList .hj-q.hoje{color:var(--accent-ink);font-weight:600}' +
  '#attnList .hj-q.longe{color:var(--muted)}' +
  '#attnList .hj-data{font-size:.75rem;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}' +
  /* Em execucao / a espera, ao lado do titulo (1 nov 2026). */
  '#attnList .hj-est{display:inline-flex;align-items:center;gap:5px;flex:none;margin:0 6px 0 2px;padding:1px 8px;border-radius:99px;font-family:var(--mono);font-size:.625rem;letter-spacing:.04em;text-transform:uppercase;font-weight:500;vertical-align:2px;white-space:nowrap;background:var(--accent-soft);color:var(--accent-ink)}' +
  '#attnList .hj-est::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}' +
  '#attnList .hj-est.espera{background:var(--warn-soft);color:var(--warn)}' +
  '#attnList article.hj-feito{opacity:.45}' +
  '#attnList article.hj-feito h4{text-decoration:line-through}' +
  /* A Agenda da semana */
  '#agendaHoje.hj-ag li{display:flex;align-items:center;gap:10px;padding:6px 0;border-top:none}' +
  '#agendaHoje.hj-ag li.hj-dia{font-family:var(--mono);font-size:.6875rem;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);padding:12px 0 4px;border-bottom:1px solid var(--line-soft);margin-bottom:2px}' +
  '#agendaHoje.hj-ag li.hj-dia:first-child{padding-top:2px}' +
  '#agendaHoje.hj-ag li.hj-dia.hoje{color:var(--accent-ink);font-weight:600}' +
  '#agendaHoje.hj-ag li.hj-dia .hj-livre{margin-left:auto;text-transform:none;letter-spacing:0;font-family:var(--sans);color:var(--faint)}' +
  '#agendaHoje.hj-ag li.hj-it{cursor:default}' +
  '#agendaHoje.hj-ag li.hj-it.clica{cursor:pointer;border-radius:8px}' +
  '#agendaHoje.hj-ag li.hj-it.clica:hover{background:var(--surface-2)}' +
  '#agendaHoje.hj-ag time{width:40px;font-size:.6875rem;padding:0;color:var(--muted)}' +
  '#agendaHoje.hj-ag .body{min-width:0;flex:1}' +
  '#agendaHoje.hj-ag .body b{display:block;font-size:.8125rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#agendaHoje.hj-ag .who{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#agendaHoje.hj-ag .hj-ico{width:20px;height:20px}' +
  '#agendaHoje.hj-ag .hj-ico.ev{color:var(--accent-ink)}' +
  '#agendaHoje.hj-ag .hj-ico.nota{color:#8a7a4f}' +
  '#agendaHoje.hj-ag .hj-cor{width:6px;height:6px;border-radius:50%;flex:none}' +
  /* Os dias que ja passaram ficam a cinzento: riscar diria «feito», e um
     evento nao se faz, acontece. */
  '#agendaHoje.hj-ag li.hj-sem-sep{font-family:var(--serif);font-size:.95rem;color:var(--ink);padding:18px 0 2px}' +
    '#agendaHoje.hj-ag li.passado{opacity:.45}' +
  '#agendaHoje.hj-ag li.passado .hj-ico{filter:grayscale(1)}' +
  /* O Estado das areas compacto: numero a esquerda, nome e nota ao lado,
     sem o titulo do cartao. Metade da altura, os mesmos cinco numeros. */
  '#view-hoje > .card:first-child{padding:10px 12px;margin-bottom:12px !important}' +
  '#view-hoje > .card:first-child > header{display:none}' +
  '#view-hoje .tiles{gap:8px;grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}' +
  '#view-hoje .tile{display:grid;grid-template-columns:auto 1fr;column-gap:12px;align-items:center;padding:8px 12px;box-shadow:none}' +
  '#view-hoje .tile .v{grid-row:1 / span 2;grid-column:1;font-size:1.6rem;margin:0;line-height:1}' +
  '#view-hoje .tile .k{grid-column:2;font-size:.78rem;color:var(--ink-2)}' +
  '#view-hoje .tile .n{grid-column:2;font-size:.6875rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';

function hjSvg(d, w) {
  return '<svg width="' + w + '" height="' + w + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
}
var HJ_I = {
  tarefa: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  pagamento: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/><path d="M7 15h3"/>',
  lembrete: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  aniversario: '<path d="M4 21h16"/><path d="M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7"/><path d="M5 16c1.5 1 2.5 1 4 0s2.5-1 4 0 2.5 1 4 0"/><path d="M12 12V8"/><path d="M12 5.5c.8-.8.8-1.7 0-2.5-.8.8-.8 1.7 0 2.5z"/>',
  documento: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h4"/>',
  pessoa: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4"/><path d="M15 10h3M15 13h3"/>',
  seta: '<path d="M6 9l6 6 6-6"/>',
  evento: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  nota: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4"/><path d="M8 12h8M8 16h5"/>'
};

function hjEstilo() {
  if (document.getElementById('hjCss')) return;
  var s = document.createElement('style'); s.id = 'hjCss'; s.textContent = HJ_CSS;
  document.head.appendChild(s);
}

function hjTarefa(id) {
  return ((window.G && G.tasks) || []).filter(function (t) { return t.id === id; })[0] || null;
}

/* O que e cada aviso, para o icone. */
function hjTipo(a, t) {
  if (a.origem === 'documento') return 'documento';
  if (a.origem === 'pessoa') return 'pessoa';
  if (a.origem === 'evento') return 'evento';
  var tipo = (t && t.tipo) || 'tarefa';
  if (tipo === 'lembrete') return /YEARLY/.test((t && t.repeat_rule) || '') ? 'aniversario' : 'lembrete';
  return tipo === 'pagamento' ? 'pagamento' : 'tarefa';
}
var HJ_NOMES = { tarefa: 'Tarefa', pagamento: 'Pagamento', lembrete: 'Lembrete', aniversario: 'Aniversário',
  documento: 'Documento a perder validade', pessoa: 'Documento de identificação', evento: 'Evento (lembrete)' };
var HJ_CLS = { tarefa: '', pagamento: 'pag', lembrete: 'lem', aniversario: 'ani', documento: 'doc', pessoa: 'doc', evento: 'ev' };

/* ------------------------------------------------------------------ *
 * «So eu» / «Agregado» (fase 2 do menu novo, 24 out 2026)
 *
 * Agregado e o Hoje de sempre. So eu deixa so o que e da pessoa da conta:
 * as tarefas e pagamentos de que e responsavel (e os que nao tem
 * responsavel), os eventos em que esta (ou sem ninguem marcado), os papeis
 * dela ou de ninguem, e o cartao de cidadao dela. A pessoa da conta vem do
 * /api/me. O botao so aparece com o menu novo ligado.
 * ------------------------------------------------------------------ */
function hjSoEu() { return HJ.quem === 'eu' && HJ.eu != null && document.body.classList.contains('mn-on'); }
function hjDoEvento(id) { return ((window.D && D.events) || []).filter(function (e) { return e.id === id; })[0] || null; }
function hjDoDoc(id) { return ((window.D && D.documents) || []).filter(function (d) { return d.id === id; })[0] || null; }
function hjTarefaMinha(t) { return !t || t.owner_id == null || t.owner_id === HJ.eu; }
function hjEventoMeu(e) { return !e || !e.pessoas || !e.pessoas.length || e.pessoas.indexOf(HJ.eu) >= 0; }
/* Pessoal / Profissional / Tudo (26 dez 2026): profissional e o que vive
   na area Profissional (Credito Agricola, Cupula Arejada, Falua Vibrante);
   pessoal e o resto. Sem area, aparece nos dois. */
function hjLadoDe(ctxId) {
  if (ctxId == null) return null;
  var cs = (window.G && G.contextos) || (window.D && D.contextos) || [], por = {};
  cs.forEach(function (c) { por[c.id] = c; });
  var c = por[ctxId], n = 0;
  while (c && c.parent_id && n++ < 10) c = por[c.parent_id];
  if (!c) return null;
  return /^profissional/i.test(String(c.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')) ? 'profissional' : 'pessoal';
}
function hjNoLado(ctxId) { if (HJ.lado === 'tudo') return true; var l = hjLadoDe(ctxId); return l == null || l === HJ.lado; }
function hjCtxDe(a) {
  if (a.context_id != null) return a.context_id;
  if (a.origem === 'tarefa') { var t = hjTarefa(a.id); return t ? t.context_id : null; }
  if (a.origem === 'evento') { var e = hjDoEvento(a.id); return e ? e.context_id : null; }
  if (a.origem === 'documento') { var d = hjDoDoc(a.id); return d ? d.context_id : null; }
  return null;
}
function hjMeu(a) {
  if (a.origem === 'tarefa') return hjTarefaMinha(hjTarefa(a.id));
  if (a.origem === 'pessoa') return a.id === HJ.eu;
  if (a.origem === 'evento') return hjEventoMeu(hjDoEvento(a.id));
  if (a.origem === 'documento') { var d = hjDoDoc(a.id); return !d || d.person_id == null || d.person_id === HJ.eu; }
  return true;
}

function hjQuemBotoes() {
  var lab = $('attnLabel');
  if (!lab) return;
  if (!document.body.classList.contains('mn-on')) { var x = $('hjFiltros'); if (x) x.hidden = true; return; }
  var filtros = $('hjFiltros'), caixa = $('hjQuem'), lado = $('hjLado');
  var grupo = function (id, rotulo, ops, chave) {
    var g = el('div', 'hj-quem'); g.id = id;
    g.setAttribute('role', 'group'); g.setAttribute('aria-label', rotulo);
    ops.forEach(function (o) {
      var b = el('button', null, o[1]); b.type = 'button'; b.dataset.v = o[0];
      b.addEventListener('click', function () {
        if (HJ[chave] === o[0]) return;
        HJ[chave] = o[0];
        try { hjRender(); hjAgenda(); hjAlinhar(); } catch (e) { console.error('[farol] hoje: filtro', e); }
      });
      g.appendChild(b);
    });
    return g;
  };
  if (!filtros) {
    filtros = el('div', 'hj-filtros'); filtros.id = 'hjFiltros';
    lado = grupo('hjLado', 'Pessoal ou profissional', [['tudo', 'Tudo'], ['pessoal', 'Pessoal'], ['profissional', 'Profissional']], 'lado');
    caixa = grupo('hjQuem', 'De quem', [['eu', 'Só eu'], ['todos', 'Agregado']], 'quem');
    filtros.appendChild(lado); filtros.appendChild(caixa);
    var linha = el('div', 'hj-topo');
    lab.parentNode.insertBefore(linha, lab);
    linha.appendChild(lab);
    linha.appendChild(filtros);
  }
  filtros.hidden = false;
  caixa.hidden = HJ.eu == null;
  [[lado, HJ.lado], [caixa, HJ.quem]].forEach(function (x) {
    x[0].querySelectorAll('button').forEach(function (b) {
      var on = b.dataset.v === x[1];
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });
}

function hjQuemSou(n) {
  fetch('/api/me', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (me) {
      if (!me) { if (n < 20) setTimeout(function () { hjQuemSou(n + 1); }, 3000); return; }
      if (me.pessoa_id == null) return;
      HJ.eu = me.pessoa_id;
      if (window.D && D.attention) { try { hjRender(); hjAgenda(); hjAlinhar(); } catch (e) {} }
    })
    .catch(function () { if (n < 20) setTimeout(function () { hjQuemSou(n + 1); }, 3000); });
}
hjQuemSou(0);

/* Os periodos. Uma data cai no primeiro que a aceitar. */
function hjDia(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function hjPeriodos() {
  var h = hjDia(new Date());
  var dow = (h.getDay() + 6) % 7;                       // segunda = 0
  var fimSemana = new Date(h.getFullYear(), h.getMonth(), h.getDate() + (6 - dow));
  var fimProxima = new Date(fimSemana.getFullYear(), fimSemana.getMonth(), fimSemana.getDate() + 7);
  var fimMes = new Date(h.getFullYear(), h.getMonth() + 1, 0);
  return function (iso) {
    if (!iso) return { k: 'semdata', nome: 'Sem data', ordem: 99 };
    var d = parseDay(iso);
    var n = Math.round((hjDia(d) - h) / 86400000);
    if (n < 0) return { k: 'atraso', nome: 'Em atraso', ordem: 0 };
    if (n === 0) return { k: 'hoje', nome: 'Hoje', ordem: 1 };
    if (n === 1) return { k: 'amanha', nome: 'Amanhã', ordem: 2 };
    if (d <= fimSemana) return { k: 'semana', nome: 'Esta semana', ordem: 3 };
    if (d <= fimProxima) return { k: 'proxima', nome: 'Próxima semana', ordem: 4 };
    if (d <= fimMes) return { k: 'mes', nome: 'Este mês', ordem: 5 };
    var nome = MESES[d.getMonth()] + (d.getFullYear() !== h.getFullYear() ? ' ' + d.getFullYear() : '');
    return { k: 'm' + d.getFullYear() + '-' + d.getMonth(), nome: nome, ordem: 10 + (d.getFullYear() - h.getFullYear()) * 12 + d.getMonth() };
  };
}

/* O cartao de sempre (attnCard: cores, clique que abre a janela) com o icone
   e, numa tarefa ou pagamento, a caixinha. */
var HJ_DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 's\u00e1b'];
var HJ_MS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/* «dom, 25 out»; o ano so aparece quando nao e o corrente. */
function hjDataCurta(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return '';
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  var txt = HJ_DS[d.getDay()] + ', ' + d.getDate() + ' ' + HJ_MS[d.getMonth()];
  if (d.getFullYear() !== new Date().getFullYear()) txt += ' ' + d.getFullYear();
  return txt;
}

/* «17:00» ou «17:00–18:00»; numa duracao que passa a meia-noite, o fim leva
   o dia («23:30–00:30 (dia seg.)»). */
function hjHoras(t) {
  if (!t || !/^\d{2}:\d{2}/.test(t.due_time || '')) return '';
  var ini = Number(t.due_time.slice(0, 2)) * 60 + Number(t.due_time.slice(3, 5));
  var h = t.due_time.slice(0, 5);
  if (!t.duration_min) return h;
  var f = ini + Number(t.duration_min), d = Math.floor(f / 1440);
  f = f % 1440;
  return h + '–' + String(Math.floor(f / 60)).padStart(2, '0') + ':' + String(f % 60).padStart(2, '0') +
    (d === 1 ? ' (dia seg.)' : d > 1 ? ' (+' + d + ' dias)' : '');
}
function hjDurTxt(m) {
  var h = Math.floor(m / 60), r = m % 60;
  return (h ? h + ' h' : '') + (h && r ? ' ' : '') + (r ? r + ' min' : '');
}

/* A etiqueta da direita, conforme o grupo:
     Em atraso    «Ontem» / «Há 8 dias»                (vermelho)
     Hoje         «17:00–18:00», ou «Hoje» sem hora    (cor de destaque)
     Amanhã       «09:00–09:25», ou «Amanhã»
     Esta semana  «Qua 17:00», ou «Qua»
     Próx. semana «Em 9 dias» (com a hora, se tiver)
     Mais tarde   «4 dez» / «4 dez 2027» */
var HJ_DSL = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
function hjQuando(a, t, n) {
  if (n === null || n === undefined) return { txt: 'Sem data', cls: '' };
  var hi = t && /^\d{2}:\d{2}/.test(t.due_time || '') ? t.due_time.slice(0, 5) : '';
  var d = parseDay(a.quando);
  var k = hjPeriodos()(a.quando).k;
  if (n < 0) return { txt: n === -1 ? 'Ontem' : 'Há ' + (-n) + ' dias', cls: 'bad' };
  if (k === 'hoje') return { txt: hjHoras(t) || 'Hoje', cls: 'hoje' };
  if (k === 'amanha') return { txt: hjHoras(t) || 'Amanhã', cls: '' };
  if (k === 'semana') return { txt: HJ_DSL[d.getDay()] + (hi ? ' ' + hi : ''), cls: '' };
  if (k === 'proxima') return { txt: 'Em ' + n + ' dias' + (hi ? ' · ' + hi : ''), cls: '' };
  return { txt: d.getDate() + ' ' + HJ_MS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''), cls: 'longe' };
}

/* 16 nov: ao passar o rato, um cartao maior com o titulo inteiro, a data e
   a hora bem visiveis e a descricao. So com rato (no telemovel nao ha
   «passar por cima»); abre ao fim de um instante, para nao piscar. */
var HJ_PV = { el: null, tempo: null };
function hjFecharDetalhe() {
  clearTimeout(HJ_PV.tempo);
  if (HJ_PV.el) { HJ_PV.el.remove(); HJ_PV.el = null; }
}
function hjDetalheAoPassar(art, a, t, tipo) {
  if (!window.matchMedia || !window.matchMedia('(hover: hover)').matches) return;
  art.addEventListener('mouseenter', function () {
    clearTimeout(HJ_PV.tempo);
    HJ_PV.tempo = setTimeout(function () { hjMostrarDetalhe(art, a, t, tipo); }, 350);
  });
  art.addEventListener('mouseleave', hjFecharDetalhe);
  art.addEventListener('click', hjFecharDetalhe);
}
function hjMostrarDetalhe(art, a, t, tipo) {
  hjFecharDetalhe();
  if (!document.body.contains(art)) return;
  var c = el('div', 'hj-pv');
  var cab = el('div', 'hj-pv-tipo', (HJ_NOMES[tipo] || '') + (a.detail && a.origem === 'tarefa' ? ' · ' + a.detail : ''));
  c.appendChild(cab);
  c.appendChild(el('div', 'hj-pv-tit', (t && t.title) || a.title));
  var linhas = [];
  var u = urgencia(diasAte(a.quando), a.origem).texto;
  linhas.push(['Quando', (hjDataCurta(a.quando) || '') + (hjHoras(t) ? ' · ' + hjHoras(t) : '') + (u ? '  (' + u + ')' : '')]);
  if (t && t.duration_min) linhas.push(['Duração', hjDurTxt(Number(t.duration_min))]);
  if (t && t.owner_id != null) {
    var dono = ((window.G && G.people) || []).filter(function (p) { return p.id === t.owner_id; })[0];
    if (dono) linhas.push(['Quem faz', dono.name]);
  }
  if (t && t.location) linhas.push(['Onde', t.location]);
  if (t && t.amount) linhas.push(['Valor', Number(t.amount).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' })]);
  if (a.origem !== 'tarefa' && a.detail) linhas.push(['', a.detail]);
  var dl = el('dl', 'hj-pv-dl');
  linhas.forEach(function (l) {
    if (!l[1]) return;
    dl.appendChild(el('dt', null, l[0]));
    dl.appendChild(el('dd', null, l[1]));
  });
  c.appendChild(dl);
  var notas = t && String(t.notes || '').trim();
  if (notas) c.appendChild(el('p', 'hj-pv-notas', notas.length > 600 ? notas.slice(0, 600) + '…' : notas));
  document.body.appendChild(c);
  var r = art.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight;
  var x = Math.min(Math.max(12, r.left + 40), window.innerWidth - w - 12);
  var y = r.bottom + 6;
  if (y + h > window.innerHeight - 12) y = Math.max(12, r.top - h - 6);
  c.style.left = x + 'px'; c.style.top = y + 'px';
  HJ_PV.el = c;
}
window.addEventListener('scroll', hjFecharDetalhe, true);

function hjCartao(x) {
  var a = x.a;
  var art = attnCard(x);
  var t = a.origem === 'tarefa' ? hjTarefa(a.id) : null;
  var tipo = hjTipo(a, t);

  var p = art.querySelector('.grow p');
  if (p && a.origem === 'tarefa') p.textContent = a.detail || '';
  /* O que ja se comecou ve-se na propria linha: em execucao, ou a espera de
     alguem. Por iniciar nao leva nada - e o normal. */
  var h4 = art.querySelector('.grow h4');
  if (h4 && t && (t.status === 'em_curso' || t.status === 'a_espera')) {
    /* Fora do titulo, para nao ser cortada quando o titulo e comprido. */
    h4.parentNode.insertBefore(el('span', 'hj-est' + (t.status === 'a_espera' ? ' espera' : ''),
      t.status === 'a_espera' ? '\u00e0 espera' : 'em execu\u00e7\u00e3o'), h4.nextSibling);
  }
  /* O lembrete de um evento: «evento · 10:00 · Hospital da Luz». */
  if (p && a.origem === 'evento') p.textContent = ['evento', a.detail].filter(Boolean).join(' \u00b7 ');

  /* 23 out: a data por extenso ao lado do «em 2 dias», para nao ser preciso
     fazer contas («dom, 25 out»). */
  /* 16 nov (a maneira do TickTick / To Do): uma etiqueta so a direita, que
     diz o que o grupo ainda nao disse. A data completa fica no cartao que
     abre ao passar o rato e no title. */
  var q = hjQuando(a, t, x.dias);
  var wh = art.querySelector('.when');
  if (wh){
    clear(wh);
    var sp = el('span', 'hj-q' + (q.cls ? ' ' + q.cls : ''), q.txt);
    sp.title = hjDataCurta(a.quando) + (hjHoras(t) ? ' \u00b7 ' + hjHoras(t) : '');
    wh.appendChild(sp);
  }
  hjDetalheAoPassar(art, a, t, tipo);

  var ico = el('span', 'hj-ico ' + HJ_CLS[tipo]);
  ico.innerHTML = hjSvg(HJ_I[tipo], 14);
  ico.title = HJ_NOMES[tipo];
  art.insertBefore(ico, art.firstChild);

  if (t && (tipo === 'tarefa' || tipo === 'pagamento') && typeof tfCaixa === 'function') {
    var w = el('span', 'hj-box');
    var caixa = tfCaixa(t, function () {
      HJ.pendente = true;
      if (tipo === 'pagamento') {
        caixa.dataset.tfpop = '1';
        return tfPopPagar(tfPorId(t.id) || t, caixa);
      }
      art.classList.add('hj-feito');
      tfFechar(t, 'concluida').catch(function () { art.classList.remove('hj-feito'); });
    });
    caixa.title = tipo === 'pagamento' ? 'Dar por pago' : 'Concluir';
    w.appendChild(caixa);
    art.insertBefore(w, art.firstChild);
  } else {
    art.insertBefore(el('span', 'hj-sem'), art.firstChild);
  }
  return art;
}

function hjRender() {
  var list = $('attnList');
  if (!list || !window.D || !D.attention) return;
  hjEstilo();
  hjQuemBotoes();
  var soEu = hjSoEu();
  /* O que nao se faz - lembretes e aniversarios - vive na Agenda, nao aqui. */
  var itens = (D.attention || []).filter(function (a) {
    if (soEu && !hjMeu(a)) return false;
    if (!hjNoLado(hjCtxDe(a))) return false;
    if (a.origem !== 'tarefa') return true;
    var t = hjTarefa(a.id);
    return !(t && t.tipo === 'lembrete');
  }).map(function (a) {
    var n = diasAte(a.quando);
    return { a: a, dias: n, u: urgencia(n, a.origem) };
  });
  var atras = itens.filter(function (x) { return x.dias !== null && x.dias < 0; }).length;
  var lab = $('attnLabel');
  if (lab) lab.textContent = (soEu ? 'Para mim' : 'Precisa de ti') + ' \u00b7 ' + (itens.length - atras) + ' a chegar' + (atras ? ' \u00b7 ' + atras + ' em atraso' : '');
  var bh = $('badgeHoje'); if (bh) bh.textContent = itens.length || '';
  if (!itens.length) {
    clear(list);
    list.appendChild(el('p', 'empty', 'Nada com prazo a chegar. O que tiver prazo aparece aqui sozinho.'));
    return;
  }

  var qual = hjPeriodos();
  var grupos = {};
  itens.forEach(function (x) {
    var p = qual(x.a.quando);
    if (!grupos[p.k]) grupos[p.k] = { p: p, lista: [] };
    grupos[p.k].lista.push(x);
  });

  clear(list);
  Object.keys(grupos).map(function (k) { return grupos[k]; })
    .sort(function (a, b) { return a.p.ordem - b.p.ordem; })
    .forEach(function (g) {
      /* O atraso comeca recolhido (conta-se no titulo, abre-se quando se
         quiser); os outros periodos comecam abertos. Depois vale o que a
         pessoa escolheu. */
      var fechado = HJ.fechados[g.p.k] !== undefined ? HJ.fechados[g.p.k] === true : g.p.k === 'atraso';
      var sec = el('section', 'hj-per ' + g.p.k + (fechado ? ' fechado' : ''));
      var h = el('h4');
      h.innerHTML = hjSvg(HJ_I.seta, 12);
      h.appendChild(el('span', null, g.p.nome));
      h.appendChild(el('span', 'hj-n', String(g.lista.length)));
      h.addEventListener('click', function () {
        var fechar = !sec.classList.contains('fechado');
        sec.classList.toggle('fechado', fechar);
        HJ.fechados[g.p.k] = fechar;
        hjGuardar();
        hjAlinhar();
      });
      sec.appendChild(h);
      var box = el('div', 'attn');
      /* No atraso, o que falhou ha menos tempo primeiro: ainda se resolve. */
      var lista = g.p.k === 'atraso' ? g.lista.slice().reverse() : g.lista;
      lista.forEach(function (x) { box.appendChild(hjCartao(x)); });
      sec.appendChild(box);
      list.appendChild(sec);
    });
}

/* ------------------------------------------------------------------ *
 * A Agenda da semana
 *
 * O cartao da direita mostrava so os eventos de hoje e passava a maior parte
 * dos dias vazio. Passa a ser o sitio do que nao se faz: eventos,
 * aniversarios, lembretes e notas com data, da segunda ao domingo da semana
 * em que se esta. Os dias que ja passaram ficam a cinzento.
 * ------------------------------------------------------------------ */
function hjIso(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function hjAgenda() {
  var ul = $('agendaHoje');
  if (!ul || !window.D) return;
  hjEstilo();
  var h = hjDia(new Date());
  var seg = new Date(h.getFullYear(), h.getMonth(), h.getDate() - (h.getDay() + 6) % 7);
  var dias = [];
  /* Esta semana e a seguinte. So a semana corrente deixava o domingo cego:
     o aniversario de segunda-feira nao aparecia em lado nenhum. A semana
     seguinte mostra so os dias que tem alguma coisa. */
  for (var i = 0; i < 14; i++) dias.push(new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + i));
  var de = hjIso(dias[0]), ate = hjIso(dias[13]), hoje = hjIso(h);

  var itens = [];
  var soEu = hjSoEu();
  (D.events || []).forEach(function (e) {
    if (e.day < de || e.day > ate || e.ocupado) return;
    if (soEu && !hjEventoMeu(e)) return;
    if (!hjNoLado(e.context_id)) return;
    var aniv = e.calendar === 'aniversarios';
    itens.push({ dia: e.day, hora: e.at || '', titulo: e.title, sub: e.detail || (aniv ? 'Anivers\u00e1rio' : calName(e.calendar)),
      tipo: aniv ? 'aniversario' : 'evento', ctx: e.context_id });
  });
  ((window.G && G.tasks) || []).forEach(function (t) {
    if (t.parent_id || !t.due_on || t.due_on < de || t.due_on > ate) return;
    if (t.tipo !== 'lembrete' && t.tipo !== 'nota') return;
    if (t.status === 'cancelada') return;
    if (soEu && !hjTarefaMinha(t)) return;
    if (!hjNoLado(t.context_id)) return;
    var tipo = t.tipo === 'nota' ? 'nota' : (/YEARLY/.test(t.repeat_rule || '') ? 'aniversario' : 'lembrete');
    itens.push({ dia: t.due_on, hora: t.due_time || '', titulo: t.title,
      sub: (typeof areaNome === 'function' ? areaNome(t.context_id) : '') || HJ_NOMES[tipo] || 'Nota',
      tipo: tipo, ctx: t.context_id, tarefa: t });
  });
  itens.sort(function (a, b) { return a.dia === b.dia ? String(a.hora).localeCompare(String(b.hora)) : (a.dia < b.dia ? -1 : 1); });

  clear(ul);
  ul.classList.add('hj-ag');
  var proxVazia = true;
  dias.forEach(function (d, i) {
    var iso = hjIso(d);
    var doDia = itens.filter(function (x) { return x.dia === iso; });
    var passado = iso < hoje;
    if (i === 7) {
      var sep = el('li', 'hj-sem-sep');
      sep.appendChild(el('span', null, 'Pr\u00f3xima semana'));
      ul.appendChild(sep);
    }
    if (i >= 7) {
      if (!doDia.length) {
        if (i === 13 && proxVazia) { var v = el('li', 'hj-dia'); v.appendChild(el('span', 'hj-livre', 'nada marcado')); ul.appendChild(v); }
        return;
      }
      proxVazia = false;
    }
    var cab = el('li', 'hj-dia' + (iso === hoje ? ' hoje' : '') + (passado ? ' passado' : ''));
    cab.appendChild(el('span', null, (iso === hoje ? 'Hoje \u00b7 ' : '') + DIAS[(d.getDay() + 6) % 7] + ' ' + d.getDate()));
    if (!doDia.length) cab.appendChild(el('span', 'hj-livre', 'nada marcado'));
    ul.appendChild(cab);
    doDia.forEach(function (x) {
      var li = el('li', 'hj-it' + (passado ? ' passado' : '') + (x.tarefa ? ' clica' : ''));
      li.appendChild(el('time', null, x.hora || ''));
      var ico = el('span', 'hj-ico ' + ({ evento: 'ev', aniversario: 'ani', lembrete: 'lem', nota: 'nota' })[x.tipo]);
      ico.innerHTML = hjSvg(HJ_I[x.tipo], 13);
      ico.title = x.tipo === 'evento' ? 'Evento' : x.tipo === 'nota' ? 'Nota' : HJ_NOMES[x.tipo];
      li.appendChild(ico);
      var body = el('div', 'body');
      body.appendChild(el('b', null, x.titulo));
      if (x.sub) body.appendChild(el('span', 'who', x.sub));
      li.appendChild(body);
      var cor = x.ctx && typeof arCorDe === 'function' ? arCorDe(x.ctx) : null;
      if (cor) { var p = el('span', 'hj-cor'); p.style.background = cor; li.appendChild(p); }
      if (x.tarefa && typeof avAbrir === 'function') {
        li.addEventListener('click', function () {
          avAbrir({ origem: 'tarefa', id: x.tarefa.id, quando: x.tarefa.due_on, title: x.titulo, detail: x.sub });
        });
      }
      ul.appendChild(li);
    });
  });
  var h3 = ul.parentNode && ul.parentNode.querySelector('header h3');
  if (h3) h3.textContent = 'Agenda';
  var rot = $('agendaDayLabel');
  if (rot) rot.textContent = dias[0].getDate() + ' ' + MESES[dias[0].getMonth()].slice(0, 3) + ' \u2013 ' +
    dias[13].getDate() + ' ' + MESES[dias[13].getMonth()].slice(0, 3);
}

/* A Agenda comeca a altura da primeira caixa que se ve a esquerda (e nao do
   rotulo «Precisa de ti» nem do titulo do periodo): as duas colunas ficam com
   o topo na mesma linha. Mede-se depois de desenhar e quando algo abre ou
   fecha, porque o que se ve primeiro muda. */
function hjAlinhar() {
  var ag = $('agendaHoje');
  var dir = ag && ag.closest('.stack');
  var esq = dir && dir.parentNode ? dir.parentNode.firstElementChild : null;
  if (!dir || !esq || esq === dir) return;
  dir.style.marginTop = '';
  /* Numa coluna so (ecra estreito) nao ha nada a alinhar. */
  if (Math.abs(dir.getBoundingClientRect().top - esq.getBoundingClientRect().top) > 4) return;
  var alvo = null;
  document.querySelectorAll('#attnList .hj-per').forEach(function (s) {
    if (alvo) return;
    alvo = s.classList.contains('fechado') ? null : s.querySelector('.attn > article');
  });
  if (!alvo) alvo = document.querySelector('#attnList .hj-per > h4') || $('attnList');
  var dy = alvo.getBoundingClientRect().top - esq.getBoundingClientRect().top;
  if (dy > 0) dir.style.marginTop = Math.round(dy) + 'px';
}
window.addEventListener('resize', function () { try { hjAlinhar(); } catch (e) {} });
/* Com o ecra escondido nao ha nada para medir: alinha-se quando se volta a ele. */
if (typeof show === 'function') {
  var _hjShow = show;
  show = function (v) { _hjShow(v); if (v === 'hoje') setTimeout(function () { try { hjAlinhar(); } catch (e) {} }, 0); };
}

if (typeof renderHoje === 'function') {
  var _hjRenderHoje = renderHoje;
  renderHoje = function () {
    _hjRenderHoje();
    try { hjRender(); } catch (e) { console.error('[farol] hoje por periodos', e); }
    try { hjAgenda(); } catch (e) { console.error('[farol] agenda da semana', e); }
    hjAlinhar();
  };
}

/* Fechar uma tarefa ou pagar muda o /api/gestao; os avisos do Hoje vem do
   /api/bootstrap. Depois de uma caixinha do Hoje, rele-se o bootstrap. */
if (typeof renderGestao === 'function') {
  var _hjRenderGestao = renderGestao;
  renderGestao = function () {
    _hjRenderGestao();
    if (HJ.pendente && typeof load === 'function') { HJ.pendente = false; load(); }
    /* As caixinhas precisam das tarefas: quando chegam, o Hoje ganha-as. */
    else if (window.D && D.attention) {
      /* As tarefas chegaram ou mudaram: as caixinhas, os lembretes que saem
         da lista e a Agenda dependem delas. */
      try { hjRender(); } catch (e) { console.error('[farol] hoje por periodos', e); }
      try { hjAgenda(); } catch (e) { console.error('[farol] agenda da semana', e); }
      hjAlinhar();
    }
  };
}

/* Os pedidos nao esperam por este ficheiro: se o Hoje ja foi desenhado antes
   de ele chegar, desenha-se outra vez. */
(function hjEsperar(n) {
  n = n || 0;
  if (window.D && D.attention) { try { renderHoje(); } catch (e) { console.error('[farol] hoje', e); } return; }
  if (n < 50) setTimeout(function () { hjEsperar(n + 1); }, 300);
})();
