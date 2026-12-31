'use strict';
/* Farol - Viagens e lazer, separadores pensados para viagens (25 dez 2026).
 *
 * O Marco: «a visão geral deve trazer gráficos e KPIs, a agenda a lista das
 * viagens por datas e o calendário, as despesas agregadas por viagem, os
 * documentos os usados nas viagens». O molde comum das áreas (tarefas,
 * pagamentos, papéis) não servia a uma área que vive de viagens.
 *
 * Aqui só se desenha: os dados são os do /api/viagens (VG.d, lido pelo
 * viagens.js), os papéis do arranque (D.documents) e a agenda (D.events).
 * Movimentos, Pessoas e Notas continuam os do molde; o separador Viagens
 * continua o do viagens.js. «Tarefas e pagamentos» na Visão geral mostra o
 * molde antigo, para não se perder nada.
 */
var VA = { pag: 'geral', ano: null, vista: 'lista', mes: null };
var VA_TABS = { 'Visão geral': 'geral', 'Agenda': 'agenda', 'Despesas': 'despesas', 'Documentos': 'documentos' };
var VA_CORES = ['#14213D', '#C46A1F', '#3E6FB0', '#2E8B57', '#8C7BC4', '#B5525C', '#93A3A4', '#D9A441'];

var VA_CSS = [
  '.va{display:flex;flex-direction:column;gap:14px}',
  '.va-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}',
  '@media (max-width:1100px){.va-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}',
  '@media (max-width:560px){.va-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}',
  '.va-kpi{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;min-width:0}',
  '.va-kpi.hero{background:var(--navy,#14213D);border-color:var(--navy,#14213D);color:#fff}',
  '.va-kpi span{display:block;font-family:var(--mono);font-size:.5625rem;letter-spacing:.09em;text-transform:uppercase;color:var(--muted)}',
  '.va-kpi.hero span{color:rgba(255,255,255,.6)}',
  '.va-kpi b{display:block;font-family:var(--mono);font-size:1.4rem;font-weight:500;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.va-kpi.hero b{color:var(--ambar,#F3C27A)}',
  '.va-kpi small{display:block;font-size:.75rem;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.va-kpi.hero small{color:rgba(255,255,255,.7)}',
  '.va-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}',
  '@media (max-width:900px){.va-grid{grid-template-columns:1fr}}',
  '.va-grid > .card,.va > .card{margin:0;min-width:0}',
  '.va-topo{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
  '.va-topo .va-esp{flex:1}',
  '.va-seg{display:inline-flex;border:1px solid var(--line);border-radius:999px;padding:2px;background:var(--surface-2)}',
  '.va-seg button{font:inherit;font-size:.8125rem;font-weight:600;border:0;background:none;padding:6px 14px;border-radius:999px;cursor:pointer;color:var(--muted)}',
  '.va-seg button.on{background:var(--surface);color:var(--ink);box-shadow:var(--shadow)}',
  '.va-linha{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 12px;align-items:center;padding:9px 0;border-top:1px solid var(--line-soft);cursor:pointer}',
  '.va-linha:first-child{border-top:0}',
  '.va-linha .n{font-size:.8125rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.va-linha .v{font-family:var(--mono);font-size:.75rem;color:var(--ink-2);white-space:nowrap}',
  '.va-linha .bar{grid-column:1/-1;height:8px;position:relative}',
  '.va-linha .bar .orc{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--ink);border-radius:1px}',
  '.va-linha small{grid-column:1/-1;font-size:.6875rem;color:var(--muted)}',
  '.va-graf svg{display:block;width:100%;height:auto}',
  '.va-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.6875rem;color:var(--muted);margin-top:8px}',
  '.va-leg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:-1px}',
  '.va-vazio{font-size:.8125rem;color:var(--muted);padding:6px 0}',
  '.va-grupo{font-family:var(--mono);font-size:.625rem;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);margin:14px 0 4px}',
  '.va-grupo:first-child{margin-top:0}',
  '.va-viagem{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:10px 0;border-top:1px solid var(--line-soft);cursor:pointer}',
  '.va-viagem:hover .t b{text-decoration:underline}',
  '.va-viagem .f{width:64px;height:48px;border-radius:8px;background:var(--navy,#14213D) center/cover no-repeat;display:grid;place-items:center;color:#fff;font-family:var(--mono);font-size:.75rem}',
  '.va-viagem .t b{display:block;font-size:.875rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.va-viagem .t small{display:block;font-size:.75rem;color:var(--muted)}',
  '.va-viagem .v{text-align:right;font-family:var(--mono);font-size:.8125rem;white-space:nowrap}',
  '.va-viagem .v small{display:block;font-size:.6875rem;color:var(--muted)}',
  '.va-pill{display:inline-block;font-size:.6875rem;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--surface-2);color:var(--ink-2);margin-left:6px}',
  '.va-pill.agora{background:var(--ambar,#F3C27A);color:#3D2503}',
  '.va-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--line)}',
  '.va-cal > div{background:var(--surface);min-height:92px;padding:6px;display:flex;flex-direction:column;gap:3px;min-width:0}',
  '.va-cal > div.cab{min-height:0;padding:6px;font-family:var(--mono);font-size:.625rem;text-transform:uppercase;color:var(--muted);text-align:center;background:var(--surface-2)}',
  '.va-cal > div.fora{background:var(--surface-2)}.va-cal > div.fora .d{opacity:.4}',
  '.va-cal > div.fds{background:color-mix(in srgb,var(--surface-2) 60%,var(--surface))}',
  '.va-cal .d{font-family:var(--mono);font-size:.75rem;color:var(--ink-2)}',
  '.va-cal > div.hoje .d{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--ink);color:var(--surface)}',
  '.va-cal .tr{font-size:.6875rem;font-weight:600;color:#fff;border-radius:4px;padding:2px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}',
  '.va-cal .ev{font-size:.6875rem;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-left:2px solid var(--accent);padding-left:4px}',
  '@media (max-width:640px){.va-cal > div{min-height:58px;padding:3px}.va-cal .tr{font-size:.5625rem;padding:1px 3px}.va-cal .ev{display:none}}',
  '.va-tab{width:100%;border-collapse:collapse;font-size:.8125rem}',
  '.va-tab th{font-family:var(--mono);font-size:.625rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);text-align:left;font-weight:500;padding:6px 8px;border-bottom:1px solid var(--line)}',
  '.va-tab td{padding:9px 8px;border-bottom:1px solid var(--line-soft);vertical-align:middle}',
  '.va-tab td.r,.va-tab th.r{text-align:right;font-family:var(--mono);white-space:nowrap}',
  '.va-tab tr.clic{cursor:pointer}.va-tab tr.clic:hover td{background:var(--surface-2)}',
  '.va-tab tr.det td{background:var(--surface-2);font-size:.75rem;color:var(--ink-2)}',
  '.va-tab tfoot td{font-weight:700;border-bottom:0}',
  '.va-scroll{overflow-x:auto}',
  '.va-doc{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:2px 10px;align-items:center;padding:8px 0;border-top:1px solid var(--line-soft)}',
  '.va-doc:first-child{border-top:0}',
  '.va-doc .ic{width:28px;height:28px;border-radius:7px;background:var(--surface-2);display:grid;place-items:center;font-size:.875rem}',
  '.va-doc b{display:block;font-size:.8125rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.va-doc small{display:block;font-size:.6875rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.va-doc a,.va-doc button{font:inherit;font-size:.75rem;font-weight:600;color:var(--accent-ink);background:none;border:0;cursor:pointer;text-decoration:none;white-space:nowrap}'
].join('\n');

