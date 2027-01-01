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
 *
 * Navega-se por meses (1 jan 2027, pedido do Marco: em janeiro quer ver como
 * correu dezembro ou novembro). IN.mes = null é o mês corrente; 'AAAA-MM' é
 * um mês passado, e então o orçamento, a poupança e os números da empresa
 * são os desse mês. O que só existe como fotografia de hoje (liquidez,
 * contas partilhadas, a pagar) diz «hoje» no rótulo, e o «Dia a dia» não
 * muda: tarefas e agenda são sempre as de agora.
 */
var IN = { lido: 0, d: {}, mes: null, m: {} };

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
  '#view-inicio .in-sec{display:flex;align-items:baseline;gap:12px;margin:22px 0 10px;padding-bottom:8px;border-bottom:1px solid var(--line)}' +
  '#view-inicio .in-sec:first-of-type{margin-top:4px}' +
  '#view-inicio .in-sec{cursor:pointer;user-select:none}' +
  '#view-inicio .in-sec .chev{margin-left:auto;font-size:.75rem;color:var(--muted);transition:transform .2s;align-self:center}' +
  '#view-inicio .in-sec.fechada .chev{transform:rotate(-90deg)}' +
  '#view-inicio .in-sec:hover h3{color:var(--accent-ink)}' +
  '#view-inicio .in-corpo.fechada{display:none}' +
  '#view-inicio .in-sec h3{margin:0;font-size:1.05rem;font-weight:700;letter-spacing:-.005em}' +
  '#view-inicio .in-sec span{font-size:.75rem;color:var(--muted)}' +
  '#view-inicio .in-sec i{width:10px;height:10px;border-radius:3px;display:inline-block;align-self:center}' +
  '#view-inicio .in-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start;margin-top:14px}' +
  '@media (max-width:900px){#view-inicio .in-grid2{grid-template-columns:1fr}}' +
  '#view-inicio .in-grid2 > .card{margin:0;min-width:0;overflow:hidden}' +
  '#view-inicio .in-kpis.k6{grid-template-columns:repeat(6,minmax(0,1fr))}' +
  '@media (max-width:1200px){#view-inicio .in-kpis.k6{grid-template-columns:repeat(3,minmax(0,1fr))}}' +
  '@media (max-width:560px){#view-inicio .in-kpis.k6{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
  '#view-inicio .in-kpi.emp{background:#2B4A3F;border-color:#2B4A3F;color:#fff}' +
  '#view-inicio .in-kpi.emp .k{color:rgba(255,255,255,.6)}#view-inicio .in-kpi.emp .v{color:#BFE3C9}#view-inicio .in-kpi.emp .s{color:rgba(255,255,255,.75)}' +
  '#view-inicio .in-ok6{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:4px 0 12px}' +
  '#view-inicio .in-ok6 div{border-radius:8px;background:var(--surface-2);padding:6px 4px;text-align:center}' +
  '#view-inicio .in-ok6 b{display:block;font-family:var(--mono);font-size:.75rem}' +
  '#view-inicio .in-ok6 span{font-family:var(--mono);font-size:.5625rem;text-transform:uppercase;color:var(--muted)}' +
  '#view-inicio .in-ok6 div.ok b{color:var(--good)}#view-inicio .in-ok6 div.bad b{color:var(--bad)}' +
  '#view-inicio .in-mini{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}' +
  '#view-inicio .in-mini div{border-radius:10px;background:var(--surface-2);padding:9px 10px;min-width:0}' +
  '#view-inicio .in-mini span{display:block;font-size:.6875rem;color:var(--muted)}' +
  '#view-inicio .in-mini b{display:block;font-family:var(--mono);font-size:1rem;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#view-inicio .in-mini b.bad{color:var(--bad)}#view-inicio .in-mini b.good{color:var(--good)}' +
  '#view-inicio .in-tudo-bem{display:flex;align-items:center;gap:8px;color:var(--good);font-size:.8125rem;padding:8px 0}' +
  '#view-inicio .in-ola p.in-aver{color:var(--accent-ink);font-weight:600}' +
  '#view-inicio .in-seg{display:inline-flex;margin-left:auto;border:1px solid var(--line);border-radius:8px;overflow:hidden;align-self:center}' +
  '#view-inicio .in-seg button{font:inherit;font-size:.6875rem;padding:4px 10px;background:none;border:0;color:var(--muted);cursor:pointer;white-space:nowrap}' +
  '#view-inicio .in-seg button.on{background:var(--surface-2);color:var(--ink);font-weight:600}' +
  /* O passo do mês vive na barra do topo, que fica presa ao cimo do ecrã:
     muda-se de mês sem ter de voltar ao princípio da página. */
  '#inPasso{display:none;align-items:center;gap:4px;margin-left:auto;align-self:center}' +
  'body.in-on #inPasso{display:flex}' +
  'body.in-on .topbar #inPasso ~ .right{margin-left:0}' +
  '#inPasso button{font:inherit;font-size:.875rem;line-height:1;min-width:32px;height:32px;padding:0 9px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}' +
  '#inPasso button:hover:not(:disabled){border-color:var(--accent)}' +
  '#inPasso button:disabled{opacity:.35;cursor:default}' +
  '#inPasso button.agora{font-size:.75rem;font-weight:600;color:var(--accent-ink)}' +
  '#inPasso b{min-width:122px;text-align:center;font-size:.875rem;font-weight:600;white-space:nowrap}' +
  '#inPasso b.passado{color:var(--accent-ink)}' +
  '#inPasso .c{display:none}' +
  /* No telemóvel o passo precisa da largura: a frase por baixo do título cede-lha. */
  '@media (max-width:900px){body.in-on .topbar .sub{display:none}#inPasso .l{display:none}#inPasso .c{display:inline}#inPasso b{min-width:70px}#inPasso button{min-width:40px;height:40px}}';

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
/* Os meses: o corrente, o que está à vista, somar meses, o último dia. */
function inMesAtual() { return inHoje().slice(0, 7); }
function inRef() { return IN.mes || inMesAtual(); }
function inSomaMes(ym, n) { var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
function inFimMes(ym) { return ym + '-' + String(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate()).padStart(2, '0'); }
function inDiaCurto(iso) { iso = String(iso).slice(0, 10); return Number(iso.slice(8, 10)) + ' ' + inMes(iso.slice(0, 7)); }
/* Até onde se recua: dois anos, que é o que a evolução do património guarda. */
var IN_RECUO = 23;

/* ‹ dezembro 2026 › na barra do topo. Só se vê com o Início aberto. */
function inPasso() {
  var top = document.querySelector('.topbar');
  if (!top) return;
  var p = document.getElementById('inPasso');
  if (!p) {
    p = el('div'); p.id = 'inPasso';
    var dir = top.querySelector('.right');
    if (dir) top.insertBefore(p, dir); else top.appendChild(p);
  }
  clear(p);
  var ref = inRef(), atual = inMesAtual(), minimo = inSomaMes(atual, -IN_RECUO);
  /* O rótulo muda logo; a página só se redesenha (e só pede os números ao
     servidor) um instante depois, para que vários toques seguidos não leiam
     os meses por onde só se passou. */
  var ir = function (ym) {
    return function () {
      IN.mes = ym >= atual ? null : (ym < minimo ? minimo : ym); IN.onde = null;
      inPasso();
      clearTimeout(IN.passoT);
      IN.passoT = setTimeout(function () { var v = document.getElementById('view-inicio'); if (v && v.classList.contains('is-active')) inDesenhar(); }, 220);
    };
  };
  var botao = function (txt, rotulo, fn, parado, cls) {
    var b = el('button', cls || null, txt); b.type = 'button'; b.setAttribute('aria-label', rotulo); b.title = rotulo;
    if (parado) b.disabled = true; else b.addEventListener('click', fn);
    return b;
  };
  p.appendChild(botao('‹', 'Mês anterior', ir(inSomaMes(ref, -1)), ref <= minimo));
  var lb = el('b', IN.mes ? 'passado' : null);
  lb.appendChild(el('span', 'l', inMes(ref, true) + ' ' + ref.slice(0, 4)));
  lb.appendChild(el('span', 'c', inMes(ref) + ' ' + ref.slice(0, 4)));
  lb.setAttribute('aria-live', 'polite');
  p.appendChild(lb);
  p.appendChild(botao('›', 'Mês seguinte', ir(inSomaMes(ref, 1)), !IN.mes));
  if (IN.mes) {
    var ag = botao('', 'Voltar ao mês atual', ir(atual), false, 'agora');
    ag.appendChild(el('span', 'l', 'Mês atual')); ag.appendChild(el('span', 'c', 'Atual'));
    p.appendChild(ag);
  }
}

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
  /* Um mês «passado» que já é o corrente (a app ficou aberta e o mês virou)
     volta a ser o corrente. */
  if (IN.mes && IN.mes >= inMesAtual()) IN.mes = null;
  inPasso();

  /* ---- olá ---- */
  var hora = new Date().getHours();
  var ola = el('div', 'in-ola'), t = el('div');
  var h2 = el('h2', null, (hora < 13 ? 'Bom dia' : hora < 20 ? 'Boa tarde' : 'Boa noite') + (IN.nome ? ', ' + IN.nome : ''));
  t.appendChild(h2);
  if (!IN.nome) inLer('/api/me').then(function (m) { if (m && m.pessoa) { IN.nome = String(m.pessoa).split(' ')[0]; h2.textContent += ', ' + IN.nome; } }, function () {});
  t.appendChild(el('p', null, ((window.D && D.meta && D.meta.today_label) || '') + ((window.D && D.meta && D.meta.week_label) ? ' · ' + D.meta.week_label : '')));
  if (IN.mes) t.appendChild(el('p', 'in-aver', 'A ver ' + inMes(IN.mes, true) + ' de ' + IN.mes.slice(0, 4) + ' · o dia a dia é o de hoje'));
  ola.appendChild(t);
  v.appendChild(ola);

  /* ---- Pessoal e família ---- */
  var cPes = el('div', 'in-corpo');
  v.appendChild(inSecao('Pessoal e família', 'património, orçamento da casa e poupança', 'var(--navy,#14213D)', 'pessoal', cPes));
  v.appendChild(cPes);
  var kpis = el('div', 'in-kpis');
  cPes.appendChild(kpis);
  var gPes = el('div', 'in-grid2');
  cPes.appendChild(gPes);
  var cOrc = inCartao('Orçamento familiar', 'Orçamentos', inFin('orcamentos'));
  var cFin = inCartao('Entradas e despesas da casa', 'Finanças', inFin('resumo'));
  gPes.appendChild(cOrc); gPes.appendChild(cFin);

  /* ---- Empresa(s): uma secção por empresa com contas no Farol ---- */
  var empBox = el('div');
  v.appendChild(empBox);

  /* ---- Dia a dia ---- */
  var cDia = el('div', 'in-corpo');
  v.appendChild(inSecao('Dia a dia', 'tarefas, o que espera por ti e a agenda', 'var(--faint)', 'dia', cDia));
  v.appendChild(cDia);
  var grid = el('div', 'in-grid');
  cDia.appendChild(grid);
  var cTar = inCartao('Tarefas', 'Abrir', inIr('tarefas'));
  var cAt = inCartao('Precisa de atenção', null);
  var cProg = inCartao('Programas', 'Abrir', inIr('projetos'));
  var cAg = inCartao('Próximos dias', 'Agenda', inIr('agenda'));
  [cTar, cAt, cAg, cProg].forEach(function (c) { grid.appendChild(c); });

  var D0 = IN.d;
  /* O mês à vista: o corrente usa o que se leu para hoje; um mês passado
     tem o seu resumo e o seu ciclo de orçamento (o ciclo com o nome do mês). */
  var mes = IN.mes, M = mes ? (IN.m[mes] = IN.m[mes] || {}) : null;
  var vista = function () { return mes ? Object.assign({}, D0, { res: M.res, orc: M.orc }) : D0; };
  var pend = [
    ['pat', '/api/financas/patrimonio'],
    ['res', '/api/financas/resumo?ambito=pessoal'],
    ['orc', '/api/financas/orcamentos?ambito=pessoal'],
    ['emg', '/api/emergencia'],
    ['pre', '/api/presentes'],
    ['inb', '/api/inbox'],
    ['rev', '/api/revisao'],
    ['base', '/api/financas/base']
  ];
  var falta = pend.length;
  var redesenhar = function () {
    var dv = vista();
    try { inKpis(kpis, dv); } catch (e) { console.error('[farol] inicio kpis', e); }
    /* O que precisa de atenção é sempre o de hoje, esteja que mês estiver à vista. */
    try { inAtencao(cAt.corpo, D0, falta === 0); } catch (e) { console.error('[farol] inicio atencao', e); }
    try { inFinancas(cFin.corpo, dv); } catch (e) { console.error('[farol] inicio financas', e); }
    try { inOrcamento(cOrc.corpo, dv); } catch (e) { console.error('[farol] inicio orcamento', e); }
    try { inEmpresas(empBox, dv); } catch (e) { console.error('[farol] inicio empresas', e); }
  };
  IN.redesenhar = function () { if (document.body.contains(kpis)) redesenhar(); };
  try { inTarefas(cTar.corpo); } catch (e) { console.error('[farol] inicio tarefas', e); }
  try { inProgramas(cProg.corpo); } catch (e) { console.error('[farol] inicio programas', e); }
  try { inAgenda(cAg.corpo); } catch (e) { console.error('[farol] inicio agenda', e); }
  redesenhar();
  if (mes && !(M.lido && Date.now() - M.lido < 60000)) {
    var fm = 2;
    [['res', '/api/financas/resumo?ambito=pessoal&mes=' + mes], ['orc', '/api/financas/orcamentos?ambito=pessoal&mes=' + mes]].forEach(function (p) {
      inLer(p[1]).then(function (j) { M[p[0]] = j; if (p[0] === 'orc' && j && j.mes === mes) { IN.ciclos = IN.ciclos || {}; IN.ciclos[mes] = { t: inOrcTotais(j), lido: Date.now() }; } }, function (e) { M[p[0]] = { erro: e.message }; })
        .then(function () { if (!--fm) M.lido = Date.now(); if (IN.mes === mes && document.body.contains(kpis)) redesenhar(); });
    });
  }
  /* Lido há menos de um minuto: serve o que está em memória (andar de mês em
     mês não volta a pedir tudo ao servidor). */
  if (Date.now() - IN.lido < 60000 && falta && Object.keys(D0).length >= pend.length) { falta = 0; redesenhar(); return; }
  pend.forEach(function (p) {
    inLer(p[1]).then(function (j) { D0[p[0]] = j; }, function (e) { D0[p[0]] = { erro: e.message }; })
      .then(function () { falta--; if (!falta) IN.lido = Date.now(); if (document.body.contains(kpis)) redesenhar(); });
  });
}

