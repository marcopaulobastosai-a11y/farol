/* Início - a página da casa (25 dez 2026, pedido do Marco: carregar em
 * «Farol» leva a uma página com os indicadores mais importantes da gestão).
 *
 * Não tem dados seus: junta o que os outros ecrãs já calculam -
 *   /api/financas/patrimonio  património líquido, liquidez, contas partilhadas
 *   /api/financas/resumo      o mês (entradas, despesas, poupança), 12 meses,
 *                             tendências, por categorizar / reconciliar
 *   /api/financas/orcamentos  o ciclo do orçamento (25 a 24), o mesmo do Hoje
 *   /api/emergencia, /api/presentes, /api/inbox, /api/revisao
 *   G (tarefas e programas) e D (agenda), que a app já tem em memória.
 * Cada bloco desenha-se quando a sua leitura chega; um que falhe diz que não
 * conseguiu ler e não cala os outros. Cada número abre o ecrã de onde vem.
 */
var IN = { lido: 0, d: {} };

var IN_CSS =
  '#view-inicio .in-ola{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:0 0 16px}' +
  '#view-inicio .in-ola h2{margin:0;font-size:1.5rem;font-weight:600;letter-spacing:-.01em}' +
  '#view-inicio .in-ola p{margin:2px 0 0;color:var(--muted);font-size:.875rem}' +
  '#view-inicio .in-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:14px}' +
  '@media (max-width:1100px){#view-inicio .in-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
  '#view-inicio .in-kpi{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;text-align:left;cursor:pointer;font:inherit;color:var(--ink);display:flex;flex-direction:column;gap:4px;min-width:0;transition:border-color .15s,transform .15s}' +
  '#view-inicio .in-kpi:hover{border-color:var(--accent);transform:translateY(-1px)}' +
  '#view-inicio .in-kpi.hero{background:var(--navy,#14213D);border-color:var(--navy,#14213D);color:#fff}' +
  '#view-inicio .in-kpi .k{font-family:var(--mono);font-size:.5625rem;letter-spacing:.09em;text-transform:uppercase;color:var(--muted)}' +
  '#view-inicio .in-kpi.hero .k{color:rgba(255,255,255,.6)}' +
  '#view-inicio .in-kpi .v{font-family:var(--mono);font-size:1.45rem;font-weight:500;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#view-inicio .in-kpi.hero .v{color:var(--ambar,#F3C27A)}' +
  '#view-inicio .in-kpi .s{font-size:.75rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#view-inicio .in-kpi.hero .s{color:rgba(255,255,255,.7)}' +
  '#view-inicio .in-kpi .s.bad{color:var(--bad)}#view-inicio .in-kpi .s.good{color:var(--good)}' +
  '#view-inicio .in-kpi .bar{margin-top:4px}' +
  '#view-inicio .in-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}' +
  '@media (max-width:1200px){#view-inicio .in-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
  '@media (max-width:760px){#view-inicio .in-grid{grid-template-columns:1fr}}' +
  '#view-inicio .in-grid > .card{margin:0;min-width:0;overflow:hidden}' +
  '#view-inicio .in-alerta > *,#view-inicio .in-linha > *{min-width:0}' +
  '#view-inicio .in-grid > .card.largo{grid-column:span 2}' +
  '@media (max-width:760px){#view-inicio .in-grid > .card.largo{grid-column:auto}}' +
  '#view-inicio .card header .lk{font-size:.75rem;color:var(--accent-ink);background:none;border:0;cursor:pointer;font-weight:600;padding:0}' +
  '#view-inicio .in-nums{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}' +
  '#view-inicio .in-num{border-radius:10px;background:var(--surface-2);padding:10px;text-align:center;cursor:pointer;border:1px solid transparent}' +
  '#view-inicio .in-num:hover{border-color:var(--line)}' +
  '#view-inicio .in-num b{display:block;font-family:var(--mono);font-size:1.4rem;font-weight:500}' +
  '#view-inicio .in-num span{font-size:.6875rem;color:var(--muted)}' +
  '#view-inicio .in-num.bad b{color:var(--bad)}#view-inicio .in-num.warn b{color:var(--warn)}#view-inicio .in-num.good b{color:var(--good)}' +
  '#view-inicio .in-linha{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 12px;align-items:center;padding:8px 0;border-top:1px solid var(--line-soft);cursor:pointer}' +
  '#view-inicio .in-linha:first-child{border-top:0}' +
  '#view-inicio .in-linha .n{font-size:.8125rem;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '#view-inicio .in-linha .v{font-family:var(--mono);font-size:.75rem;color:var(--ink-2);white-space:nowrap}' +
  '#view-inicio .in-linha .bar{grid-column:1/-1;height:6px}' +
  '#view-inicio .in-linha small{grid-column:1/-1;font-size:.6875rem;color:var(--muted)}' +
  '#view-inicio .in-alerta{display:grid;grid-template-columns:8px minmax(0,1fr) auto;gap:2px 10px;align-items:center;padding:9px 0;border-top:1px solid var(--line-soft);cursor:pointer}' +
  '#view-inicio .in-alerta:first-child{border-top:0}' +
  '#view-inicio .in-alerta i{width:8px;height:8px;border-radius:50%;background:var(--faint)}' +
  '#view-inicio .in-alerta.bad i{background:var(--bad)}#view-inicio .in-alerta.warn i{background:var(--warn)}#view-inicio .in-alerta.info i{background:var(--accent)}' +
  '#view-inicio .in-alerta .n{font-size:.8125rem;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '#view-inicio .in-alerta .v{font-family:var(--mono);font-size:.8125rem;white-space:nowrap}' +
  '#view-inicio .in-alerta small{grid-column:2/-1;font-size:.6875rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '#view-inicio .in-ev{display:grid;grid-template-columns:44px minmax(0,1fr);gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line-soft);cursor:pointer}' +
  '#view-inicio .in-ev:first-child{border-top:0}' +
  '#view-inicio .in-ev .d{text-align:center;border-radius:8px;background:var(--surface-2);padding:4px 0}' +
  '#view-inicio .in-ev .d b{display:block;font-family:var(--mono);font-size:1rem;line-height:1.1}' +
  '#view-inicio .in-ev .d span{font-family:var(--mono);font-size:.5625rem;text-transform:uppercase;color:var(--muted)}' +
  '#view-inicio .in-ev .t b{display:block;font-size:.8125rem;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '#view-inicio .in-ev .t small{font-size:.6875rem;color:var(--muted)}' +
  '#view-inicio .in-graf svg{display:block;width:100%;height:auto}' +
  '#view-inicio .in-leg{display:flex;gap:14px;font-size:.6875rem;color:var(--muted);margin-top:6px;flex-wrap:wrap}' +
  '#view-inicio .in-leg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:-1px}' +
  '#view-inicio .in-vazio{font-size:.8125rem;color:var(--muted);padding:6px 0}' +
  '#view-inicio .in-tudo-bem{display:flex;align-items:center;gap:8px;color:var(--good);font-size:.8125rem;padding:8px 0}';