/* ---------------------------- utilitarios ---------------------------- */
function vaEstilo(){ if (!document.getElementById('vaCss')){ var s = document.createElement('style'); s.id = 'vaCss'; s.textContent = VA_CSS; document.head.appendChild(s); } }
function vaHoje(){ return (window.D && D.meta && D.meta.today) || new Date().toISOString().slice(0, 10); }
function vaDt(s){ return new Date(s + 'T00:00:00'); }
function vaDias(a, b){ return Math.round((vaDt(b) - vaDt(a)) / 864e5); }
function vaEur(n){ return Math.round(Number(n || 0)).toLocaleString('pt-PT') + ' €'; }
function vaCurta(s){ return typeof vgCurta === 'function' ? vgCurta(s) : s; }
function vaDatas(v){
  var a = vaDt(v.inicio), b = vaDt(v.fim);
  var mes = function(d){ return d.toLocaleDateString('pt-PT', { month: 'short' }).replace('.', ''); };
  if (v.inicio === v.fim) return a.getDate() + ' ' + mes(a) + ' ' + a.getFullYear();
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return a.getDate() + '–' + b.getDate() + ' ' + mes(b) + ' ' + b.getFullYear();
  return a.getDate() + ' ' + mes(a) + (a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : '') + ' – ' + b.getDate() + ' ' + mes(b) + ' ' + b.getFullYear();
}
function vaNoites(v){ return vaDias(v.inicio, v.fim); }
function vaDuracao(v){ var n = vaDias(v.inicio, v.fim) + 1; return n + (n === 1 ? ' dia' : ' dias'); }
function vaGasto(v){ return v.itens.filter(function(i){ return i.tipo === 'despesa'; }).reduce(function(s, i){ return s + Number(i.valor || 0); }, 0); }
function vaPrevisto(v){ return v.itens.filter(function(i){ return i.tipo === 'reserva' && !i.pago && i.valor != null && i.estado !== 'nao_precisa'; }).reduce(function(s, i){ return s + Number(i.valor || 0); }, 0); }
function vaEstado(v){ var h = vaHoje(); return v.fim < h ? 'passada' : v.inicio > h ? 'proxima' : 'agora'; }
function vaCor(v){ var vs = (VG.d && VG.d.viagens) || []; var i = vs.map(function(x){ return x.id; }).sort(function(a, b){ return a - b; }).indexOf(v.id); return VA_CORES[(i < 0 ? 0 : i) % VA_CORES.length]; }
function vaAbrirViagem(v){ if (typeof vgAbrir !== 'function') return; VG.id = v.id; VG.pag = 'roteiro'; if (typeof vgDiaInicial === 'function') vgDiaInicial(); vgAbrir(); }
function vaCard(titulo, sub){
  var c = el('div', 'card'), h = el('header');
  h.appendChild(el('h3', null, titulo));
  if (sub != null) h.appendChild(sub && sub.nodeType ? sub : el('span', 'mono', String(sub)));
  c.appendChild(h);
  return c;
}
function vaKpi(k, v, s, hero){ var d = el('div', 'va-kpi' + (hero ? ' hero' : '')); d.appendChild(el('span', null, k)); d.appendChild(el('b', null, v)); d.appendChild(el('small', null, s || '')); return d; }
function vaSeg(opcoes, atual, fn){
  var s = el('div', 'va-seg');
  opcoes.forEach(function(o){ var b = el('button', o[0] === atual ? 'on' : '', o[1]); b.type = 'button'; b.addEventListener('click', function(){ fn(o[0]); }); s.appendChild(b); });
  return s;
}
function vaAnos(){
  var vs = (VG.d && VG.d.viagens) || [], h = vaHoje().slice(0, 4), a = {};
  a[h] = 1; vs.forEach(function(v){ a[v.inicio.slice(0, 4)] = 1; });
  return Object.keys(a).sort().reverse();
}
function vaDoAno(ano){ return ((VG.d && VG.d.viagens) || []).filter(function(v){ return !ano || v.inicio.slice(0, 4) === ano || v.fim.slice(0, 4) === ano; }); }
function vaRedesenhar(){ if (VG.a && typeof aeRenderArea === 'function') aeRenderArea(VG.a); }
function vaFiltroAno(){
  var s = el('select', 'fn-sel'); s.setAttribute('aria-label', 'Ano');
  s.appendChild(new Option('Todos os anos', ''));
  vaAnos().forEach(function(a){ s.appendChild(new Option(a, a)); });
  s.value = VA.ano == null ? vaHoje().slice(0, 4) : VA.ano;
  s.addEventListener('change', function(){ VA.ano = s.value; vaRedesenhar(); });
  return s;
}
function vaAno(){ return VA.ano == null ? vaHoje().slice(0, 4) : VA.ano; }