function inKpis(box, d) {
  clear(box);
  var pat = d.pat && !d.pat.erro ? d.pat : null, res = d.res && !d.res.erro ? d.res : null, orc = d.orc && !d.orc.erro ? d.orc : null;
  var mes = IN.mes, irPat = inIr('patrimonio', function () { if (window.FN) FN.aba.patrimonio = 'visao'; });
  if (!mes) box.appendChild(inKpi('Património líquido', pat ? inEurK(pat.liquido) : '…',
    pat ? (pat.var_mes >= 0 ? '+' : '') + inEurK(pat.var_mes) + ' este mês' : '', irPat, 'hero'));
  else {
    /* Num mês passado: o património como fechou esse mês, da evolução que o
       ecrã do Património já guarda. A liquidez e as contas partilhadas não
       têm história aqui - são as de hoje, e o rótulo di-lo. */
    var sr = (pat && pat.serie) || [], ix = -1;
    sr.forEach(function (x, i) { if (x.mes === mes) ix = i; });
    var pt = ix >= 0 ? sr[ix] : null, an = ix > 0 ? sr[ix - 1] : null;
    box.appendChild(inKpi('Património a ' + inDiaCurto(inFimMes(mes)), !pat ? '…' : pt ? inEurK(pt.valor) : '—',
      pt && an ? (pt.valor - an.valor >= 0 ? '+' : '') + inEurK(pt.valor - an.valor) + ' nesse mês' : (pat && !pt ? 'sem registo desse mês' : ''), irPat, 'hero'));
  }
  box.appendChild(inKpi('Liquidez' + (mes ? ' · hoje' : ''), pat ? inEur(pat.composicao.liquidez) : '…',
    pat ? 'investido ' + inEurK(pat.composicao.investimentos) : '', inFin('iban')));
  /* O orçamento: o ciclo de 25 a 24, o mesmo do Hoje. */
  var oT = orc ? inOrcTotais(orc) : null;
  var b = inKpi('Orçamento de ' + (orc && orc.mes ? inMes(orc.mes, true) : '…'), oT ? inEur(oT.gasto) : '…',
    oT ? 'de ' + inEur(oT.orc) + ' · ' + (oT.orc ? Math.round(oT.gasto / oT.orc * 100) : 0) + '%' : '', inFin('orcamentos'), null,
    oT && oT.gasto > oT.orc ? 'bad' : '');
  if (oT && oT.orc) { var pct = oT.gasto / oT.orc * 100; b.appendChild(inBarra(pct, pct > 100 ? 'var(--bad)' : pct > oT.f * 100 + 10 ? 'var(--warn)' : null)); }
  box.appendChild(b);
  var k = res ? res.kpi : null;
  box.appendChild(inKpi('Poupado em ' + (res ? inMes(res.mes, true) : '…'), k ? inEur(k.poupado) : '…',
    k ? 'entrou ' + inEur(k.entradas) + ' · saiu ' + inEur(k.despesas) : '', inFin('resumo'), null, k ? (k.poupado < 0 ? 'bad' : 'good') : ''));
  var cc = pat && pat.cc ? pat.cc : null;
  var saldo = cc ? (cc.a_receber || 0) - (cc.a_pagar || 0) : null;
  box.appendChild(inKpi('Contas partilhadas' + (mes ? ' · hoje' : ''), cc ? inEur(saldo) : '…',
    cc ? (saldo >= 0 ? 'a receber' : 'a pagar') + (cc.a_receber && cc.a_pagar ? ' (líquido)' : '') : '', inFin('partilhadas'), null, cc && saldo > 0 ? 'good' : ''));
}