function inEur(v) {
  if (v == null || !isFinite(v)) return '—';
  var n = Math.round(Math.abs(Number(v)));
  var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';
  return Number(v) < 0 ? '−' + s : s;
}
function inEurK(v) {
  var n = Math.abs(Number(v) || 0);
  if (n >= 10000) return (Number(v) < 0 ? '−' : '') + String(Math.round(n / 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' mil €';
  return inEur(v);
}
function inMes(ym, longo) { return new Date(ym + '-15T00:00:00').toLocaleDateString('pt-PT', { month: longo ? 'long' : 'short' }).replace('.', ''); }
function inHoje() { return (window.D && D.meta && D.meta.today) || new Date().toISOString().slice(0, 10); }
function inDias(iso) { return Math.round((new Date(iso + 'T00:00:00') - new Date(inHoje() + 'T00:00:00')) / 864e5); }

function inIr(view, depois) {
  return function () {
    try {
      if (depois) depois();
      show(view);
    } catch (e) { console.error('[farol] inicio', e); }
  };
}
function inFin(aba) { return inIr('financas', function () { if (window.FN) { FN.aba.financas = aba; if (typeof fnGuardar === 'function') fnGuardar(); } }); }

function inCartao(titulo, link, fn, cls) {
  var c = el('div', 'card' + (cls ? ' ' + cls : ''));
  var hd = el('header');
  hd.appendChild(el('h3', null, titulo));
  if (link) { var b = el('button', 'lk', link + ' →'); b.type = 'button'; b.addEventListener('click', fn); hd.appendChild(b); }
  c.appendChild(hd);
  var corpo = el('div');
  corpo.appendChild(el('p', 'in-vazio', 'A ler…'));
  c.appendChild(corpo);
  c.corpo = corpo;
  return c;
}
function inBarra(pct, cor) {
  var b = el('div', 'bar'), s = el('span');
  s.style.width = Math.max(0, Math.min(100, pct)) + '%';
  if (cor) s.style.background = cor;
  b.appendChild(s);
  return b;
}
function inKpi(k, v, s, fn, cls, scls) {
  var b = el('button', 'in-kpi' + (cls ? ' ' + cls : ''));
  b.type = 'button';
  b.appendChild(el('span', 'k', k));
  b.appendChild(el('span', 'v', v));
  var sub = el('span', 's' + (scls ? ' ' + scls : ''), s || '');
  b.appendChild(sub);
  b.addEventListener('click', fn);
  return b;
}
function inLer(url) {
  return fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
}

/* A área de topo de um contexto (Família, Casa, Profissional...). */
function inArea(ctxId) {
  var cs = (window.G && G.contextos) || [], por = {};
  cs.forEach(function (c) { por[c.id] = c; });
  var c = por[ctxId], n = 0;
  while (c && c.parent_id && n++ < 10) c = por[c.parent_id];
  return c ? c.name : 'Sem área';
}

function inView() {
  var v = document.getElementById('view-inicio');
  if (v) return v;
  var hoje = document.getElementById('view-hoje');
  if (!hoje) return null;
  v = document.createElement('section');
  v.className = 'view'; v.id = 'view-inicio';
  hoje.parentNode.insertBefore(v, hoje);
  return v;
}

function inDesenhar() {
  var v = inView();
  if (!v) return;
  if (!document.getElementById('inCss')) { var s = document.createElement('style'); s.id = 'inCss'; s.textContent = IN_CSS; document.head.appendChild(s); }
  clear(v);

  /* ---- olá ---- */
  var hora = new Date().getHours();
  var ola = el('div', 'in-ola'), t = el('div');
  var h2 = el('h2', null, (hora < 13 ? 'Bom dia' : hora < 20 ? 'Boa tarde' : 'Boa noite') + (IN.nome ? ', ' + IN.nome : ''));
  t.appendChild(h2);
  if (!IN.nome) inLer('/api/me').then(function (m) { if (m && m.pessoa) { IN.nome = String(m.pessoa).split(' ')[0]; h2.textContent += ', ' + IN.nome; } }, function () {});
  t.appendChild(el('p', null, ((window.D && D.meta && D.meta.today_label) || '') + ((window.D && D.meta && D.meta.week_label) ? ' · ' + D.meta.week_label : '')));
  ola.appendChild(t);
  v.appendChild(ola);

  /* ---- os cinco números ---- */
  var kpis = el('div', 'in-kpis');
  v.appendChild(kpis);
  var grid = el('div', 'in-grid');
  v.appendChild(grid);

  var cTar = inCartao('Tarefas', 'Abrir', inIr('tarefas'));
  var cAt = inCartao('Precisa de atenção', null);
  var cFin = inCartao('Entradas e despesas', 'Finanças', inFin('resumo'));
  var cProg = inCartao('Programas', 'Abrir', inIr('projetos'));
  var cOrc = inCartao('Orçamento por categoria', 'Orçamentos', inFin('orcamentos'));
  var cAg = inCartao('Próximos dias', 'Agenda', inIr('agenda'));
  [cTar, cAt, cAg, cFin, cOrc, cProg].forEach(function (c) { grid.appendChild(c); });

  var D0 = IN.d;
  var pend = [
    ['pat', '/api/financas/patrimonio'],
    ['res', '/api/financas/resumo?ambito=pessoal'],
    ['orc', '/api/financas/orcamentos?ambito=pessoal'],
    ['emg', '/api/emergencia'],
    ['pre', '/api/presentes'],
    ['inb', '/api/inbox'],
    ['rev', '/api/revisao']
  ];
  var falta = pend.length;
  var redesenhar = function () {
    try { inKpis(kpis, D0); } catch (e) { console.error('[farol] inicio kpis', e); }
    try { inAtencao(cAt.corpo, D0, falta === 0); } catch (e) { console.error('[farol] inicio atencao', e); }
    try { inFinancas(cFin.corpo, D0); } catch (e) { console.error('[farol] inicio financas', e); }
    try { inOrcamento(cOrc.corpo, D0); } catch (e) { console.error('[farol] inicio orcamento', e); }
  };
  try { inTarefas(cTar.corpo); } catch (e) { console.error('[farol] inicio tarefas', e); }
  try { inProgramas(cProg.corpo); } catch (e) { console.error('[farol] inicio programas', e); }
  try { inAgenda(cAg.corpo); } catch (e) { console.error('[farol] inicio agenda', e); }
  redesenhar();
  if (Date.now() - IN.lido < 60000 && falta && Object.keys(D0).length >= pend.length) return;
  pend.forEach(function (p) {
    inLer(p[1]).then(function (j) { D0[p[0]] = j; }, function (e) { D0[p[0]] = { erro: e.message }; })
      .then(function () { falta--; if (!falta) IN.lido = Date.now(); if (document.body.contains(kpis)) redesenhar(); });
  });
}

function inKpis(box, d) {
  clear(box);
  var pat = d.pat && !d.pat.erro ? d.pat : null, res = d.res && !d.res.erro ? d.res : null, orc = d.orc && !d.orc.erro ? d.orc : null;
  box.appendChild(inKpi('Património líquido', pat ? inEurK(pat.liquido) : '…',
    pat ? (pat.var_mes >= 0 ? '+' : '') + inEurK(pat.var_mes) + ' este mês' : '', inIr('patrimonio', function () { if (window.FN) FN.aba.patrimonio = 'visao'; }), 'hero'));
  box.appendChild(inKpi('Liquidez', pat ? inEur(pat.composicao.liquidez) : '…',
    pat ? 'investido ' + inEurK(pat.composicao.investimentos) : '', inFin('iban')));
  /* O orçamento: o ciclo de 25 a 24, o mesmo do Hoje. */
  var oT = null;
  if (orc) {
    oT = { orc: 0, gasto: 0 };
    (orc.linhas || []).forEach(function (l) { if (l.natureza === 'despesa') { oT.orc += Number(l.mensal) || 0; oT.gasto += Math.max(0, Number(l.gasto) || 0); } });
  }
  var b = inKpi('Orçamento de ' + (orc && orc.mes ? inMes(orc.mes, true) : '…'), oT ? inEur(oT.gasto) : '…',
    oT ? 'de ' + inEur(oT.orc) + ' · ' + (oT.orc ? Math.round(oT.gasto / oT.orc * 100) : 0) + '%' : '', inFin('orcamentos'), null,
    oT && oT.gasto > oT.orc ? 'bad' : '');
  if (oT && oT.orc) {
    var p = orc.periodo, f = 1;
    if (p && p.de && p.ate) { var tot = (new Date(p.ate) - new Date(p.de)) / 864e5 + 1; f = Math.min(1, Math.max(0, (inDias(p.de) * -1 + 1) / tot)); }
    var pct = oT.gasto / oT.orc * 100;
    b.appendChild(inBarra(pct, pct > 100 ? 'var(--bad)' : pct > f * 100 + 10 ? 'var(--warn)' : null));
  }
  box.appendChild(b);
  var k = res ? res.kpi : null;
  box.appendChild(inKpi('Poupado em ' + (res ? inMes(res.mes, true) : '…'), k ? inEur(k.poupado) : '…',
    k ? 'entrou ' + inEur(k.entradas) + ' · saiu ' + inEur(k.despesas) : '', inFin('resumo'), null, k ? (k.poupado < 0 ? 'bad' : 'good') : ''));
  var cc = pat && pat.cc ? pat.cc : null;
  var saldo = cc ? (cc.a_receber || 0) - (cc.a_pagar || 0) : null;
  box.appendChild(inKpi('Contas partilhadas', cc ? inEur(saldo) : '…',
    cc ? (saldo >= 0 ? 'a receber' : 'a pagar') + (cc.a_receber && cc.a_pagar ? ' (líquido)' : '') : '', inFin('partilhadas'), null, cc && saldo > 0 ? 'good' : ''));
}

function inTarefas(box) {
  clear(box);
  var ts = ((window.G && G.tasks) || []).filter(function (t) { return !t.parent_id; });
  if (!window.G || !G.tasks) { box.appendChild(el('p', 'in-vazio', 'A ler as tarefas…')); inLer('/api/gestao').then(function (g) { window.G = g; inTarefas(box); inProgramas(document.querySelector('#view-inicio .in-grid > .card:nth-child(6) > div')); }, function () {}); return; }
  var hoje = inHoje(), abertas = ts.filter(function (t) { return t.status !== 'concluida' && t.status !== 'cancelada'; });
  var atraso = abertas.filter(function (t) { return t.due_on && t.due_on < hoje; });
  var hojeL = abertas.filter(function (t) { return t.due_on === hoje; });
  var semana = abertas.filter(function (t) { return t.due_on && t.due_on > hoje && inDias(t.due_on) <= 7; });
  var feitas = ts.filter(function (t) { return t.status === 'concluida' && t.completed_at && inDias(String(t.completed_at).slice(0, 10)) >= -7; });
  var nums = el('div', 'in-nums');
  [[atraso.length, 'em atraso', atraso.length ? 'bad' : ''], [hojeL.length, 'para hoje', hojeL.length ? 'warn' : ''], [semana.length, 'próx. 7 dias', ''], [feitas.length, 'feitas (7 dias)', 'good']].forEach(function (x) {
    var n = el('div', 'in-num ' + x[2]); n.appendChild(el('b', null, String(x[0]))); n.appendChild(el('span', null, x[1]));
    n.addEventListener('click', inIr('tarefas')); nums.appendChild(n);
  });
  box.appendChild(nums);
  /* Por área: as abertas, e quantas dessas estão atrasadas. */
  var por = {};
  abertas.forEach(function (t) { var a = inArea(t.context_id); (por[a] = por[a] || [0, 0]); por[a][0]++; if (t.due_on && t.due_on < hoje) por[a][1]++; });
  var lista = Object.keys(por).map(function (a) { return [a, por[a][0], por[a][1]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
  var mx = Math.max.apply(null, lista.map(function (x) { return x[1]; }).concat([1]));
  lista.forEach(function (x) {
    var l = el('div', 'in-linha');
    l.appendChild(el('span', 'n', x[0]));
    l.appendChild(el('span', 'v', x[1] + ' abertas' + (x[2] ? ' · ' + x[2] + ' em atraso' : '')));
    l.appendChild(inBarra(x[1] / mx * 100, x[2] ? 'var(--warn)' : null));
    l.addEventListener('click', inIr('tarefas'));
    box.appendChild(l);
  });
}

function inProgramas(box) {
  if (!box) return;
  clear(box);
  var ps = ((window.G && G.projects) || []);
  var progs = ps.filter(function (p) { return p.tipo === 'programa' && p.status !== 'concluido' && p.status !== 'cancelado'; });
  if (!progs.length) progs = ps.filter(function (p) { return !p.parent_id && p.status === 'ativo'; }).slice(0, 5);
  if (!progs.length) { box.appendChild(el('p', 'in-vazio', 'Sem programas ativos.')); return; }
  var ts = (G.tasks || []).filter(function (t) { return !t.parent_id && t.status !== 'cancelada'; });
  var hoje = inHoje();
  progs.forEach(function (p) {
    var ids = [p.id].concat(ps.filter(function (x) { return x.parent_id === p.id; }).map(function (x) { return x.id; }));
    var mt = ts.filter(function (t) { return ids.indexOf(t.project_id) >= 0; });
    var feitas = mt.filter(function (t) { return t.status === 'concluida'; }).length;
    var atraso = mt.filter(function (t) { return t.status !== 'concluida' && t.due_on && t.due_on < hoje; }).length;
    var pct = mt.length ? feitas / mt.length * 100 : 0;
    var l = el('div', 'in-linha');
    l.appendChild(el('span', 'n', p.name));
    l.appendChild(el('span', 'v', Math.round(pct) + '%'));
    l.appendChild(inBarra(pct, atraso ? 'var(--warn)' : null));
    l.appendChild(el('small', null, feitas + ' de ' + mt.length + ' tarefas feitas' + (atraso ? ' · ' + atraso + ' em atraso' : '') + (p.target_on ? ' · até ' + new Date(p.target_on.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' }) : '')));
    l.addEventListener('click', function () { show('projetos'); if (typeof pjEscolher === 'function') setTimeout(function () { try { pjEscolher('programa', p.id); } catch (e) {} }, 0); });
    box.appendChild(l);
  });
}

function inAgenda(box) {
  clear(box);
  var hoje = inHoje();
  var evs = ((window.D && D.events) || []).filter(function (e) { return (e.ends_on || e.day) >= hoje && !e.ocupado && inDias(e.day) <= 21; })
    .sort(function (a, b) { return (a.day + (a.at || '')) < (b.day + (b.at || '')) ? -1 : 1; }).slice(0, 6);
  if (!evs.length) { box.appendChild(el('p', 'in-vazio', 'Nada marcado nas próximas três semanas.')); return; }
  evs.forEach(function (e) {
    var r = el('div', 'in-ev'), d = el('div', 'd'), dt = new Date(e.day + 'T00:00:00');
    d.appendChild(el('b', null, String(dt.getDate())));
    d.appendChild(el('span', null, dt.toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '')));
    var t = el('div', 't');
    t.appendChild(el('b', null, e.title));
    var n = inDias(e.day);
    var fim = e.ends_on && e.ends_on !== e.day ? new Date(e.ends_on + 'T00:00:00').toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }).replace('.', '') : null;
    t.appendChild(el('small', null, (n < 0 ? 'a decorrer' + (fim ? ' até ' + fim : '') : n === 0 ? 'hoje' + (fim ? ' até ' + fim : '') : n === 1 ? 'amanhã' : 'daqui a ' + n + ' dias') + (e.at ? ' · ' + String(e.at).slice(0, 5) : '') + (e.location ? ' · ' + e.location : '')));
    r.appendChild(d); r.appendChild(t);
    r.addEventListener('click', inIr('agenda'));
    box.appendChild(r);
  });
}

function inFinancas(box, d) {
  clear(box);
  var res = d.res;
  if (!res) { box.appendChild(el('p', 'in-vazio', 'A ler…')); return; }
  if (res.erro) { box.appendChild(el('p', 'in-vazio', 'Não foi possível ler as finanças.')); return; }
  var s = (res.serie || []).slice(-12);
  if (!s.length) { box.appendChild(el('p', 'in-vazio', 'Ainda sem movimentos.')); return; }
  var W = 560, H = 170, base = 140, topo = 14, n = s.length, gw = W / n, bw = Math.min(16, gw / 2 - 3);
  var mx = Math.max.apply(null, s.map(function (x) { return Math.max(x.entradas, x.despesas); }).concat([1]));
  var p = [];
  for (var k = 1; k <= 3; k++) { var yy = base - (base - topo) * k / 3; p.push('<line x1="0" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--line-soft)" stroke-dasharray="2 4"/>'); }
  s.forEach(function (x, i) {
    var cx = i * gw + gw / 2;
    var he = (base - topo) * x.entradas / mx, hd = (base - topo) * x.despesas / mx;
    var tt = inMes(x.mes, true) + ': entrou ' + inEur(x.entradas) + ', saiu ' + inEur(x.despesas) + ', ' + (x.entradas - x.despesas >= 0 ? 'poupou ' : 'faltou ') + inEur(Math.abs(x.entradas - x.despesas));
    p.push('<rect x="' + (cx - bw - 1).toFixed(1) + '" y="' + (base - he).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, he).toFixed(1) + '" rx="3" fill="var(--navy,#14213D)"><title>' + tt + '</title></rect>');
    p.push('<rect x="' + (cx + 1).toFixed(1) + '" y="' + (base - hd).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, hd).toFixed(1) + '" rx="3" fill="var(--ambar,#F3C27A)"><title>' + tt + '</title></rect>');
    var bom = x.entradas >= x.despesas;
    p.push('<circle cx="' + cx.toFixed(1) + '" cy="' + (base + 9) + '" r="2.5" fill="' + (bom ? 'var(--good)' : 'var(--bad)') + '"/>');
    p.push('<text x="' + cx.toFixed(1) + '" y="' + (base + 24) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="var(--muted)">' + inMes(x.mes) + '</text>');
  });
  var g = el('div', 'in-graf'); g.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Entradas e despesas dos últimos meses">' + p.join('') + '</svg>';
  box.appendChild(g);
  var a = res.ano || {}, poup = s.filter(function (x) { return x.entradas >= x.despesas; }).length;
  var leg = el('div', 'in-leg');
  [['var(--navy,#14213D)', 'Entradas'], ['var(--ambar,#F3C27A)', 'Despesas']].forEach(function (x) { var sp = el('span'); var i = el('i'); i.style.background = x[0]; sp.appendChild(i); sp.appendChild(document.createTextNode(x[1])); leg.appendChild(sp); });
  leg.appendChild(el('span', null, poup + ' de ' + s.length + ' meses a poupar'));
  if (a.poupanca12 != null) leg.appendChild(el('span', null, 'poupança 12 meses ' + inEur(a.poupanca12)));
  if (res.kpi && res.kpi.despesas_media) leg.appendChild(el('span', null, 'despesa média ' + inEur(res.kpi.despesas_media) + '/mês'));
  box.appendChild(leg);
}

function inOrcamento(box, d) {
  clear(box);
  var orc = d.orc;
  if (!orc) { box.appendChild(el('p', 'in-vazio', 'A ler…')); return; }
  if (orc.erro) { box.appendChild(el('p', 'in-vazio', 'Não foi possível ler os orçamentos.')); return; }
  /* Por grupo (Casa, Comidas, Transportes...): o que mais pesa primeiro. */
  var g = {};
  (orc.linhas || []).forEach(function (l) {
    if (l.natureza !== 'despesa') return;
    var k = l.grupo || 'Outras';
    (g[k] = g[k] || { orc: 0, tem: 0, gasto: 0 });
    g[k].orc += Number(l.mensal) || 0;
    g[k].tem += (Number(l.mensal) || 0) + (l.acumula ? Number(l.acumulado) || 0 : 0);
    g[k].gasto += Math.max(0, Number(l.gasto) || 0);
  });
  var ls = Object.keys(g).map(function (k) { return [k, g[k]]; }).sort(function (a, b) { return b[1].orc - a[1].orc; }).slice(0, 7);
  if (!ls.length) { box.appendChild(el('p', 'in-vazio', 'Ainda sem orçamentos.')); return; }
  ls.forEach(function (x) {
    var pct = x[1].tem ? x[1].gasto / x[1].tem * 100 : 0;
    var l = el('div', 'in-linha');
    l.appendChild(el('span', 'n', x[0]));
    l.appendChild(el('span', 'v', inEur(x[1].gasto) + ' / ' + inEur(x[1].tem)));
    l.appendChild(inBarra(pct, pct > 100 ? 'var(--bad)' : pct > 85 ? 'var(--warn)' : null));
    l.addEventListener('click', inFin('orcamentos'));
    box.appendChild(l);
  });
}

/* O que pede uma decisão: cada linha diz o que é e abre onde se resolve. */
function inAtencao(box, d, completo) {
  clear(box);
  var al = [];
  var add = function (nivel, nome, v, sub, fn) { al.push({ nivel: nivel, nome: nome, v: v, sub: sub, fn: fn }); };
  var inb = d.inb && !d.inb.erro ? d.inb : null;
  if (inb && (inb.porTriar || inb.porAprovar)) add('warn', 'Caixa de entrada', String((inb.porTriar || 0) + (inb.porAprovar || 0)), (inb.porTriar || 0) + ' por triar · ' + (inb.porAprovar || 0) + ' por aprovar', inIr('inbox'));
  var k = d.res && d.res.kpi;
  if (k && k.por_categorizar) add('info', 'Movimentos por categorizar', String(k.por_categorizar), k.sugestoes ? k.sugestoes + ' já com sugestão' : '', inFin('movimentos'));
  if (k && k.por_reconciliar) add('info', 'Por reconciliar', String(k.por_reconciliar), 'despesas sem movimento do banco ligado', inFin('movimentos'));
  ((d.res && d.res.tendencias) || []).filter(function (t) { return t.nivel === 'bad' || t.nivel === 'warn'; }).slice(0, 3).forEach(function (t) {
    add(t.nivel, t.titulo, '', t.texto || '', inFin('analise'));
  });
  var rev = d.rev && !d.rev.erro ? d.rev : null;
  if (rev) {
    var ult = (rev.fechos || [])[0];
    var dias = ult ? -inDias(String(ult.em || ult.semana).slice(0, 10)) : null;
    if (!ult || dias > 8) add('warn', 'Revisão semanal por fazer', dias != null ? 'há ' + dias + ' dias' : '', ult ? 'a última fechou a semana de ' + new Date(ult.semana + 'T00:00:00').toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }) : 'ainda nenhuma fechada', inIr('revisao'));
  }
  var e = d.emg && !d.emg.erro ? d.emg.resumo : null;
  if (e && (e.caducados || e.caducar || e.em_falta)) add(e.caducados ? 'bad' : 'warn', 'Stock de emergência', (e.prontidao != null ? e.prontidao + '%' : ''),
    [e.caducados ? e.caducados + ' caducados' : '', e.caducar ? e.caducar + ' a caducar' : '', e.em_falta ? e.em_falta + ' em falta' : ''].filter(Boolean).join(' · '), function () { if (typeof seAbrir === 'function') seAbrir('stock'); else show('casa'); });
  var pr = d.pre && !d.pre.erro ? d.pre : null;
  var conta = function (x) { return Array.isArray(x) ? x.length : (Number(x) || 0); };
  var semP = pr && pr.resumo ? conta(pr.resumo.sem_presente) : 0, atr = pr && pr.resumo ? conta(pr.resumo.atrasados) : 0;
  if (pr && pr.ocasiao && (semP || atr)) add(atr ? 'warn' : 'info', 'Presentes · ' + pr.ocasiao.nome, semP ? String(semP) : String(atr),
    [semP ? semP + (semP === 1 ? ' pessoa sem presente' : ' pessoas sem presente') : '', atr ? atr + ' atrasados' : ''].filter(Boolean).join(' · '), inIr('presentes'));
  var ord = { bad: 0, warn: 1, info: 2 };
  al.sort(function (a, b) { return ord[a.nivel] - ord[b.nivel]; });
  if (!al.length) {
    if (completo) { var ok = el('div', 'in-tudo-bem', '✓ Nada à espera de ti.'); box.appendChild(ok); }
    else box.appendChild(el('p', 'in-vazio', 'A ler…'));
    return;
  }
  al.slice(0, 8).forEach(function (a) {
    var r = el('div', 'in-alerta ' + a.nivel);
    r.appendChild(el('i'));
    r.appendChild(el('span', 'n', a.nome));
    r.appendChild(el('span', 'v', a.v));
    if (a.sub) r.appendChild(el('small', null, a.sub));
    r.addEventListener('click', a.fn);
    box.appendChild(r);
  });
}

/* ---- ligar à app ---- */
(function inLigar(n) {
  n = n || 0;
  var nav = document.getElementById('nav'), brand = document.querySelector('.rail .brand');
  if (!nav || !brand || typeof show !== 'function' || !document.getElementById('view-hoje')) { if (n < 60) setTimeout(function () { inLigar(n + 1); }, 250); return; }
  if (typeof TITLES === 'object') TITLES.inicio = ['Início', 'Os números que contam na gestão da casa'];
  inView();
  /* Entrada no menu, antes do Hoje. */
  if (!nav.querySelector('button[data-view="inicio"]')) {
    var hoje = nav.querySelector('button[data-view="hoje"]');
    var b = document.createElement('button');
    b.dataset.view = 'inicio';
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>Início';
    if (hoje) hoje.parentNode.insertBefore(b, hoje); else nav.appendChild(b);
  }
  /* O logótipo e o nome «Farol» levam ao Início. */
  if (!brand.dataset.inicio) {
    brand.dataset.inicio = '1';
    brand.style.cursor = 'pointer';
    brand.title = 'Início';
    brand.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;   /* o botão de recolher o menu */
      show('inicio');
    });
  }
  var _inShow = show;
  show = function (v) { _inShow(v); if (v === 'inicio') { try { inDesenhar(); } catch (e) { console.error('[farol] inicio', e); } } };
  /* O Início é a página de entrada (25 dez 2026): quando a app acaba de
     carregar e ninguém mudou de ecrã, passa do Hoje para o Início. */
  (function inEntrada(k) {
    if (window.D && D.attention && D.meta) {
      var h = document.getElementById('view-hoje');
      if (h && h.classList.contains('is-active')) show('inicio');
      return;
    }
    if (k < 120) setTimeout(function () { inEntrada(k + 1); }, 250);
  })(0);
})();