/* ---------------------------- Visão geral ---------------------------- */
function vaGeral(box){
  var ano = vaAno(), vs = vaDoAno(ano), h = vaHoje();
  var topo = el('div', 'va-topo');
  topo.appendChild(vaFiltroAno());
  topo.appendChild(el('span', 'va-esp'));
  topo.appendChild(vgBtn('Tarefas e pagamentos da área', 'btn small', function(){ VA.pag = 'molde'; vaRedesenhar(); }));
  topo.appendChild(vgBtn('+ Nova viagem', 'btn primary small', function(){ if (typeof vgEditarViagem === 'function') vgEditarViagem(null); }));
  box.appendChild(topo);

  var todas = (VG.d && VG.d.viagens) || [];
  var prox = todas.filter(function(v){ return v.fim >= h; }).sort(function(a, b){ return a.inicio < b.inicio ? -1 : 1; })[0];
  var gasto = vs.reduce(function(s, v){ return s + vaGasto(v); }, 0);
  var dias = vs.reduce(function(s, v){
    var a = v.inicio < ano + '-01-01' && ano ? ano + '-01-01' : v.inicio, b = v.fim > ano + '-12-31' && ano ? ano + '-12-31' : v.fim;
    return s + vaDias(a, b) + 1;
  }, 0);
  var pessoasDias = vs.reduce(function(s, v){ return s + (vaDias(v.inicio, v.fim) + 1) * (v.pessoas || 1); }, 0);
  var orc = vs.reduce(function(s, v){ return s + (v.orcamento || 0); }, 0);
  var feitas = vs.filter(function(v){ return v.fim < h; });
  var k = el('div', 'va-kpis');
  k.appendChild(vaKpi('Próxima viagem', prox ? (prox.inicio <= h ? 'A decorrer' : vaDias(h, prox.inicio) + ' dias') : '—', prox ? prox.nome + ' · ' + vaCurta(prox.inicio) : 'nenhuma marcada', true));
  k.appendChild(vaKpi('Viagens ' + (ano || ''), String(vs.length), feitas.length + ' feitas · ' + (vs.length - feitas.length) + ' por fazer'));
  k.appendChild(vaKpi('Dias fora', String(dias), dias ? Math.round(dias / 365 * 1000) / 10 + '% do ano' : ''));
  k.appendChild(vaKpi('Gasto', vaEur(gasto), orc ? 'orçado ' + vaEur(orc) + ' · ' + Math.round(gasto / orc * 100) + '%' : 'sem orçamento'));
  k.appendChild(vaKpi('Média por viagem', vs.length ? vaEur(gasto / vs.length) : '—', vs.length ? vaEur(vs.reduce(function(s, v){ return s + vaPrevisto(v); }, 0)) + ' ainda por pagar' : ''));
  k.appendChild(vaKpi('Por dia e pessoa', pessoasDias ? vaEur(gasto / pessoasDias) : '—', pessoasDias ? pessoasDias + ' dias-pessoa' : ''));
  box.appendChild(k);

  var g = el('div', 'va-grid');
  box.appendChild(g);

  /* Gasto vs orçamento, por viagem */
  var c1 = vaCard('Gasto e orçamento por viagem', vs.length + (vs.length === 1 ? ' viagem' : ' viagens'));
  if (!vs.length) c1.appendChild(el('p', 'va-vazio', 'Sem viagens ' + (ano ? 'em ' + ano : '') + '.'));
  var mx = Math.max.apply(null, vs.map(function(v){ return Math.max(vaGasto(v) + vaPrevisto(v), v.orcamento || 0); }).concat([1]));
  vs.slice().sort(function(a, b){ return a.inicio < b.inicio ? -1 : 1; }).forEach(function(v){
    var gv = vaGasto(v), pv = vaPrevisto(v), l = el('div', 'va-linha');
    l.appendChild(el('span', 'n', v.nome));
    l.appendChild(el('span', 'v', vaEur(gv) + (v.orcamento ? ' / ' + vaEur(v.orcamento) : '')));
    var bar = el('div', 'bar'), s1 = el('span'), s2 = el('span');
    s1.style.width = (gv / mx * 100) + '%';
    s1.style.background = v.orcamento && gv > v.orcamento ? 'var(--bad)' : vaCor(v);
    bar.appendChild(s1);
    if (pv) { s2.style.cssText = 'position:absolute;top:0;bottom:0;left:' + (gv / mx * 100) + '%;width:' + (pv / mx * 100) + '%;background:repeating-linear-gradient(45deg,var(--line) 0 4px,transparent 4px 8px);border-radius:0'; bar.appendChild(s2); }
    if (v.orcamento) { var o = el('i', 'orc'); o.style.left = Math.min(99.5, v.orcamento / mx * 100) + '%'; o.title = 'orçamento ' + vaEur(v.orcamento); bar.appendChild(o); }
    l.appendChild(bar);
    l.appendChild(el('small', null, vaDatas(v) + ' · ' + vaDuracao(v) + (pv ? ' · ' + vaEur(pv) + ' por pagar' : '') + (v.orcamento ? (gv > v.orcamento ? ' · ' + vaEur(gv - v.orcamento) + ' acima' : ' · sobram ' + vaEur(v.orcamento - gv)) : '')));
    l.addEventListener('click', function(){ vaAbrirViagem(v); });
    c1.appendChild(l);
  });
  if (vs.length) { var lg = el('div', 'va-leg'); lg.innerHTML = '<span><i style="background:var(--navy,#14213D)"></i>gasto</span><span><i style="background:repeating-linear-gradient(45deg,var(--line) 0 3px,transparent 3px 6px);border:1px solid var(--line)"></i>reservado por pagar</span><span><i style="background:var(--ink);width:2px"></i>orçamento</span>'; c1.appendChild(lg); }
  g.appendChild(c1);

  /* Em quê */
  var cats = {};
  vs.forEach(function(v){ v.itens.forEach(function(i){ if (i.tipo === 'despesa') cats[i.categoria || 'Outros'] = (cats[i.categoria || 'Outros'] || 0) + Number(i.valor || 0); }); });
  var cl = Object.keys(cats).map(function(c){ return [c, cats[c]]; }).sort(function(a, b){ return b[1] - a[1]; });
  var c2 = vaCard('Em quê', vaEur(gasto));
  if (!cl.length) c2.appendChild(el('p', 'va-vazio', 'Ainda sem despesas registadas nas viagens.'));
  else {
    var tira = el('div'); tira.style.cssText = 'display:flex;height:14px;border-radius:7px;overflow:hidden;margin:4px 0 10px';
    cl.forEach(function(x, i){ var s = el('span'); s.style.cssText = 'flex:' + x[1] + ' 0 0;background:' + VA_CORES[i % VA_CORES.length]; s.title = x[0] + ' · ' + vaEur(x[1]); tira.appendChild(s); });
    c2.appendChild(tira);
    cl.forEach(function(x, i){
      var l = el('div', 'va-linha'); l.style.cursor = 'default';
      var n = el('span', 'n'); var dot = el('i'); dot.style.cssText = 'display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:8px;background:' + VA_CORES[i % VA_CORES.length]; n.appendChild(dot); n.appendChild(document.createTextNode(x[0]));
      l.appendChild(n); l.appendChild(el('span', 'v', vaEur(x[1]) + ' · ' + Math.round(x[1] / (gasto || 1) * 100) + '%'));
      c2.appendChild(l);
    });
  }
  g.appendChild(c2);

  /* Dias fora por mês */
  var c3 = vaCard('Dias fora por mês', ano || 'todos os anos');
  var meses = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  vs.forEach(function(v){ for (var d = vaDt(v.inicio); d <= vaDt(v.fim); d.setDate(d.getDate() + 1)) { if (!ano || String(d.getFullYear()) === ano) meses[d.getMonth()]++; } });
  var W = 520, H = 160, base = 130, top = 16, gw = W / 12, bw = gw - 12, mxm = Math.max.apply(null, meses.concat([1])), p = [];
  meses.forEach(function(n, i){
    var hh = (base - top) * n / mxm, x = i * gw + 6;
    p.push('<rect x="' + x + '" y="' + (base - Math.max(n ? 2 : 0, hh)) + '" width="' + bw + '" height="' + Math.max(n ? 2 : 0, hh) + '" rx="4" fill="var(--navy,#14213D)"><title>' + n + ' dias</title></rect>');
    if (n) p.push('<text x="' + (x + bw / 2) + '" y="' + (base - hh - 5) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="var(--ink-2)">' + n + '</text>');
    p.push('<text x="' + (x + bw / 2) + '" y="' + (base + 16) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="var(--muted)">' + VG_MESES[i] + '</text>');
  });
  p.push('<line x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '" stroke="var(--line)"/>');
  var gr = el('div', 'va-graf'); gr.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Dias fora por mês">' + p.join('') + '</svg>';
  c3.appendChild(gr);
  g.appendChild(c3);

  /* Por tratar, em todas as viagens que ainda não acabaram */
  var c4 = vaCard('Por tratar', null);
  var pend = [];
  todas.filter(function(v){ return v.fim >= h; }).forEach(function(v){
    v.itens.forEach(function(i){
      if (i.tipo === 'reserva' && (i.estado === 'a_tratar' || i.estado === 'pedida')) pend.push([v, i, i.estado === 'a_tratar' ? 'Reserva por fazer' : 'À espera de confirmação']);
      else if (i.tipo === 'reserva' && !i.pago && i.valor != null && i.estado === 'confirmada') pend.push([v, i, 'Por pagar · ' + vaEur(i.valor)]);
      else if (i.tipo === 'lista' && !i.feito && i.limite && i.limite <= h) pend.push([v, i, 'Da lista, com prazo']);
    });
  });
  if (!pend.length) c4.appendChild(el('p', 'va-vazio', '✓ Nada por tratar nas próximas viagens.'));
  pend.slice(0, 10).forEach(function(x){
    var l = el('div', 'va-linha');
    l.appendChild(el('span', 'n', x[1].titulo));
    l.appendChild(el('span', 'v', x[0].nome));
    l.appendChild(el('small', null, x[2] + (x[1].limite ? ' · até ' + vaCurta(x[1].limite) : '')));
    l.addEventListener('click', function(){ VG.id = x[0].id; VG.pag = x[1].tipo === 'lista' ? 'listas' : 'reservas'; vgAbrir(); });
    c4.appendChild(l);
  });
  g.appendChild(c4);
}

/* ------------------------------- Agenda ------------------------------- */
function vaAreaIds(){
  var a = VG.a && typeof aeArea === 'function' ? aeArea(VG.a) : null;
  if (!a) return [];
  var cs = (window.G && G.contextos) || [], ids = [a.id], mudou = true;
  while (mudou) { mudou = false; cs.forEach(function(c){ if (c.parent_id && ids.indexOf(c.parent_id) >= 0 && ids.indexOf(c.id) < 0) { ids.push(c.id); mudou = true; } }); }
  return ids;
}
function vaAgenda(box){
  var topo = el('div', 'va-topo');
  topo.appendChild(vaSeg([['lista', 'Lista'], ['calendario', 'Calendário']], VA.vista, function(k){ VA.vista = k; vaRedesenhar(); }));
  topo.appendChild(el('span', 'va-esp'));
  topo.appendChild(vgBtn('+ Nova viagem', 'btn primary small', function(){ if (typeof vgEditarViagem === 'function') vgEditarViagem(null); }));
  box.appendChild(topo);
  if (VA.vista === 'calendario') return vaCalendario(box);
  var vs = ((VG.d && VG.d.viagens) || []).slice(), h = vaHoje();
  var card = vaCard('Viagens por datas', vs.length + (vs.length === 1 ? ' viagem' : ' viagens'));
  box.appendChild(card);
  if (!vs.length) { card.appendChild(el('p', 'va-vazio', 'Ainda sem viagens. Cria a primeira em «+ Nova viagem».')); return; }
  var grupos = [['agora', 'A decorrer'], ['proxima', 'Próximas'], ['passada', 'Já feitas']];
  grupos.forEach(function(gp){
    var l = vs.filter(function(v){ return vaEstado(v) === gp[0]; }).sort(function(a, b){ return gp[0] === 'passada' ? (a.inicio < b.inicio ? 1 : -1) : (a.inicio < b.inicio ? -1 : 1); });
    if (!l.length) return;
    card.appendChild(el('div', 'va-grupo', gp[1] + ' · ' + l.length));
    var ano = null;
    l.forEach(function(v){
      if (gp[0] === 'passada' && v.inicio.slice(0, 4) !== ano) { ano = v.inicio.slice(0, 4); card.appendChild(el('div', 'va-grupo', ano)); }
      var r = el('div', 'va-viagem');
      var f = el('div', 'f');
      if (v.foto) f.style.backgroundImage = 'url("' + String(v.foto).replace(/"/g, '%22') + '")';
      else { f.style.background = vaCor(v); f.textContent = vaDt(v.inicio).getDate() + ' ' + VG_MESES[vaDt(v.inicio).getMonth()]; }
      var t = el('div', 't'), b = el('b', null, v.nome);
      var st = vaEstado(v);
      if (st === 'agora') b.appendChild(el('span', 'va-pill agora', 'a decorrer'));
      else if (st === 'proxima') b.appendChild(el('span', 'va-pill', 'daqui a ' + vaDias(h, v.inicio) + ' dias'));
      t.appendChild(b);
      t.appendChild(el('small', null, vaDatas(v) + ' · ' + vaDuracao(v) + (v.destino ? ' · ' + v.destino : '') + ' · ' + (v.pessoas || 1) + (v.pessoas === 1 ? ' pessoa' : ' pessoas')));
      var val = el('div', 'v'), gv = vaGasto(v);
      val.appendChild(document.createTextNode(vaEur(gv)));
      val.appendChild(el('small', null, v.orcamento ? 'de ' + vaEur(v.orcamento) : 'gasto'));
      r.appendChild(f); r.appendChild(t); r.appendChild(val);
      r.addEventListener('click', function(){ vaAbrirViagem(v); });
      card.appendChild(r);
    });
  });
}
function vaCalendario(box){
  var h = vaHoje(), ym = VA.mes || h.slice(0, 7);
  var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1;
  var nav = el('div', 'va-topo');
  var mudar = function(n){ var d = new Date(y, m + n, 1); VA.mes = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); vaRedesenhar(); };
  nav.appendChild(vgBtn('‹', 'btn small', function(){ mudar(-1); }));
  var mt = new Date(y, m, 1).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }); var tit = el('b', null, mt.charAt(0).toUpperCase() + mt.slice(1)); tit.style.cssText = 'min-width:150px;text-align:center';
  nav.appendChild(tit);
  nav.appendChild(vgBtn('›', 'btn small', function(){ mudar(1); }));
  nav.appendChild(vgBtn('Hoje', 'btn small', function(){ VA.mes = null; vaRedesenhar(); }));
  /* Saltar para a próxima viagem */
  var prox = ((VG.d && VG.d.viagens) || []).filter(function(v){ return v.inicio.slice(0, 7) > ym; }).sort(function(a, b){ return a.inicio < b.inicio ? -1 : 1; })[0];
  if (prox) nav.appendChild(vgBtn('Próxima: ' + prox.nome + ' →', 'btn small', function(){ VA.mes = prox.inicio.slice(0, 7); vaRedesenhar(); }));
  var card = vaCard('Calendário', null);
  card.appendChild(nav);
  box.appendChild(card);
  var cal = el('div', 'va-cal'); cal.style.marginTop = '10px';
  ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].forEach(function(d){ cal.appendChild(el('div', 'cab', d)); });
  var primeiro = new Date(y, m, 1), desl = (primeiro.getDay() + 6) % 7;
  var ini = new Date(y, m, 1 - desl);
  var vs = (VG.d && VG.d.viagens) || [], ids = vaAreaIds();
  var evs = ((window.D && D.events) || []).filter(function(e){ return ids.indexOf(e.context_id) >= 0; });
  var iso2 = function(d){ return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  for (var i = 0; i < 42; i++) {
    var d = new Date(ini); d.setDate(ini.getDate() + i);
    var s = iso2(d);
    if (i >= 35 && d.getMonth() !== m) break;
    var c = el('div', (d.getMonth() !== m ? 'fora ' : '') + (d.getDay() === 0 || d.getDay() === 6 ? 'fds ' : '') + (s === h ? 'hoje' : ''));
    c.appendChild(el('span', 'd', String(d.getDate())));
    vs.filter(function(v){ return v.inicio <= s && v.fim >= s; }).forEach(function(v){
      var t = el('div', 'tr', (s === v.inicio || d.getDay() === 1) ? v.nome : '\u00a0');
      t.style.background = vaCor(v);
      if (s !== v.inicio && d.getDay() !== 1) t.style.borderTopLeftRadius = t.style.borderBottomLeftRadius = '0';
      if (s !== v.fim && d.getDay() !== 0) t.style.borderTopRightRadius = t.style.borderBottomRightRadius = '0';
      t.title = v.nome + ' · ' + vaDatas(v);
      t.addEventListener('click', function(){ vaAbrirViagem(v); });
      c.appendChild(t);
    });
    evs.filter(function(e){ return e.day <= s && (e.ends_on || e.day) >= s; }).slice(0, 2).forEach(function(e){ var x = el('div', 'ev', (e.at ? String(e.at).slice(0, 5) + ' ' : '') + e.title); x.title = e.title; c.appendChild(x); });
    cal.appendChild(c);
  }
  card.appendChild(cal);
  var noMes = vs.filter(function(v){ return v.inicio.slice(0, 7) <= ym && v.fim.slice(0, 7) >= ym; });
  if (noMes.length) {
    var lg = el('div', 'va-leg');
    noMes.forEach(function(v){ var sp = el('span'); var ii = el('i'); ii.style.background = vaCor(v); sp.appendChild(ii); sp.appendChild(document.createTextNode(v.nome + ' · ' + vaDatas(v))); lg.appendChild(sp); });
    card.appendChild(lg);
  }
}