function inTarefas(box) {
  clear(box);
  var ts = ((window.G && G.tasks) || []).filter(function (t) { return !t.parent_id; });
  if (!window.G || !G.tasks) { box.appendChild(el('p', 'in-vazio', 'A ler as tarefas…')); inLer('/api/gestao').then(function (g) { window.G = g; inTarefas(box); inProgramas(document.querySelector('#view-inicio .in-grid > .card:nth-child(4) > div')); }, function () {}); return; }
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
  var a = res.ano || {}, poup = s.filter(function (x) { return x.entradas >= x.despesas; }).length;
  var extra = [poup + ' de ' + s.length + ' meses a poupar'];
  if (a.poupanca12 != null) extra.push('poupança 12 meses ' + inEur(a.poupanca12));
  if (res.kpi && res.kpi.despesas_media) extra.push('despesa média ' + inEur(res.kpi.despesas_media) + '/mês');
  inGrafico(box, s, ['var(--navy,#14213D)', 'var(--ambar,#F3C27A)'], ['Entradas', 'Despesas'], function (x) { return inMes(x.mes, true) + ': entrou ' + inEur(x.entradas) + ', saiu ' + inEur(x.despesas) + ', ' + (x.entradas - x.despesas >= 0 ? 'poupou ' : 'faltou ') + inEur(Math.abs(x.entradas - x.despesas)); }, extra);
}
function inGrafico(box, s, cores, nomes, tt, extra) {
  var W = 560, H = 170, base = 140, topo = 14, n = s.length || 1, gw = W / n, bw = Math.min(16, gw / 2 - 3);
  var mx = Math.max.apply(null, s.map(function (x) { return Math.max(x.entradas, x.despesas); }).concat([1]));
  var p = [];
  for (var k = 1; k <= 3; k++) { var yy = base - (base - topo) * k / 3; p.push('<line x1="0" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--line-soft)" stroke-dasharray="2 4"/>'); }
  s.forEach(function (x, i) {
    var cx = i * gw + gw / 2;
    var he = (base - topo) * x.entradas / mx, hd = (base - topo) * x.despesas / mx;
    var t1 = tt(x);
    p.push('<rect x="' + (cx - bw - 1).toFixed(1) + '" y="' + (base - he).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, he).toFixed(1) + '" rx="3" fill="' + cores[0] + '"><title>' + t1 + '</title></rect>');
    p.push('<rect x="' + (cx + 1).toFixed(1) + '" y="' + (base - hd).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, hd).toFixed(1) + '" rx="3" fill="' + cores[1] + '"><title>' + t1 + '</title></rect>');
    var bom = x.entradas >= x.despesas;
    p.push('<circle cx="' + cx.toFixed(1) + '" cy="' + (base + 9) + '" r="2.5" fill="' + (bom ? 'var(--good)' : 'var(--bad)') + '"/>');
    p.push('<text x="' + cx.toFixed(1) + '" y="' + (base + 24) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="var(--muted)">' + inMes(x.mes) + '</text>');
  });
  var g = el('div', 'in-graf'); g.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Entradas e despesas dos últimos meses">' + p.join('') + '</svg>';
  box.appendChild(g);
  var leg = el('div', 'in-leg');
  [[cores[0], nomes[0]], [cores[1], nomes[1]]].forEach(function (x) { var sp = el('span'); var i = el('i'); i.style.background = x[0]; sp.appendChild(i); sp.appendChild(document.createTextNode(x[1])); leg.appendChild(sp); });
  (extra || []).forEach(function (t) { leg.appendChild(el('span', null, t)); });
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
  /* Os números do ciclo: ao ritmo de hoje, onde se chega, e quanto se pode gastar por dia. */
  var T = inOrcTotais(orc), mini = el('div', 'in-mini');
  var esperado = T.orc * T.f, previsto = T.f > 0.05 ? T.gasto / T.f : null;
  var restam = Math.max(1, T.dias - T.dia + 1), porDia = (T.orc - T.gasto) / restam;
  var acima = Object.keys(g).filter(function (k) { return g[k].gasto > g[k].tem + 0.5; }).length;
  /* Um ciclo que já fechou não tem ritmo nem previsão: tem o que se orçou,
     o que se gastou e a diferença. */
  var per = orc.periodo || {}, fechado = Boolean(per.ate && String(per.ate).slice(0, 10) < inHoje());
  (fechado
    ? [['Orçado', inEur(T.orc), ''],
       ['Gasto', inEur(T.gasto), T.gasto > T.orc ? 'bad' : 'good'],
       [T.gasto > T.orc ? 'Passou' : 'Sobrou', inEur(Math.abs(T.orc - T.gasto)), T.gasto > T.orc ? 'bad' : 'good']]
    : [['Ao ritmo, esperado hoje', inEur(esperado), T.gasto > esperado * 1.1 ? 'bad' : 'good'],
       ['Previsão no fim do ciclo', previsto == null ? '—' : inEur(previsto), previsto != null && previsto > T.orc ? 'bad' : 'good'],
       ['Pode gastar por dia', inEur(porDia), porDia < 0 ? 'bad' : '']]).forEach(function (x) {
    var d = el('div'); d.appendChild(el('span', null, x[0])); d.appendChild(el('b', x[2], x[1])); mini.appendChild(d);
  });
  box.appendChild(mini);
  var grupos = acima ? acima + (acima === 1 ? ' grupo acima do orçamento' : ' grupos acima do orçamento') : 'nenhum grupo acima do orçamento';
  var sub = el('p', 'in-vazio', (fechado ? 'Ciclo fechado · ' + inDiaCurto(per.de) + ' a ' + inDiaCurto(per.ate) : 'Dia ' + T.dia + ' de ' + T.dias + ' do ciclo') + ' · ' + grupos);
  sub.style.margin = '-4px 0 8px'; box.appendChild(sub);
  var hist = inHistOrc(orc);
  if (hist) {
    var h6 = el('div', 'in-ok6');
    Object.keys(hist).sort().forEach(function (ym) {
      var x = hist[ym], ok = x && x.orc && x.gasto <= x.orc;
      var d = el('div', x && x.orc ? (ok ? 'ok' : 'bad') : '');
      d.appendChild(el('b', null, x && x.orc ? (ok ? '✓ ' : '✕ ') + Math.round(x.gasto / x.orc * 100) + '%' : '—'));
      d.appendChild(el('span', null, inMes(ym)));
      d.title = x ? inMes(ym, true) + ': ' + inEur(x.gasto) + ' de ' + inEur(x.orc) : '';
      h6.appendChild(d);
    });
    box.appendChild(h6);
  }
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