/* ------------------------------ Despesas ------------------------------ */
function vaDespesas(box){
  var ano = vaAno(), vs = vaDoAno(ano).slice().sort(function(a, b){ return a.inicio < b.inicio ? 1 : -1; });
  var topo = el('div', 'va-topo'); topo.appendChild(vaFiltroAno()); box.appendChild(topo);
  var card = vaCard('Despesas por viagem', ano || 'todos os anos');
  box.appendChild(card);
  if (!vs.length) { card.appendChild(el('p', 'va-vazio', 'Sem viagens ' + (ano ? 'em ' + ano : '') + '.')); return; }
  var w = el('div', 'va-scroll'), t = el('table', 'va-tab');
  t.innerHTML = '<thead><tr><th>Viagem</th><th>Datas</th><th class="r">Orçamento</th><th class="r">Gasto</th><th class="r">Por pagar</th><th class="r">Desvio</th><th class="r">Por dia</th><th class="r">Por pessoa</th></tr></thead>';
  var tb = el('tbody'), T = { orc: 0, g: 0, p: 0, d: 0 };
  vs.forEach(function(v){
    var g = vaGasto(v), p = vaPrevisto(v), nd = vaDias(v.inicio, v.fim) + 1, desv = v.orcamento ? g + p - v.orcamento : null;
    T.orc += v.orcamento || 0; T.g += g; T.p += p; T.d += nd;
    var tr = el('tr', 'clic');
    var c0 = el('td'); var dot = el('i'); dot.style.cssText = 'display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:8px;background:' + vaCor(v); c0.appendChild(dot); c0.appendChild(el('b', null, v.nome));
    tr.appendChild(c0);
    tr.appendChild(el('td', null, vaDatas(v)));
    tr.appendChild(el('td', 'r', v.orcamento ? vaEur(v.orcamento) : '—'));
    tr.appendChild(el('td', 'r', vaEur(g)));
    tr.appendChild(el('td', 'r', p ? vaEur(p) : '—'));
    var cd = el('td', 'r', desv == null ? '—' : (desv > 0 ? '+' : '') + vaEur(desv)); if (desv != null) cd.style.color = desv > 0 ? 'var(--bad)' : 'var(--good)';
    tr.appendChild(cd);
    tr.appendChild(el('td', 'r', vaEur(g / nd)));
    tr.appendChild(el('td', 'r', vaEur(g / (v.pessoas || 1))));
    /* Carregar abre o detalhe por categoria; duplo clique abre a viagem. */
    var det = el('tr', 'det'); det.hidden = true;
    var dc = el('td'); dc.colSpan = 8;
    var cats = {};
    v.itens.forEach(function(i){ if (i.tipo === 'despesa') cats[i.categoria || 'Outros'] = (cats[i.categoria || 'Outros'] || 0) + Number(i.valor || 0); });
    var ks = Object.keys(cats).sort(function(a, b){ return cats[b] - cats[a]; });
    dc.appendChild(document.createTextNode(ks.length ? ks.map(function(k){ return k + ' ' + vaEur(cats[k]); }).join(' · ') : 'Sem despesas registadas.'));
    var ab = vgBtn('Abrir a viagem →', 'btn small', function(e){ e.stopPropagation(); VG.id = v.id; VG.pag = 'despesas'; vgAbrir(); }); ab.style.marginLeft = '12px';
    dc.appendChild(ab);
    det.appendChild(dc);
    tr.addEventListener('click', function(){ det.hidden = !det.hidden; });
    tb.appendChild(tr); tb.appendChild(det);
  });
  t.appendChild(tb);
  var tf = el('tfoot'), fr = el('tr');
  [['Total', ''], [vs.length + ' viagens · ' + T.d + ' dias', ''], [T.orc ? vaEur(T.orc) : '—', 'r'], [vaEur(T.g), 'r'], [T.p ? vaEur(T.p) : '—', 'r'], ['', 'r'], [T.d ? vaEur(T.g / T.d) : '—', 'r'], ['', 'r']].forEach(function(x){ fr.appendChild(el('td', x[1], x[0])); });
  tf.appendChild(fr); t.appendChild(tf);
  w.appendChild(t); card.appendChild(w);
  card.appendChild(el('p', 'va-vazio', 'Carrega numa viagem para ver em quê se gastou. «Por pagar» são reservas confirmadas que ainda não foram pagas; o desvio conta-as.'));

  /* Por ano: quanto se gasta em viagens */
  var anos = {};
  ((VG.d && VG.d.viagens) || []).forEach(function(v){ var a = v.inicio.slice(0, 4); anos[a] = (anos[a] || 0) + vaGasto(v); });
  var la = Object.keys(anos).sort();
  if (la.length > 1) {
    var c2 = vaCard('Por ano', null), mx = Math.max.apply(null, la.map(function(a){ return anos[a]; }).concat([1]));
    la.forEach(function(a){ var l = el('div', 'va-linha'); l.style.cursor = 'pointer'; l.appendChild(el('span', 'n', a)); l.appendChild(el('span', 'v', vaEur(anos[a]))); var b = el('div', 'bar'), s = el('span'); s.style.width = anos[a] / mx * 100 + '%'; b.appendChild(s); l.appendChild(b); l.addEventListener('click', function(){ VA.ano = a; vaRedesenhar(); }); c2.appendChild(l); });
    box.appendChild(c2);
  }
}