/* Cada secção abre e fecha carregando no título; o Farol lembra-se no
   browser de quais ficaram fechadas (26 dez 2026, pedido do Marco). */
function inFechadas() { try { return JSON.parse(localStorage.getItem('farol.inicio.fechadas') || '{}'); } catch (e) { return {}; } }
function inSecao(titulo, sub, cor, chave, corpo) {
  var s = el('div', 'in-sec'), i = el('i'); i.style.background = cor;
  s.appendChild(i); s.appendChild(el('h3', null, titulo)); if (sub) s.appendChild(el('span', null, sub));
  s.appendChild(el('span', 'chev', '▾'));
  s.setAttribute('role', 'button'); s.tabIndex = 0;
  var k = chave || titulo;
  var aplicar = function (f) {
    s.classList.toggle('fechada', f); s.setAttribute('aria-expanded', f ? 'false' : 'true');
    if (corpo) corpo.classList.toggle('fechada', f);
  };
  aplicar(Boolean(inFechadas()[k]));
  var mudar = function () {
    var m = inFechadas(); m[k] = !m[k]; if (!m[k]) delete m[k];
    try { localStorage.setItem('farol.inicio.fechadas', JSON.stringify(m)); } catch (e) {}
    aplicar(Boolean(m[k]));
  };
  s.addEventListener('click', mudar);
  s.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mudar(); } });
  return s;
}
function inOrcTotais(orc) {
  var T = { orc: 0, gasto: 0, f: 1, dia: 1, dias: 30 };
  (orc.linhas || []).forEach(function (l) { if (l.natureza === 'despesa') { T.orc += Number(l.mensal) || 0; T.gasto += Math.max(0, Number(l.gasto) || 0); } });
  var p = orc.periodo;
  if (p && p.de && p.ate) {
    T.dias = Math.round((new Date(p.ate) - new Date(p.de)) / 864e5) + 1;
    T.dia = Math.min(T.dias, Math.max(1, -inDias(p.de) + 1));
    T.f = T.dia / T.dias;
  }
  return T;
}
/* Os seis ciclos antes do que está à vista: cumpriu ou não. Cada ciclo
   lê-se uma vez e fica guardado (cinco minutos), para que andar de mês em
   mês só peça ao servidor o ciclo que ainda falta. Devolve o que já tem,
   ou null enquanto lê; quando a leitura chega, a página redesenha-se. */
function inHistOrc(orc) {
  if (!orc || orc.erro || !orc.mes) return null;
  IN.ciclos = IN.ciclos || {};
  var ms = [];
  for (var i = 6; i >= 1; i--) ms.push(inSomaMes(orc.mes, -i));
  var falta = ms.filter(function (ym) { var c = IN.ciclos[ym]; return !c || Date.now() - c.lido > 300000; });
  if (falta.length && !IN.histA) {
    IN.histA = true;
    Promise.all(falta.map(function (ym) {
      return inLer('/api/financas/orcamentos?ambito=pessoal&mes=' + ym).then(function (d) { return [ym, inOrcTotais(d)]; }, function () { return [ym, null]; });
    })).then(function (xs) {
      xs.forEach(function (x) { IN.ciclos[x[0]] = { t: x[1], lido: Date.now() }; });
      IN.histA = false;
      if (IN.redesenhar) IN.redesenhar();
    });
  }
  if (ms.some(function (ym) { return !IN.ciclos[ym]; })) return null;
  var out = {};
  ms.forEach(function (ym) { out[ym] = IN.ciclos[ym].t; });
  return out;
}

/* ---- Empresa ----
   Uma secção por empresa: as contas do tipo «empresa» ligadas a uma área
   (hoje a Cúpula Arejada, que é a Kids & Nits Amadora). Faturação = o que
   entra nas contas da empresa; resultado = entradas menos despesas. */