/* ----------------------------- Documentos ----------------------------- */
/* Os papéis de uma viagem: as reservas com referência ou ligação (bilhetes,
   confirmações) e os documentos do Farol desta área que caem perto das
   datas da viagem ou que lhe dizem o nome ou o destino. */
function vaNorm(s){ return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function vaDocumentos(box){
  var vs = ((VG.d && VG.d.viagens) || []).slice().sort(function(a, b){ return a.inicio < b.inicio ? 1 : -1; });
  var ids = vaAreaIds();
  var docs = ((window.D && D.documents) || []).filter(function(d){ return ids.indexOf(d.context_id) >= 0 && !d.arquivado_em; });
  var usados = {};
  var daViagem = function(v){
    var de = vaDt(v.inicio); de.setDate(de.getDate() - 120);
    var ate = vaDt(v.fim); ate.setDate(ate.getDate() + 30);
    var palavras = [v.nome, v.destino].concat((v.destino || '').split(/[,·\-–]/)).map(vaNorm).map(function(x){ return x.trim(); }).filter(function(x){ return x.length >= 4; });
    return docs.filter(function(d){
      var nm = vaNorm(d.name + ' ' + (d.entity || ''));
      if (palavras.some(function(p){ return nm.indexOf(p) >= 0; })) return true;
      var dt = d.issued_on || d.valid_on;
      return dt && vaDt(dt) >= de && vaDt(dt) <= ate;
    });
  };
  if (!vs.length && !docs.length) { box.appendChild(el('p', 'va-vazio', 'Ainda sem viagens nem documentos nesta área.')); return; }
  vs.forEach(function(v){
    var res = v.itens.filter(function(i){ return i.tipo === 'reserva' && (i.referencia || i.url); });
    var ds = daViagem(v);
    ds.forEach(function(d){ usados[d.id] = 1; });
    var card = vaCard(v.nome, vaDatas(v));
    if (!res.length && !ds.length) { card.appendChild(el('p', 'va-vazio', 'Sem documentos nem reservas com referência.')); box.appendChild(card); return; }
    res.forEach(function(i){
      var r = el('div', 'va-doc');
      r.appendChild(el('span', 'ic', { voo: '✈', hotel: '🛏', carro: '🚗', seguro: '🛡', transfer: '🚐', atividade: '🎟', restaurante: '🍽' }[i.categoria] || '📎'));
      var t = el('div'); t.appendChild(el('b', null, i.titulo));
      t.appendChild(el('small', null, ['Reserva', i.referencia ? 'ref. ' + i.referencia : '', i.dia ? vaCurta(i.dia) + (i.hora ? ' ' + i.hora : '') : '', (VG_EST[i.estado] || [''])[0]].filter(Boolean).join(' · ')));
      r.appendChild(t);
      if (i.url) { var a = el('a', null, 'Abrir ↗'); a.href = i.url; a.target = '_blank'; a.rel = 'noopener'; r.appendChild(a); }
      else r.appendChild(vgBtn('Ver', '', function(){ VG.id = v.id; VG.pag = 'reservas'; vgAbrir(); }));
      card.appendChild(r);
    });
    ds.forEach(function(d){ card.appendChild(vaDocLinha(d)); });
    box.appendChild(card);
  });
  var resto = docs.filter(function(d){ return !usados[d.id]; });
  if (resto.length) {
    var c = vaCard('Outros documentos da área', resto.length);
    resto.forEach(function(d){ c.appendChild(vaDocLinha(d)); });
    box.appendChild(c);
  }
}
function vaDocLinha(d){
  var r = el('div', 'va-doc');
  r.appendChild(el('span', 'ic', '📄'));
  var t = el('div'); t.appendChild(el('b', null, d.name));
  t.appendChild(el('small', null, [d.entity, d.issued_on ? vaCurta(d.issued_on) + ' ' + d.issued_on.slice(0, 4) : '', d.kind].filter(Boolean).join(' · ')));
  r.appendChild(t);
  var fs = typeof dcFicheiros === 'function' ? dcFicheiros(d) : (d.inbox_id ? [d.inbox_id] : []);
  if (fs.length) { var a = el('a', null, 'Abrir ↗'); a.href = '/api/inbox/' + fs[0] + '/ficheiro'; a.target = '_blank'; a.rel = 'noopener'; r.appendChild(a); }
  else r.appendChild(el('small', null, 'sem ficheiro'));
  return r;
}

/* ------------------------------ ligar ------------------------------ */
function vaPagina(a, box){
  clear(box);
  var bar = moTabs(a, VA.pag);
  if (typeof vgSeparador === 'function') vgSeparador(bar, a, false);
  vaTabs(bar, a);
  box.appendChild(bar);
  var corpo = el('div', 'va');
  box.appendChild(corpo);
  if (!VG.d) { corpo.appendChild(el('p', 'va-vazio', 'A ler as viagens…')); if (typeof vgCarregar === 'function' && !VG.aLer) vgCarregar(); return; }
  if (Date.now() - (VG.lidoEm || 0) > 10000 && typeof vgCarregar === 'function' && !VG.aLer) vgCarregar();
  ({ geral: vaGeral, agenda: vaAgenda, despesas: vaDespesas, documentos: vaDocumentos })[VA.pag](corpo);
}
function vaTabs(bar, a){
  if (!bar || bar.dataset.va) return;
  bar.dataset.va = '1';
  bar.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('button[role=tab]');
    if (!b || b.dataset.vg) return;
    var k = VA_TABS[b.textContent.trim()];
    if (!k) { VA.pag = 'outra'; return; }
    e.stopPropagation(); e.preventDefault();
    VA.pag = k; VG.aba = 'outra';
    if (window.MO) MO.pag[a.view] = null;
    if (AE.pagina && AE.pagina[a.view]) { AE.pagina[a.view] = null; if (typeof aeDevolverTudo === 'function') aeDevolverTudo(); }
    aeRenderArea(a);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, true);
}
function vaEmbrulhar(){
  var atual = window.aeRenderArea;
  if (typeof atual !== 'function' || !atual.vgEmbrulhado || atual.vaEmbrulhado) return Boolean(atual && atual.vaEmbrulhado);
  var novo = function(a){
    if (!a || a.view !== 'viagens' || !document.body.classList.contains('mn-on')) return atual.apply(this, arguments);
    VG.a = a;
    vaEstilo();
    var box = typeof aeCaixa === 'function' ? aeCaixa(a) : null;
    var livre = !(window.MO && MO.pag.viagens) && !(AE.pagina && AE.pagina.viagens) && VG.aba !== 'viagens';
    /* A primeira vez, o viagens.js decide (abre nas Viagens se houver uma a
       chegar); daí em diante decidem os separadores. */
    if (VG.aba === undefined && VG.d && VG.d.viagens.some(function(v){ return v.fim >= vgHoje(); })) livre = false;
    if (box && livre && VA_TABS_K[VA.pag]) {
      try { vaPagina(a, box); if (typeof moTitulo === 'function') moTitulo(a); } catch (e) { console.error('[farol] viagens-area', e); }
      return;
    }
    var r = atual.apply(this, arguments);
    try { if (box) vaTabs(box.querySelector('.mo-tabs'), a); } catch (e) {}
    return r;
  };
  for (var k in atual) if (Object.prototype.hasOwnProperty.call(atual, k)) novo[k] = atual[k];
  novo.vaEmbrulhado = true;
  window.aeRenderArea = novo;
  return true;
}
var VA_TABS_K = { geral: 1, agenda: 1, despesas: 1, documentos: 1 };
(function vaEsperar(n){
  if (vaEmbrulhar()) { if (typeof aeRender === 'function') { try { aeRender(); } catch (e) {} } return; }
  if (n < 240) setTimeout(function(){ vaEsperar(n + 1); }, 250);
})(0);