function inEmpresas(box, d) {
  var pat = d.pat && !d.pat.erro ? d.pat : null;
  if (!pat) return;
  var por = {};
  (pat.contas || []).forEach(function (c) { if (c.tipo === 'empresa' && c.context_id && c.ativo !== false) (por[c.context_id] = por[c.context_id] || []).push(c); });
  var ids = Object.keys(por);
  if (!ids.length) { clear(box); return; }
  IN.emp = IN.emp || {};
  /* Por empresa, uma leitura por mês visto ('agora' = o corrente). O
     break-even é o mesmo para todos os meses e fica ao lado. */
  var mes = IN.mes, chave = mes || 'agora', ano = inRef().slice(0, 4);
  var avisar = function () { if (IN.redesenhar) IN.redesenhar(); };
  ids.forEach(function (id) {
    var E = IN.emp[id] = IN.emp[id] || { m: {}, mov: {} };
    /* Os movimentos lêem-se por ano (até hoje, no ano corrente): servem
       todos os meses desse ano, e cada mês tira de lá os seus. */
    if (!E.mov[ano]) {
      var a = E.mov[ano] = { j: null }, fimAno = ano + '-12-31';
      inLer('/api/financas/movimentos?area=' + id + '&ambito=tudo&de=' + ano + '-01-01&ate=' + (fimAno < inHoje() ? fimAno : inHoje()) + '&limite=5000').then(function (j) { a.j = j; }, function (er) { a.j = { erro: er.message }; }).then(avisar);
    }
    if (E.m[chave]) return;
    var e = E.m[chave] = { res: null, sal: null };
    inLer('/api/financas/resumo?ambito=tudo&area=' + id + (mes ? '&mes=' + mes : '')).then(function (j) { e.res = j; }, function (er) { e.res = { erro: er.message }; }).then(avisar);
    /* O saldo como fechou esse mês: o mesmo dos Relatórios › Saldo e
       movimentos. Se o relatório não for o desta empresa, não se mostra. */
    var emp = por[id][0] && por[id][0].empresa_id;
    if (mes) {
      if (!emp) e.sal = { erro: 'sem empresa' };
      else inLer('/api/financas/relatorios?ambito=empresa:' + emp + '&de=' + mes + '&ate=' + mes).then(function (j) {
        e.sal = j && j.ambito === 'empresa:' + emp && j.saldo && j.saldo.fim ? j.saldo.fim : { erro: 'sem saldo' };
      }, function (er) { e.sal = { erro: er.message }; }).then(avisar);
    }
  });
  clear(box);
  ids.forEach(function (id) { inEmpresa(box, Number(id), por[id], IN.emp[id], IN.emp[id].m[chave], d); });
}
function inEmpresa(box, id, contas, E, e, d) {
  var ctx = ((window.G && G.contextos) || []).filter(function (c) { return c.id === id; })[0];
  var nome = ctx ? ctx.name : 'Empresa';
  var corpo = el('div', 'in-corpo');
  box.appendChild(inSecao('Empresa · ' + nome, 'faturação, despesas e resultado', '#2B4A3F', 'empresa-' + id, corpo));
  box.appendChild(corpo);
  box = corpo;
  var res = e.res && !e.res.erro ? e.res : null;
  var hoje = inHoje(), mes = IN.mes, ref = inRef(), ano = ref.slice(0, 4);
  var serie = res ? (res.serie || []) : [];
  var doAno = serie.filter(function (x) { return x.mes.slice(0, 4) === ano; });
  var fatAno = doAno.reduce(function (s, x) { return s + x.entradas; }, 0), despAno = doAno.reduce(function (s, x) { return s + x.despesas; }, 0);
  var k = res ? res.kpi : null;
  var saldo = contas.reduce(function (s, c) { return s + (Number(c.saldo) || 0); }, 0);
  var ts = ((window.G && G.tasks) || []).filter(function (t) { return t.context_id === id && t.tipo === 'pagamento' && t.status !== 'concluida' && t.status !== 'cancelada' && t.due_on && inDias(t.due_on) <= 14; });
  var aPagar = ts.reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0);
  var irArea = function () { var a = (window.AE_AREAS || []).filter(function (x) { return x.view === 'profissional'; })[0]; show('profissional'); };
  var kp = el('div', 'in-kpis k6');
  kp.appendChild(inKpi('Faturação de ' + (res ? inMes(res.mes, true) : '…'), k ? inEur(k.entradas) : '…', k ? 'média ' + inEur(k.entradas_media) + '/mês' : '', irArea, 'emp'));
  kp.appendChild(inKpi(mes ? 'Despesas de ' + inMes(mes, true) : 'Despesas do mês', k ? inEur(k.despesas) : '…', k ? 'média ' + inEur(k.despesas_media) + '/mês' : '', irArea, null, k && k.despesas > k.despesas_media * 1.25 ? 'bad' : ''));
  kp.appendChild(inKpi(mes ? 'Resultado de ' + inMes(mes, true) : 'Resultado do mês', k ? inEur(k.entradas - k.despesas) : '…', k ? (k.entradas - k.despesas >= 0 ? 'lucro' : 'prejuízo') : '', irArea, null, k ? (k.entradas >= k.despesas ? 'good' : 'bad') : ''));
  kp.appendChild(inKpi('Resultado de ' + ano, res ? inEur(fatAno - despAno) : '…', res ? 'faturou ' + inEurK(fatAno) + ' · gastou ' + inEurK(despAno) : '', irArea, null, res ? (fatAno >= despAno ? 'good' : 'bad') : ''));
  var nContas = contas.length + (contas.length === 1 ? ' conta' : ' contas');
  if (!mes) kp.appendChild(inKpi('Saldo em conta', inEur(saldo), nContas, inFin('iban')));
  else kp.appendChild(inKpi('Saldo a ' + inDiaCurto(inFimMes(mes)), !e.sal ? '…' : e.sal.erro ? '—' : inEur(e.sal.saldo), e.sal && e.sal.erro ? 'não foi possível ler' : nContas, inFin('iban')));
  kp.appendChild(inKpi('A pagar (14 dias)' + (mes ? ' · hoje' : ''), inEur(aPagar), ts.length + (ts.length === 1 ? ' pagamento' : ' pagamentos') + (aPagar > saldo ? ' · acima do saldo' : ''), inIr('tarefas'), null, aPagar > saldo ? 'bad' : ''));
  box.appendChild(kp);

  var g = el('div', 'in-grid2');
  box.appendChild(g);
  /* Faturação e despesas, 12 meses */
  var c1 = inCartao('Faturação e despesas', 'Movimentos', irArea);
  clear(c1.corpo);
  if (!res) c1.corpo.appendChild(el('p', 'in-vazio', e.res && e.res.erro ? 'Não foi possível ler.' : 'A ler…'));
  else inGrafico(c1.corpo, serie.slice(-12), ['#2B4A3F', '#C46A1F'], ['Faturação', 'Despesas'], function (x) { return inMes(x.mes, true) + ': faturou ' + inEur(x.entradas) + ', gastou ' + inEur(x.despesas) + ', resultado ' + inEur(x.entradas - x.despesas); },
    [doAno.filter(function (x) { return x.entradas >= x.despesas; }).length + ' de ' + doAno.length + ' meses com lucro em ' + ano, 'margem ' + ano + ': ' + (fatAno ? Math.round((fatAno - despAno) / fatAno * 100) + '%' : '—')]);
  g.appendChild(c1);
  /* Onde vai o dinheiro, no mês à vista ou no ano dele (escolhe-se no
     cartão; um mês passado abre no mês, o corrente no ano); e o que está
     para pagar. */
  var modo = IN.onde || (mes ? 'mes' : 'ano');
  var c2 = inCartao(mes ? 'Onde foi o dinheiro' : 'Onde vai o dinheiro', null);
  var seg = el('div', 'in-seg');
  [['mes', inMes(ref, true)], ['ano', ano]].forEach(function (x) {
    var b = el('button', x[0] === modo ? 'on' : null, x[1]); b.type = 'button'; b.setAttribute('aria-pressed', x[0] === modo ? 'true' : 'false');
    b.addEventListener('click', function () { IN.onde = x[0]; if (IN.redesenhar) IN.redesenhar(); });
    seg.appendChild(b);
  });
  c2.querySelector('header').appendChild(seg);
  clear(c2.corpo);
  var mj = E.mov[ano] && E.mov[ano].j, ateDia = inFimMes(ref);
  var mov = mj && !mj.erro ? (mj.movimentos || []) : null;
  if (!mov) c2.corpo.appendChild(el('p', 'in-vazio', mj && mj.erro ? 'Não foi possível ler.' : 'A ler…'));
  else {
    var cats = {}, base = d.base && !d.base.erro ? d.base : null, porId = {};
    ((base && base.categorias) || []).forEach(function (c) { porId[c.id] = c; });
    mov.forEach(function (m) { if (m.valor >= 0 || m.natureza === 'transferencia') return; var dia = String(m.data).slice(0, 10); if (dia > ateDia || (modo === 'mes' && dia.slice(0, 7) !== ref)) return; var c = porId[m.categoria_id], n = c ? c.nome : 'Sem categoria'; cats[n] = (cats[n] || 0) - m.valor; });
    var ls = Object.keys(cats).map(function (n) { return [n, cats[n]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var tot = ls.reduce(function (s, x) { return s + x[1]; }, 0) || 1, mx = ls.length ? ls[0][1] : 1;
    if (!ls.length) c2.corpo.appendChild(el('p', 'in-vazio', 'Sem despesas em ' + (modo === 'mes' ? inMes(ref, true) : ano) + '.'));
    ls.slice(0, 6).forEach(function (x) {
      var l = el('div', 'in-linha'); l.appendChild(el('span', 'n', x[0])); l.appendChild(el('span', 'v', inEur(x[1]) + ' · ' + Math.round(x[1] / tot * 100) + '%'));
      l.appendChild(inBarra(x[1] / mx * 100, '#C46A1F')); l.addEventListener('click', irArea); c2.corpo.appendChild(l);
    });
    if (ts.length && !mes) {
      c2.corpo.appendChild(el('p', 'in-vazio', 'Para pagar nos próximos 14 dias'));
      ts.sort(function (a, b) { return a.due_on < b.due_on ? -1 : 1; }).slice(0, 5).forEach(function (t) {
        var r = el('div', 'in-alerta ' + (t.due_on < hoje ? 'bad' : inDias(t.due_on) <= 3 ? 'warn' : 'info'));
        r.appendChild(el('i')); r.appendChild(el('span', 'n', t.title)); r.appendChild(el('span', 'v', t.amount ? inEur(t.amount) : ''));
        r.appendChild(el('small', null, t.due_on < hoje ? 'em atraso desde ' + new Date(t.due_on + 'T00:00:00').toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }) : inDias(t.due_on) === 0 ? 'hoje' : 'daqui a ' + inDias(t.due_on) + ' dias'));
        r.addEventListener('click', inIr('tarefas')); c2.corpo.appendChild(r);
      });
    }
  }
  g.appendChild(c2);

  /* Cash-flow mensal e break-even (26 dez 2026). O break-even é a mediana
     das despesas mensais desde que a empresa começou a faturar: a mediana
     não se deixa levar por um mês de investimento (obras, equipamento). */
  var c3 = inCartao('Vendas mês a mês e break-even', 'Operação & break-even', function () {
    show('financas');
    if (window.FN) { FN.aba.financas = 'relatorios'; if (window.RL) { RL.ambito = 'empresa:' + (contas[0] && contas[0].empresa_id); RL.vista = 'operacao'; } if (typeof fnRender === 'function') fnRender('financas'); }
  });
  c3.style.marginTop = '14px';
  clear(c3.corpo);
  var empId = contas[0] && contas[0].empresa_id;
  /* O mesmo break-even dos Relatórios › Operação: custos fixos a dividir pela
     margem, com a configuração que lá se faz. Lê-se uma vez por desenho da página. */
  if (!empId || typeof rlBreakEvenEmpresa !== 'function') c3.corpo.appendChild(el('p', 'in-vazio', 'Sem a configuração da operação desta empresa.'));
  else if (E.be === undefined) {
    c3.corpo.appendChild(el('p', 'in-vazio', 'A calcular…'));
    E.be = null;
    if (window.FN && !FN.base && d.base && !d.base.erro) FN.base = d.base;
    var correr = function (n) {
      if (window.FN && !FN.base) { if (n < 40) setTimeout(function () { correr(n + 1); }, 250); return; }
      rlBreakEvenEmpresa(empId).then(function (r) { E.be = r || { erro: 'sem dados' }; }, function (er) { E.be = { erro: er.message }; }).then(function () { if (IN.redesenhar) IN.redesenhar(); });
    };
    correr(0);
  } else if (E.be === null) c3.corpo.appendChild(el('p', 'in-vazio', 'A calcular…'));
  else if (E.be.erro) c3.corpo.appendChild(el('p', 'in-vazio', 'Não foi possível calcular o break-even.'));
  else inBreakEven(c3.corpo, E.be, ref);
  box.appendChild(c3);
}
/* ate = o último mês do gráfico (o que está à vista no Início); os doze
   meses que mostra acabam aí. «A decorrer» é sempre o mês de hoje. */
function inBreakEven(box, r, ate) {
  var hoje = inHoje().slice(0, 7), be = r.be;
  var fim = ate && ate < hoje ? ate : hoje;
  var idx = []; r.meses.forEach(function (k, i) { if (k <= fim) idx.push(i); });
  idx = idx.slice(-12);
  var fech = idx.filter(function (i) { return r.meses[i] < hoje && r.naMedia[i]; });
  var ult3 = fech.slice(-3), v3 = ult3.length ? ult3.reduce(function (t, i) { return t + r.vendas[i]; }, 0) / ult3.length : 0;
  var acima = be ? fech.filter(function (i) { return r.vendas[i] >= be; }).length : 0;
  var mini = el('div', 'in-mini'); mini.style.gridTemplateColumns = 'repeat(4,1fr)';
  [['Break-even mensal' + r.tagV, be ? inEur(be) : 'sem margem', ''],
   ['Vendas médias (3 meses)', inEur(v3) + (be ? ' · ' + Math.round(v3 / be * 100) + '%' : ''), be && v3 >= be ? 'good' : 'bad'],
   [be && v3 >= be ? 'Acima do break-even' : 'Falta por mês', be ? inEur(Math.abs(v3 - be)) : '—', be && v3 >= be ? 'good' : 'bad'],
   ['Meses acima', acima + ' de ' + fech.length, fech.length && acima >= fech.length / 2 ? 'good' : 'bad']].forEach(function (x) {
    var dv = el('div'); dv.appendChild(el('span', null, x[0])); dv.appendChild(el('b', x[2], x[1])); mini.appendChild(dv);
  });
  box.appendChild(mini);
  var W = 900, H = 192, base = 150, topo = 18, n = idx.length || 1, gw = W / n, bw = Math.min(30, gw - 14);
  var mx = Math.max.apply(null, idx.map(function (i) { return r.vendas[i]; }).concat([(be || 0) * 1.15, 1]));
  var y = function (v) { return base - (base - topo) * v / mx; };
  var p = [], acum = 0;
  for (var k = 1; k <= 3; k++) { var yy = base - (base - topo) * k / 3; p.push('<line x1="0" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--line-soft)" stroke-dasharray="2 4"/>'); }
  idx.forEach(function (i, j) {
    var mes = r.meses[i], v = r.vendas[i], ro = r.vendasN[i] - r.varis[i] - r.fixos[i], aMeio = mes >= hoje;
    if (r.naMedia[i] || aMeio) acum += ro;
    var cx = j * gw + gw / 2, pc = be ? v / be : 0;
    var cor = !v ? 'var(--line)' : pc >= 1 ? '#2B4A3F' : pc >= 0.7 ? '#D08A1E' : '#C46A1F';
    p.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, base - y(v)).toFixed(1) + '" rx="4" fill="' + cor + '"' + (aMeio ? ' fill-opacity=".55"' : '') + '><title>' + inMes(mes, true) + ': vendas ' + inEur(v) + (be ? ' (' + Math.round(pc * 100) + '% do break-even)' : '') + ' · resultado da operação ' + inEur(ro) + (aMeio ? ' · mês a decorrer' : '') + '</title></rect>');
    if (v) p.push('<text x="' + cx.toFixed(1) + '" y="' + (y(v) - 5).toFixed(1) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="var(--ink-2)">' + inEurK(v).replace(' €', '') + '</text>');
    p.push('<text x="' + cx.toFixed(1) + '" y="' + (base + 15) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="var(--muted)">' + inMes(mes) + '</text>');
    if (Math.abs(ro) >= 0.5) p.push('<text x="' + cx.toFixed(1) + '" y="' + (base + 31) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" font-weight="600" fill="' + (ro >= 0 ? 'var(--good)' : 'var(--bad)') + '">' + (ro >= 0 ? '+' : '−') + inEurK(Math.abs(ro)).replace(' €', '') + '</text>');
  });
  if (be) {
    var yb = y(be);
    p.push('<line x1="0" x2="' + W + '" y1="' + yb.toFixed(1) + '" y2="' + yb.toFixed(1) + '" stroke="var(--bad)" stroke-width="1.5" stroke-dasharray="6 4"/>');
    p.push('<rect x="' + (W - 150) + '" y="' + (yb - 18).toFixed(1) + '" width="150" height="16" rx="4" fill="var(--surface)"/>');
    p.push('<text x="' + (W - 4) + '" y="' + (yb - 6).toFixed(1) + '" text-anchor="end" font-family="var(--mono)" font-size="11" font-weight="600" fill="var(--bad)">break-even ' + inEur(be) + '</text>');
  }
  p.push('<line x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '" stroke="var(--line)"/>');
  var gr = el('div', 'in-graf'); gr.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Vendas mensais e break-even">' + p.join('') + '</svg>';
  box.appendChild(gr);
  var leg = el('div', 'in-leg');
  leg.innerHTML = '<span><i style="background:#2B4A3F"></i>pagou tudo</span><span><i style="background:#D08A1E"></i>≥ 70 %</span><span><i style="background:#C46A1F"></i>abaixo</span><span>por baixo de cada mês: resultado da operação</span><span>vendas' + r.tagV + ', break-even = custos fixos ÷ margem, como nos Relatórios › Operação</span>';
  box.appendChild(leg);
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
  show = function (v) { _inShow(v); document.body.classList.toggle('in-on', v === 'inicio'); if (v === 'inicio') { try { inDesenhar(); } catch (e) { console.error('[farol] inicio', e); } } };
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
