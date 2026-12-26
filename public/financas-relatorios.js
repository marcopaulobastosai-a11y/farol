/* Finanças › Relatórios (17 out 2026).
 *
 * Três vistas para avaliar a vida pessoal e cada empresa por si, iguais às
 * que o Marco entrega da gestão bancária da Cúpula Arejada:
 *   - Entradas e saídas: o mapa por rubrica e mês (com exportação CSV);
 *   - Saldo e movimentos: o saldo no fim de cada mês e o que entrou e saiu;
 *   - Despesas: para onde vai o dinheiro, por categoria.
 * Os números vêm de GET /api/financas/relatorios (src/relatorios.js).
 */
var RL = { vista: 'mapa', ambito: 'pessoal', ano: String(new Date().getFullYear()), aberta: null,
  per: { tipo: 'ano', n: 1, de: '', ate: '' } };
/* O pedaço do ano que se está a ver: o ano todo, um semestre, um trimestre,
   um mês ou um período à escolha (de um mês a outro). Devolve os meses de
   início e fim, ou nada para o ano inteiro. */
function rlIntervalo(){
  var p = RL.per, a = RL.ano;
  if (a === '12m' || p.tipo === 'ano') return null;
  var mm = function(n){ return a + '-' + String(n).padStart(2, '0'); };
  if (p.tipo === 'sem') return { de: mm(p.n * 6 - 5), ate: mm(p.n * 6) };
  if (p.tipo === 'tri') return { de: mm(p.n * 3 - 2), ate: mm(p.n * 3) };
  if (p.tipo === 'mes') return { de: mm(p.n), ate: mm(p.n) };
  if (p.tipo === 'per' && p.de && p.ate) return p.de <= p.ate ? { de: p.de, ate: p.ate } : { de: p.ate, ate: p.de };
  return null;
}
try { var _rl = JSON.parse(localStorage.getItem('fnRelatorios') || 'null'); if (_rl) { RL.vista = _rl.vista || RL.vista; RL.ambito = _rl.ambito || RL.ambito; } } catch (e) {}
function rlGuardar(){ try { localStorage.setItem('fnRelatorios', JSON.stringify({ vista: RL.vista, ambito: RL.ambito })); } catch (e) {} }

var RL_CSS =
  '.rl-barra{display:flex;flex-wrap:wrap;gap:10px;align-items:center}' +
  '.rl-barra .fn-esp{flex:1}' +
  '.rl-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}' +
  '.rl-kpis .fn-kpi .v{font-size:1.5rem}' +
  '.rl-pos{color:var(--fn-in)}.rl-neg{color:var(--fn-out)}.rl-zero{color:var(--muted)}' +
  '.rl-mapa{border-collapse:collapse;font-size:.8125rem;min-width:100%}' +
  '.rl-mapa th{font-family:var(--mono);font-size:.625rem;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:500;padding:7px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}' +
  '.rl-mapa th:first-child{text-align:left}' +
  '.rl-mapa td{padding:7px 8px;border-bottom:1px solid var(--line-soft);text-align:right;font-family:var(--mono);font-variant-numeric:tabular-nums;white-space:nowrap}' +
  '.rl-mapa td:first-child{text-align:left;font-family:inherit;white-space:normal;min-width:180px;padding-left:22px;color:var(--ink-2)}' +
  '.rl-mapa tr.sec td{background:var(--surface-2);font-weight:600}' +
  '.rl-mapa tr.sec td:first-child{padding-left:8px;color:var(--ink)}' +
  '.rl-mapa tr.res td{border-top:2px solid var(--ink);font-weight:600;border-bottom:0}' +
  '.rl-mapa tr.res td:first-child{padding-left:8px;color:var(--ink)}' +
  '.rl-mapa td.t,.rl-mapa th.t{border-left:1px solid var(--line);font-weight:600}' +
  '.rl-mapa tr.clic{cursor:pointer}.rl-mapa tr.clic:hover td{background:var(--accent-soft)}' +
  '.rl-graf{display:flex;gap:10px;height:260px;padding-top:6px}' +
  '.rl-eixo{display:flex;flex-direction:column;justify-content:space-between;font-family:var(--mono);font-size:.6875rem;color:var(--muted);text-align:right;min-width:62px;padding-bottom:22px}' +
  '.rl-barras{flex:1;display:flex;gap:10px;align-items:flex-end;border-left:1px solid var(--line);padding-left:10px;min-width:0}' +
  '.rl-col{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px;height:100%;min-width:0}' +
  '.rl-col i{display:block;width:100%;max-width:60px;border-radius:6px 6px 0 0;background:color-mix(in srgb,var(--accent) 55%,transparent)}' +
  '.rl-col i.ult{background:var(--accent)}.rl-col i.neg{background:var(--fn-out)}' +
  '.rl-col small{font-size:.75rem;color:var(--muted)}.rl-col span{font-family:var(--mono);font-size:.6875rem;color:var(--ink-2);white-space:nowrap}' +
  '.rl-aviso{display:flex;gap:10px;align-items:flex-start;border:1px solid color-mix(in srgb,var(--fn-out) 45%,transparent);background:color-mix(in srgb,var(--fn-out) 9%,var(--surface));border-radius:var(--radius);padding:11px 14px;font-size:.875rem}' +
  '.rl-roscas{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:24px}' +
  '.rl-rosca{display:flex;gap:20px;align-items:center;flex-wrap:wrap}' +
  '.rl-disco{width:160px;height:160px;flex:none;border-radius:50%;display:flex;align-items:center;justify-content:center}' +
  '.rl-disco > div{width:100px;height:100px;border-radius:50%;background:var(--surface);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}' +
  '.rl-disco b{font-family:var(--mono);font-size:.8125rem;font-weight:500}.rl-disco small{font-size:.6875rem;color:var(--muted)}' +
  '.rl-leg{flex:1;min-width:200px;display:flex;flex-direction:column;gap:8px;font-size:.8125rem}' +
  '.rl-leg div{display:flex;gap:8px;align-items:center}.rl-leg i{width:10px;height:10px;border-radius:3px;flex:none}' +
  '.rl-leg span{flex:1}.rl-leg b{font-family:var(--mono);font-weight:500}.rl-leg em{font-style:normal;width:46px;text-align:right;color:var(--muted);font-family:var(--mono);font-size:.75rem}' +
  '.rl-sub{font-size:.625rem;font-family:var(--mono);letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}' +
  '.rl-dentro td{background:var(--surface-2)}' +
  '.be-mes{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:16px;background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:var(--radius);padding:16px 20px;margin-bottom:14px}' +
  '@media (max-width:900px){.be-mes{grid-template-columns:minmax(0,1fr)}}' +
  '.be-mes-n{margin-top:6px}.be-mes-n b{font:600 2rem var(--mono)}.be-mes-n span{font:500 1rem var(--mono);color:var(--muted)}' +
  '.be-mes-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}' +
  '.be-mes-k > div{border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}' +
  '.be-mes-k small{font-size:.6875rem;color:var(--muted)}.be-mes-k b{font:600 1.125rem var(--mono)}.be-mes-k em{font-style:normal;font-size:.6875rem;color:var(--muted)}' +
  '.be-hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;margin-bottom:14px}' +
  '@media (max-width:900px){.be-hero{grid-template-columns:minmax(0,1fr)}}' +
  '.be-onde,.be-conta{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:18px 20px}' +
  '.be-rot{font-family:var(--mono);font-size:.625rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}' +
  '.be-grande{font:600 clamp(2.6rem,5vw,3.6rem)/1 var(--mono);margin:8px 0 6px;letter-spacing:-.02em}' +
  '.be-frase{font-size:.9375rem;color:var(--ink-2);margin-bottom:16px}' +
  '.be-regua{position:relative;height:14px;border-radius:999px;background:var(--surface-2);margin:26px 0 8px}' +
  '.be-enche{position:absolute;left:0;top:0;bottom:0;border-radius:999px}' +
  '.be-marca{position:absolute;top:-6px;bottom:-6px;width:2px;background:var(--ink)}' +
  '.be-marca span{position:absolute;bottom:calc(100% + 4px);transform:translateX(-50%);white-space:nowrap;font:500 .6875rem var(--mono);color:var(--ink)}' +
  '.be-legenda{display:flex;justify-content:space-between;gap:10px;font-size:.8125rem;flex-wrap:wrap}' +
  '.be-eq{display:flex;align-items:stretch;gap:8px;margin:14px 0 10px;flex-wrap:wrap}' +
  '.be-t{flex:1;min-width:96px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}' +
  '.be-t small{font-size:.6875rem;color:var(--muted)}.be-t b{font:600 1.25rem var(--mono)}.be-t em{font-style:normal;font-size:.6875rem;color:var(--muted)}' +
  '.be-res{background:var(--ink);color:var(--surface);border-color:var(--ink)}.be-res small,.be-res em{color:color-mix(in srgb,var(--surface) 70%,transparent)}' +
  '.be-op{align-self:center;font:500 1.25rem var(--mono);color:var(--muted)}' +
  '.be-nota{font-size:.75rem;color:var(--muted);margin:0}' +
  '.be-sim{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:12px 18px;margin-bottom:14px}' +
  '.be-sim input[type=range]{flex:1;min-width:180px;accent-color:var(--accent)}' +
  '.be-simv{font:600 1rem var(--mono);min-width:110px}.be-simr{font:600 .9375rem var(--mono);min-width:200px;text-align:right}' +
  '.be-barras{position:relative;display:flex;gap:8px;align-items:flex-end;height:280px;padding-top:18px}' +
  '.be-col{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px}' +
  '.be-col i{display:block;width:100%;max-width:54px;border-radius:6px 6px 2px 2px}' +
  '.be-col.fora{opacity:.35}' +
  '.be-v{font:500 .6875rem var(--mono);color:var(--ink-2);white-space:nowrap}' +
  '.be-col small{font-size:.75rem;color:var(--muted);height:16px}.be-col em{font:500 .6875rem var(--mono);font-style:normal;height:14px;white-space:nowrap}' +
  '.be-linha{position:absolute;left:0;right:0;border-top:2px dashed var(--fn-out);pointer-events:none}' +
  '.be-linha span{position:absolute;right:0;top:-20px;font:500 .6875rem var(--mono);color:var(--fn-out);background:var(--surface);padding:0 6px}' +
  '.be-leg{display:flex;align-items:center;gap:6px;font-size:.75rem;flex-wrap:wrap}.be-leg i{width:10px;height:10px;border-radius:3px;display:inline-block}' +
  '.be-det{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:12px 18px;margin-top:14px}' +
  '.be-det summary{cursor:pointer;font-weight:600;font-size:.9375rem}' +
  '.be-det[open] summary{margin-bottom:10px}' +
  '.rl-seta{display:inline-block;width:12px;transition:transform .15s;color:var(--muted)}.rl-seta.on{transform:rotate(90deg)}';

function rlEstilo(){
  if (document.getElementById('rlCss')) return;
  var s = document.createElement('style'); s.id = 'rlCss'; s.textContent = RL_CSS; document.head.appendChild(s);
}
function rlCls(v){ return Math.abs(v) < 0.5 ? 'rl-zero' : (v > 0 ? 'rl-pos' : 'rl-neg'); }
function rlNum(v){ return Math.abs(v) < 0.5 ? '—' : fnEur0(v); }
function rlMes(ym){ return fnMesCurto(ym) + ' ' + ym.slice(2, 4); }
function rlPct(v, t){ return t ? String(Math.round(v / t * 1000) / 10).replace('.', ',') + ' %' : '—'; }
var RL_CORES = ['var(--accent)', 'var(--fn-out)', 'var(--fn-c3)', 'var(--fn-c4)', 'var(--fn-c5)'];

function fn_financas_relatorios(corpo){
  rlEstilo();
  var iv = rlIntervalo();
  var url = '/api/financas/relatorios?ambito=' + encodeURIComponent(RL.ambito) + '&ano=' + encodeURIComponent(RL.ano) +
    (iv ? '&de=' + iv.de + '&ate=' + iv.ate : '');
  fnCarregar(corpo, fnLer('rl|' + RL.ambito + '|' + RL.ano + '|' + (iv ? iv.de + ':' + iv.ate : ''), url), function(d){
    if (d.ambito !== RL.ambito) { RL.ambito = d.ambito; }
    corpo.appendChild(rlBarra(d));
    if (RL.vista === 'operacao' && d.ambito.indexOf('empresa:') === 0) rlOperacao(corpo, d);
    else if (RL.vista === 'saldo') rlSaldo(corpo, d);
    else if (RL.vista === 'despesas') rlDespesas(corpo, d);
    else rlMapa(corpo, d);
  });
}

function rlBarra(d){
  var vistas = h('div', { class: 'fn-seg', role: 'group', 'aria-label': 'Relatório' });
  [['mapa', 'Entradas e saídas'], ['saldo', 'Saldo e movimentos'], ['despesas', 'Despesas']].concat(d.ambito.indexOf('empresa:') === 0 ? [['operacao', 'Operação & break-even']] : []).forEach(function(v){
    vistas.appendChild(h('button', { type: 'button', class: RL.vista === v[0] ? 'on' : '', onclick: function(){ RL.vista = v[0]; RL.aberta = null; rlGuardar(); fnRender(); } }, v[1]));
  });
  var amb = h('div', { class: 'fn-seg', role: 'group', 'aria-label': 'Âmbito' });
  d.ambitos.forEach(function(a){
    amb.appendChild(h('button', { type: 'button', class: d.ambito === a.id ? 'on' : '', onclick: function(){ RL.ambito = a.id; RL.aberta = null; rlGuardar(); fnRender(); } }, a.nome));
  });
  var ano = h('select', { class: 'fn-sel', 'aria-label': 'Ano', onchange: function(e){ RL.ano = e.target.value; RL.aberta = null; if (RL.per.tipo === 'per') RL.per = Object.assign({}, RL.per, { de: '', ate: '', tipo: 'ano' }); fnRender(); } });
  var anos = d.anos.slice();
  if (anos.indexOf(String(new Date().getFullYear())) < 0) anos.push(String(new Date().getFullYear()));
  anos.slice().reverse().forEach(function(a){ ano.appendChild(h('option', { value: a }, a)); });
  ano.appendChild(h('option', { value: '12m' }, 'Últimos 12 meses'));
  ano.value = d.ano;
  return h('div', { class: 'rl-barra' }, [vistas, h('span', { class: 'fn-esp' }), amb, ano].concat(rlPeriodo(d)));
}

/* O filtro do pedaço do ano: semestre, trimestre, mês ou período. */
function rlPeriodo(d){
  if (d.ano === '12m') return [];
  var p = RL.per;
  var mudar = function(o){ RL.per = Object.assign({}, RL.per, o); RL.aberta = null; fnRender(); };
  var tipo = h('div', { class: 'fn-seg', role: 'group', 'aria-label': 'Pedaço do ano' });
  [['ano', 'Ano'], ['sem', 'Semestre'], ['tri', 'Trimestre'], ['mes', 'Mês'], ['per', 'Período']].forEach(function(t){
    tipo.appendChild(h('button', { type: 'button', class: p.tipo === t[0] ? 'on' : '', onclick: function(){
      var o = { tipo: t[0] };
      if (t[0] === 'mes' && (p.tipo !== 'mes')) o.n = d.ano === String(new Date().getFullYear()) ? new Date().getMonth() + 1 : 1;
      else if (t[0] !== p.tipo) o.n = 1;
      if (t[0] === 'per' && !p.de) { o.de = d.ano + '-01'; o.ate = d.ano + '-' + String(d.ano === String(new Date().getFullYear()) ? new Date().getMonth() + 1 : 12).padStart(2, '0'); }
      mudar(o);
    } }, t[1]));
  });
  var out = [tipo];
  var sel = function(rot, opcoes){
    var s = h('select', { class: 'fn-sel', 'aria-label': rot, onchange: function(e){ mudar({ n: Number(e.target.value) }); } });
    opcoes.forEach(function(o, i){ s.appendChild(h('option', { value: String(i + 1) }, o)); });
    s.value = String(p.n);
    return s;
  };
  if (p.tipo === 'sem') out.push(sel('Semestre', ['1.º semestre (jan–jun)', '2.º semestre (jul–dez)']));
  if (p.tipo === 'tri') out.push(sel('Trimestre', ['1.º trimestre (jan–mar)', '2.º trimestre (abr–jun)', '3.º trimestre (jul–set)', '4.º trimestre (out–dez)']));
  if (p.tipo === 'mes') out.push(sel('Mês', FN_MESES_L.map(function(m){ return m.charAt(0).toUpperCase() + m.slice(1); })));
  if (p.tipo === 'per') {
    var de = h('input', { type: 'month', class: 'fn-sel', 'aria-label': 'Do mês', value: p.de, onchange: function(e){ if (e.target.value) mudar({ de: e.target.value }); } });
    var ate = h('input', { type: 'month', class: 'fn-sel', 'aria-label': 'Até ao mês', value: p.ate, onchange: function(e){ if (e.target.value) mudar({ ate: e.target.value }); } });
    out.push(h('span', { class: 'fn-acoes', style: 'gap:6px' }, [de, h('span', { class: 'fn-muted' }, 'a'), ate]));
  }
  return out;
}

/* ---------------- 1. Entradas e saídas ---------------- */
function rlMapa(corpo, d){
  var k = d.kpi, n = d.meses.length;
  var empresaNome = d.ambito === 'pessoal' ? 'Para a empresa' : 'Devoluções ao sócio';
  corpo.appendChild(h('div', { class: 'rl-kpis' }, [
    fnKpi('Entradas', fnEur0(k.entradas), 'no período · ' + n + (n === 1 ? ' mês' : ' meses')),
    fnKpi('Custos fixos', fnEur0(k.fixos), fnEur0(k.fixos / n) + ' por mês, em média'),
    fnKpi('Custos variáveis', fnEur0(k.variaveis), fnEur0(k.variaveis / n) + ' por mês, em média'),
    k.empresa ? fnKpi(empresaNome, fnEur0(k.empresa), d.ambito === 'pessoal' ? 'suprimentos e transferências para a empresa' : 'o que voltou para o sócio') : null,
    fnKpi('Resultado', fnEur0(k.resultado), k.resultado < 0 ? 'saiu mais do que entrou' : 'entrou mais do que saiu', k.resultado < 0 ? 'fn-bad' : 'fn-good')
  ]));

  var cab = h('tr', null, [h('th', null, 'Rubrica')].concat(d.meses.map(function(m){ return h('th', null, rlMes(m)); })).concat([h('th', { class: 't' }, 'Total')]));
  var tb = h('tbody');
  var soma = function(ls){ return d.meses.map(function(_, i){ return ls.reduce(function(a, r){ return a + r.v[i]; }, 0); }); };
  var tot = function(a){ return a.reduce(function(x, y){ return x + y; }, 0); };
  var csv = [['Rubrica'].concat(d.meses.map(rlMes)).concat(['Total'])];
  function bloco(titulo, ls, sinal){
    var s = soma(ls);
    tb.appendChild(h('tr', { class: 'sec' }, [h('td', null, titulo)].concat(s.map(function(v){ return h('td', { class: rlCls(v * sinal) }, rlNum(v * sinal)); })).concat([h('td', { class: 't ' + rlCls(tot(s) * sinal) }, rlNum(tot(s) * sinal))])));
    csv.push([titulo].concat(s.map(function(v){ return Math.round(v * sinal * 100) / 100; })).concat([Math.round(tot(s) * sinal * 100) / 100]));
    ls.forEach(function(r){
      var abre = r.categoria_id ? function(){ rlAbrirMovs(d, r.categoria_id, r.nome); } : null;
      tb.appendChild(h('tr', { class: abre ? 'clic' : '', onclick: abre, title: abre ? 'Ver os movimentos' : null }, [h('td', null, r.nome)]
        .concat(r.v.map(function(v){ return h('td', { class: rlCls(v * sinal) }, rlNum(v * sinal)); }))
        .concat([h('td', { class: 't ' + rlCls(r.total * sinal) }, rlNum(r.total * sinal))])));
      csv.push([r.nome].concat(r.v.map(function(v){ return Math.round(v * sinal * 100) / 100; })).concat([Math.round(r.total * sinal * 100) / 100]));
    });
    return s;
  }
  var e = bloco('Entradas', d.mapa.entradas, 1);
  var f = bloco('Custos fixos', d.mapa.fixos, -1);
  var v = bloco(d.ambito === 'pessoal' ? 'Custos variáveis (por grupo)' : 'Custos variáveis', d.mapa.variaveis, -1);
  var x = d.mapa.empresa.length ? bloco(empresaNome, d.mapa.empresa, -1) : d.meses.map(function(){ return 0; });
  var res = e.map(function(val, i){ return val - f[i] - v[i] - x[i]; });
  tb.appendChild(h('tr', { class: 'res' }, [h('td', null, 'Resultado')].concat(res.map(function(val){ return h('td', { class: rlCls(val) }, rlNum(val)); })).concat([h('td', { class: 't ' + rlCls(tot(res)) }, rlNum(tot(res)))])));
  csv.push(['Resultado'].concat(res.map(function(val){ return Math.round(val * 100) / 100; })).concat([Math.round(tot(res) * 100) / 100]));

  var nomeAmb = (d.ambitos.filter(function(a){ return a.id === d.ambito; })[0] || {}).nome || '';
  var bCsv = fnBtn('Exportar CSV', function(){ rlCsv(csv, 'entradas-e-saidas-' + nomeAmb + '-' + d.ano); }, 'small');
  corpo.appendChild(fnCard('Mapa por rubrica e mês', bCsv, [
    h('p', { class: 'fn-nota', style: 'margin:0 0 8px' }, 'Entradas positivas, saídas negativas. As transferências entre as contas ' + (d.ambito === 'pessoal' ? 'pessoais' : 'da empresa') + ' não contam' + (d.fora ? ' (' + d.fora + ' movimentos de transferência ficaram de fora)' : '') + '. Carrega numa categoria para ver os movimentos.'),
    h('div', { class: 'fn-scroll' }, [h('table', { class: 'rl-mapa' }, [h('thead', null, [cab]), tb])])
  ]));
}

function rlCsv(linhas, nome){
  var txt = '﻿' + linhas.map(function(l){ return l.map(function(c){ var s = typeof c === 'number' ? String(c).replace('.', ',') : String(c); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';'); }).join('\r\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.download = nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-') + '.csv';
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* Os movimentos de uma categoria, no âmbito e no período, numa folha. */
function rlAbrirMovs(d, catId, nome){
  var url = '/api/financas/movimentos?limite=200&categoria=' + catId + '&conta=' + d.contas_fluxo.join(',') + '&de=' + d.de + '&ate=' + d.ate;
  apiGestao(url).then(function(r){
    var ms = (r && r.movimentos) || [];
    var dlg = h('dialog', { class: 'folha' });
    var lista = h('div', { class: 'fn-lista' });
    ms.forEach(function(m){
      lista.appendChild(h('button', { type: 'button', class: 'fn-li', style: 'width:100%;text-align:left', onclick: function(){ dlg.close(); dlg.remove(); fnMovJanela(m); } }, [
        h('div', { class: 'g' }, [fnMovNome(m), h('small', null, fnData(m.data) + ' · ' + ((fnConta(m.conta_id) || {}).nome || ''))]),
        h('span', { class: 'fn-n ' + (m.valor < 0 ? 'rl-neg' : 'rl-pos') }, fnEur(m.valor))]));
    });
    if (!ms.length) lista.appendChild(h('p', { class: 'fn-nota' }, 'Sem movimentos.'));
    dlg.appendChild(h('div', { style: 'padding:18px 20px;display:flex;flex-direction:column;gap:12px;max-width:640px' }, [
      h('h3', { style: 'margin:0' }, nome), h('span', { class: 'fn-muted' }, ms.length + ' movimentos · ' + fnData(d.de) + ' a ' + fnData(d.ate)), lista,
      h('div', { class: 'fn-acoes', style: 'justify-content:flex-end' }, [fnBtn('Fechar', function(){ dlg.close(); dlg.remove(); })])]));
    dlg.addEventListener('close', function(){ dlg.remove(); });
    document.body.appendChild(dlg); dlg.showModal();
  }).catch(function(e){ fnAviso(e.message || 'Não deu para ler os movimentos.'); });
}

/* ---------------- 2. Saldo e movimentos ---------------- */
function rlSaldo(corpo, d){
  var s = d.saldo;
  corpo.appendChild(h('div', { class: 'rl-kpis' }, [
    fnKpi('Saldo', fnEur(s.fim.saldo), 'a ' + fnData(s.fim.dia)),
    fnKpi('Entradas no período', fnEur0(s.entradas.v), s.entradas.n + ' movimentos'),
    fnKpi('Saídas no período', fnEur0(s.saidas.v), s.saidas.n + ' movimentos'),
    fnKpi('Resultado de tesouraria', fnEur0(s.resultado), s.resultado < 0 ? 'saiu mais do que entrou' : 'entrou mais do que saiu', s.resultado < 0 ? 'fn-bad' : 'fn-good')
  ]));
  if (s.diferenca) {
    corpo.appendChild(h('div', { class: 'rl-aviso', role: 'note' }, [
      h('b', { class: 'rl-neg', 'aria-hidden': 'true' }, '!'),
      h('span', null, 'O saldo ' + (s.fim.saldo - s.inicio.saldo < 0 ? 'desceu ' : 'subiu ') + fnEur0(Math.abs(s.fim.saldo - s.inicio.saldo)) + ' no período, mas os movimentos no Farol dão ' + fnEur0(s.resultado) +
        ': há ' + fnEur0(Math.abs(s.diferenca)) + ' de ' + (s.diferenca > 0 ? 'entradas' : 'saídas') + ' que o extrato tem e o Farol ainda não. Vale a pena carregar o extrato desses meses.')
    ]));
  }
  var vals = s.pontos.map(function(p){ return p.saldo; });
  var max = Math.max.apply(null, vals.map(Math.abs).concat([1]));
  var passo = Math.pow(10, Math.floor(Math.log10(max))), topo = Math.ceil(max / passo) * passo;
  var barras = h('div', { class: 'rl-barras' });
  s.pontos.forEach(function(p, i){
    var alt = Math.max(2, Math.round(Math.abs(p.saldo) / topo * 210));
    barras.appendChild(h('div', { class: 'rl-col', title: rlMes(p.mes) + ': ' + fnEur(p.saldo) }, [
      h('span', null, (p.saldo < 0 ? '−' : '') + String(Math.round(Math.abs(p.saldo) / 100) / 10).replace('.', ',') + ' k'),
      h('i', { class: (p.saldo < 0 ? 'neg' : (i === s.pontos.length - 1 ? 'ult' : '')), style: 'height:' + alt + 'px' }),
      h('small', null, fnMesCurto(p.mes))]));
  });
  var eixo = h('div', { class: 'rl-eixo', 'aria-hidden': 'true' }, [topo, topo * 2 / 3, topo / 3, 0].map(function(v){ return h('span', null, fnEur0(v)); }));
  corpo.appendChild(fnCard('Evolução do saldo', 'fim de cada mês', [
    h('p', { class: 'fn-nota', style: 'margin:0 0 6px' }, (d.ambito === 'pessoal' ? 'Soma das contas à ordem, poupança e dinheiro (os cartões ficam à parte): ' : '') + s.contas.join(', ') + '.'),
    h('div', { class: 'rl-graf', role: 'img', 'aria-label': 'Saldo no fim de cada mês' }, [eixo, barras])
  ]));

  var tb = h('tbody');
  d.recentes.forEach(function(m){
    tb.appendChild(h('tr', { class: 'clic', onclick: function(){ apiGestao('/api/financas/movimentos?id=' + m.id).then(function(r){ var x = r && r.movimentos && r.movimentos[0]; if (x) fnMovJanela(x); }); } }, [
      h('td', { class: 'fn-n' }, fnData(m.data)), h('td', null, m.nome), h('td', { class: 'fn-muted' }, m.categoria || 'por categorizar'),
      h('td', { class: 'r fn-n ' + (m.valor < 0 ? 'rl-neg' : 'rl-pos') }, fnEur(m.valor))]));
  });
  var ver = fnBtn('Ver todos em Movimentos', function(){
    FN.ambito = 'tudo'; FN.area = ''; FN.mov.estado = ''; FN.mov.categoria = ''; FN.mov.sinal = ''; FN.mov.conta = s.conta_ids.join(','); FN.mov.periodo = 'datas'; FN.mov.de = d.de; FN.mov.ate = d.ate; FN.cache = {}; fnIr('movimentos');
  }, 'small');
  corpo.appendChild(fnCard('Movimentos', ver, [h('div', { class: 'fn-scroll' }, [h('table', { class: 'fn-tab' }, [
    h('thead', null, [h('tr', null, [h('th', null, 'Data'), h('th', null, 'Descritivo'), h('th', null, 'Categoria'), h('th', { class: 'r' }, 'Valor')])]), tb])])]));
}

/* ---------------- 3. Despesas ---------------- */
function rlDespesas(corpo, d){
  var x = d.despesas, n = x.meses || 1;
  corpo.appendChild(h('div', { class: 'rl-kpis' }, [
    fnKpi('Custos fixos', fnEur0(x.fixos / n), 'por mês, média de ' + n + (n === 1 ? ' mês' : ' meses')),
    fnKpi('Custos variáveis', fnEur0(x.variaveis / n), 'por mês, em média'),
    fnKpi('Total de saídas', fnEur0(x.total / n), 'por mês, em média'),
    x.por_classificar ? fnKpiLink('Por classificar', String(x.por_classificar), 'categorizar agora ›', function(){ FN.ambito = 'tudo'; FN.area = ''; FN.mov.estado = 'categorizar'; FN.mov.categoria = ''; FN.mov.sinal = ''; FN.mov.conta = d.contas_fluxo.join(','); FN.mov.periodo = 'datas'; FN.mov.de = d.de; FN.mov.ate = d.ate; FN.cache = {}; fnIr('movimentos'); })
      : fnKpi('Por classificar', '0', 'está tudo classificado', 'fn-good')
  ]));
  if (!x.categorias.length) { corpo.appendChild(fnVazio('Sem despesas neste período.')); return; }

  var top = x.categorias.slice(0, 4), resto = x.total - top.reduce(function(a, c){ return a + c.total; }, 0);
  var fatias = top.map(function(c){ return [c.nome, c.total]; });
  if (x.categorias.length > 4) fatias.push(['Outras (' + (x.categorias.length - 4) + ')', resto]);
  var ac = 0, stops = fatias.map(function(f, i){ var a = ac; ac += Math.max(0, f[1]) / x.total * 360; return RL_CORES[i] + ' ' + a.toFixed(1) + 'deg ' + ac.toFixed(1) + 'deg'; }).join(', ');
  var fa = Math.max(0, x.fixos) / x.total * 360;
  function rosca(fundo, legenda, rotulo){
    return h('div', { class: 'rl-rosca' }, [
      h('div', { class: 'rl-disco', role: 'img', 'aria-label': rotulo, style: 'background:conic-gradient(' + fundo + ')' }, [h('div', null, [h('b', null, fnEur0(x.total)), h('small', null, 'de saídas')])]),
      h('div', { class: 'rl-leg' }, legenda.map(function(l){ return h('div', null, [h('i', { style: 'background:' + l[2] }), h('span', null, l[0]), h('b', null, fnEur0(l[1])), h('em', null, rlPct(l[1], x.total))]); }))]);
  }
  corpo.appendChild(fnCard('Onde vai o dinheiro', 'sobre ' + n + (n === 1 ? ' mês' : ' meses') + ' de extratos', [h('div', { class: 'rl-roscas' }, [
    h('div', null, [h('div', { class: 'rl-sub', style: 'margin-bottom:10px' }, 'Por categoria'), rosca(stops, fatias.map(function(f, i){ return [f[0], f[1], RL_CORES[i]]; }), 'Despesas por categoria')]),
    h('div', null, [h('div', { class: 'rl-sub', style: 'margin-bottom:10px' }, 'Fixas contra variáveis'),
      rosca('var(--accent) 0deg ' + fa.toFixed(1) + 'deg, var(--fn-out) ' + fa.toFixed(1) + 'deg 360deg', [['Despesas fixas', x.fixos, 'var(--accent)'], ['Despesas variáveis', x.variaveis, 'var(--fn-out)']], 'Despesas fixas contra variáveis')])
  ])]));

  var tb = h('tbody');
  x.categorias.forEach(function(c){
    var aberta = RL.aberta === c.id;
    tb.appendChild(h('tr', { class: 'clic', onclick: function(){ RL.aberta = aberta ? null : c.id; fnRender(); } }, [
      h('td', null, [h('span', { class: 'rl-seta' + (aberta ? ' on' : ''), 'aria-hidden': 'true' }, '›'), ' ', h('b', null, c.nome), c.grupo ? h('small', { class: 'fn-muted' }, ' · ' + c.grupo) : null]),
      h('td', null, [h('span', { class: 'fn-pill' + (c.fixa ? ' warn' : '') }, c.fixa ? 'Despesa fixa' : 'Despesa variável')]),
      h('td', { class: 'r fn-n' }, String(c.n)), h('td', { class: 'r fn-n' }, fnEur0(c.total)), h('td', { class: 'r fn-n fn-muted' }, fnEur0(c.total / n))]));
    if (aberta && c.id) {
      var alvo = h('td', { colspan: '5' }, [h('p', { class: 'fn-nota' }, 'A ler…')]);
      tb.appendChild(h('tr', { class: 'rl-dentro' }, [alvo]));
      apiGestao('/api/financas/movimentos?limite=200&categoria=' + c.id + '&conta=' + d.contas_fluxo.join(',') + '&de=' + d.de + '&ate=' + d.ate).then(function(r){
        clear(alvo);
        var l = h('div', { class: 'fn-lista' });
        ((r && r.movimentos) || []).forEach(function(m){
          l.appendChild(h('button', { type: 'button', class: 'fn-li', style: 'width:100%;text-align:left', onclick: function(){ fnMovJanela(m); } }, [
            h('div', { class: 'g' }, [fnMovNome(m), h('small', null, fnData(m.data) + ' · ' + ((fnConta(m.conta_id) || {}).nome || ''))]),
            h('span', { class: 'fn-n ' + (m.valor < 0 ? 'rl-neg' : 'rl-pos') }, fnEur(m.valor))]));
        });
        alvo.appendChild(l);
      }).catch(function(){ clear(alvo); alvo.appendChild(h('p', { class: 'fn-nota' }, 'Não deu para ler os movimentos.')); });
    }
  });
  corpo.appendChild(fnCard('Por categoria', 'carrega numa linha para ver os movimentos', [h('div', { class: 'fn-scroll' }, [h('table', { class: 'fn-tab' }, [
    h('thead', null, [h('tr', null, [h('th', null, 'Categoria'), h('th', null, 'Tipo'), h('th', { class: 'r' }, 'Movimentos'), h('th', { class: 'r' }, 'Total'), h('th', { class: 'r' }, 'Por mês')])]), tb])])]));
}


/* ---------------- 4. Operação & break-even (empresas) ----------------
   O mapa de cima é o do dinheiro (cashflow): conta os suprimentos, as
   devoluções ao sócio e o que se investiu para abrir. Aqui fica só a
   operação da loja: vendas, custos variáveis e custos fixos — venham das
   contas da empresa ou da conta pessoal do sócio (despesas da empresa pagas
   por ele) — e o ponto em que as vendas pagam tudo (break-even).
   Os meses antes da primeira venda são o arranque e ficam de fora da média;
   obras e equipamento são investimento, não operação. */
var RL_OP = { cfg: null, emp: null };
/* Fixo, variável ou fora da operação: o que a configuração disser; senão
   obras e equipamento ficam de fora, e o resto segue a marca «custo fixo»
   da categoria. */
function rlOpClasse(cfg, c){
  var id = c ? c.id : 0;
  if (cfg.classe && cfg.classe[id]) return cfg.classe[id];
  /* Sem IVA, o DUC (o IVA entregue ao Estado) não é custo da operação. */
  if (cfg.semIva !== false && c && /DUC/i.test(c.nome || '')) return 'fora';
  if (c && /obras|equipamento/i.test(c.nome || '')) return 'fora';
  return c && c.fixa ? 'fixo' : 'variavel';
}
/* A taxa de IVA dedutível de cada categoria: a da configuração, ou uma por
   omissão — sem IVA os ordenados, a TSU, os seguros, as comissões, impostos
   e taxas, a renda e os pagamentos a pessoas; 23 % o resto. */
function rlOpIva(cfg, c){
  var id = c ? c.id : 0;
  if (cfg.ivaCat && cfg.ivaCat[id] != null) return cfg.ivaCat[id];
  if (!c) return 0;
  return /sal[aá]rio|tsu|segurança social|seguro|comiss|imposto|duc|registo|taxa|renda|ajuda|ordenado|formação/i.test(c.nome || '') ? 0 : 23;
}
function rlOperacao(corpo, d){
  var emp = d.ambito.slice(8);
  var zona = h('div', null, [h('p', { class: 'fn-nota' }, 'A ler…')]);
  corpo.appendChild(zona);
  var pCfg = RL_OP.cfg && RL_OP.emp === emp ? Promise.resolve(RL_OP.cfg) : apiGestao('/api/financas/breakeven/' + emp);
  /* O cálculo (médias, margem, break-even) usa sempre os meses fechados da
     operação, seja qual for o período escolhido; o período só escolhe o que
     se compara e se mostra. Por isso lê-se desde o primeiro ano até hoje. */
  var hoje = fnHoje().slice(0, 7);
  var ini = ((d.anos && d.anos[0]) || d.de.slice(0, 4)) + '-01';
  var fim = d.meses[d.meses.length - 1] > hoje ? d.meses[d.meses.length - 1] : hoje;
  var todosM = []; for (var k = ini; k <= fim && todosM.length < 60; k = fnSomaMes(k, 1)) todosM.push(k);
  var fimDia = new Date(Number(fim.slice(0, 4)), Number(fim.slice(5, 7)), 0).getDate();
  Promise.all([pCfg, apiGestao('/api/financas/movimentos?ambito=tudo&limite=50000&de=' + ini + '-01&ate=' + fim + '-' + fimDia)]).then(function(rr){
    var cfg = RL_OP.cfg = Object.assign({ desde: '', media: 'todos', classe: {}, referencia: {}, extras: [], margem: null, semIva: true, ivaVendas: 23, ivaCat: {}, retencaoRenda: 275 }, rr[0] || {}); RL_OP.emp = emp;
    rlOpDesenhar(zona, Object.assign({}, d, { mesesTodos: todosM }), cfg, rr[1].movimentos || [], emp);
  }, function(e){ clear(zona); zona.appendChild(fnVazio('Não foi possível ler.', e.message)); });
}
function rlOpDesenhar(zona, d, cfg, todos, emp, soCalc){
  clear(zona);
  var contas = d.contas_fluxo || [];
  var ctxEmp = {}; contas.forEach(function(id){ var c = fnConta(id); if (c && c.context_id) ctxEmp[c.context_id] = true; });
  var catPor = {}; FN.base.categorias.forEach(function(c){ catPor[c.id] = c; });
  var daEmpresa = function(c){ return c && (ctxEmp[c.context_id] || /^Negócio/i.test(c.grupo || '')); };
  var ms = todos.filter(function(m){
    var c = catPor[m.categoria_id];
    if (m.natureza === 'transferencia' || m.natureza === 'financiamento') return false;
    /* Um ordenado pago em atraso fica ligado à conta corrente de quem o
       recebe (acerto), mas é custo da loja: conta, se a categoria é dela. */
    if (m.natureza === 'acerto' && !(c && daEmpresa(c) && c.natureza === 'despesa')) return false;
    if (c) return daEmpresa(c);
    return contas.indexOf(m.conta_id) >= 0;
  });
  var meses = d.mesesTodos || d.meses, ix = {}; meses.forEach(function(k, i){ ix[k] = i; });
  var emVista = meses.map(function(k){ return d.meses.indexOf(k) >= 0; });
  var z = function(){ return meses.map(function(){ return 0; }); };
  var vendas = z(), fixos = z(), varis = z(), nVendas = z(), fixosG = z(), varisG = z();
  var cats = {};   /* por categoria: classe, série mensal */
  var porCat = function(c, cl){ var id = c ? c.id : 0; return cats[id] = cats[id] || { id: id, nome: c ? c.nome : 'Por categorizar', classe: cl, v: z(), g: z(), iva: 0 }; };
  var semIva = cfg.semIva !== false;
  ms.forEach(function(m){
    var i = ix[m.data.slice(0, 7)]; if (i === undefined) return;
    var c = catPor[m.categoria_id], v = Number(m.valor);
    var bruto = v;
    if (v > 0 && (!c || c.natureza === 'receita')) { if (semIva) v = v / (1 + (cfg.ivaVendas || 0) / 100); vendas[i] += v; nVendas[i]++; var pv = porCat(c, 'venda'); pv.v[i] += v; pv.g[i] += bruto; return; }
    var tIva = semIva ? rlOpIva(cfg, c) : 0;
    if (semIva) v = v / (1 + tIva / 100);
    var cl = rlOpClasse(cfg, c);
    var pc = porCat(c, cl); pc.v[i] -= v; pc.g[i] -= bruto; pc.iva = tIva;
    if (cl === 'fixo') { fixos[i] -= v; fixosG[i] -= bruto; } else if (cl === 'variavel') { varis[i] -= v; varisG[i] -= bruto; }
  });
  /* ---- os meses que entram na média ---- */
  var primeiro = vendas.findIndex(function(v){ return v > 0.5; });
  var desde = cfg.desde && meses.indexOf(cfg.desde) >= 0 ? cfg.desde : (primeiro >= 0 ? meses[primeiro] : meses[0]);
  var i0 = meses.indexOf(desde), agora = fnHoje().slice(0, 7);
  var conta = meses.map(function(k, i){ return i >= i0 && k < agora; });
  var idxConta = conta.map(function(b, i){ return b ? i : -1; }).filter(function(i){ return i >= 0; });
  if (cfg.media !== 'todos') idxConta = idxConta.slice(-Number(cfg.media));
  var naMedia = meses.map(function(_, i){ return idxConta.indexOf(i) >= 0; });
  var nM = idxConta.length || 1;
  var med = function(a){ return a.reduce(function(s, v, i){ return s + (naMedia[i] ? v : 0); }, 0) / nM; };
  /* ---- o cálculo ---- */
  var mV = med(vendas), mVar = med(varis);
  var margemCalc = mV > 0 ? (mV - mVar) / mV : 0;
  var margem = cfg.margem != null ? cfg.margem / 100 : margemCalc;
  var fixasCat = Object.keys(cats).map(function(k){ return cats[k]; }).filter(function(c){ return c.classe === 'fixo'; });
  /* A retenção na fonte da renda paga-se no DUC; sem o DUC, soma-se à renda. */
  var eRenda = function(c){ return /renda/i.test(c.nome || ''); };
  var retRenda = semIva && Object.keys(cats).some(function(k){ return cats[k].classe === 'fora' && /DUC/i.test(cats[k].nome); }) ? (cfg.retencaoRenda || 0) : 0;
  var baseFixa = function(c){ return (cfg.referencia && cfg.referencia[c.id] != null ? cfg.referencia[c.id] : med(c.v)) + (eRenda(c) ? retRenda : 0); };
  var mFix = fixasCat.reduce(function(s, c){ return s + baseFixa(c); }, 0) + (cfg.extras || []).reduce(function(s, x){ return s + x.valor; }, 0);
  var be = margem > 0 ? mFix / margem : null;
  /* Com IVA à vista: o cálculo é sem IVA (o IVA não é da loja), mas as vendas
     aparecem como se recebem. Tudo o que é venda multiplica por kV; a margem
     passa a ser «o que fica de cada euro recebido», e o break-even bate certo. */
  var comIva = semIva && cfg.verComIva !== false;
  var kV = comIva ? 1 + (cfg.ivaVendas || 0) / 100 : 1;
  var beN = be;
  if (be) be = be * kV;
  var margemV = margem / kV;
  var vendasN = vendas;
  vendas = vendas.map(function(v){ return v * kV; });
  var mVN = mV; mV = mV * kV;
  var tagV = comIva ? ' com IVA' : semIva ? ' sem IVA' : ' com IVA';
  var pctM = function(x){ return String(Math.round(x * 1000) / 10).replace('.', ',') + ' %'; };
  /* O Início pede só as contas, para mostrar o mesmo break-even (26 dez 2026). */
  if (soCalc) return { be: be, vendas: vendas, vendasN: vendasN, fixos: fixos, varis: varis, meses: meses, naMedia: naMedia, mV: mV, margem: margemV, tagV: tagV, nMedia: idxConta.length };
  /* ---- as vendas do período escolhido, contra o break-even ----
     Meses fechados do período: a média deles. Só o mês que vai a meio:
     o que se vendeu até hoje, levado ao mês inteiro (projeção). */
  var agoraD = new Date(), diasMes = new Date(agoraD.getFullYear(), agoraD.getMonth() + 1, 0).getDate();
  var vFech = meses.map(function(k, i){ return emVista[i] && k < agora && i >= i0 ? i : -1; }).filter(function(i){ return i >= 0; });
  var iAtual = meses.indexOf(agora), soAtual = !vFech.length && iAtual >= 0 && emVista[iAtual];
  var vV, vTxt;
  if (vFech.length) { vV = vFech.reduce(function(s, i){ return s + vendas[i]; }, 0) / vFech.length; vTxt = vFech.length === 1 ? 'Vendas de ' + rlMes(meses[vFech[0]]) : 'Vendas médias ' + rlMes(meses[vFech[0]]) + ' a ' + rlMes(meses[vFech[vFech.length - 1]]); }
  else if (soAtual) { vV = vendas[iAtual] / agoraD.getDate() * diasMes; vTxt = 'Projeção de ' + rlMes(agora) + ' (' + fnEur0(vendas[iAtual]) + ' até dia ' + agoraD.getDate() + ')'; }
  else { vV = 0; vTxt = 'Sem meses de operação no período'; }
  var mesesTxt = idxConta.length ? rlMes(meses[idxConta[0]]) + (idxConta.length > 1 ? ' a ' + rlMes(meses[idxConta[idxConta.length - 1]]) : '') : '—';
  var pct = be ? vV / be : 0;
  var cor = pct >= 1 ? 'var(--fn-in)' : pct >= 0.7 ? 'var(--fn-warn,#d08a1e)' : 'var(--fn-out)';
  var bConf = fnBtn('⚙ Configurar', function(){ rlOpConfig(d, cfg, cats, med, emp, meses, desde); }, 'small');
  var escala = Math.max(be || 0, vV) * 1.15 || 1;
  var hero = h('div', { class: 'be-hero' }, [
    h('div', { class: 'be-onde' }, [
      h('div', { class: 'be-rot' }, 'Onde estamos'),
      h('div', { class: 'be-grande', style: 'color:' + cor }, be ? Math.round(pct * 100) + ' %' : '—'),
      h('div', { class: 'be-frase' }, be ? (vV >= be ? 'As vendas pagam a operação: ' + fnEur0(vV - be) + ' acima do break-even por mês.' : 'Faltam ' + fnEur0(be - vV) + ' de vendas por mês para pagar a operação.') : 'Sem margem positiva não há break-even.'),
      h('div', { class: 'be-regua' }, [
        h('i', { class: 'be-enche', style: 'width:' + Math.min(100, vV / escala * 100) + '%;background:' + cor }),
        be ? h('b', { class: 'be-marca', style: 'left:' + (be / escala * 100) + '%' }, [h('span', null, 'break-even ' + fnEur0(be))]) : null]),
      h('div', { class: 'be-legenda' }, [h('span', null, vTxt + ': ' + fnEur0(vV) + tagV), h('span', { class: 'fn-muted' }, 'break-even calculado com ' + mesesTxt)])]),
    h('div', { class: 'be-conta' }, [
      h('div', { class: 'be-rot', style: 'display:flex;justify-content:space-between;align-items:center' }, ['Como se calcula', bConf]),
      h('div', { class: 'be-eq' }, [
        h('div', { class: 'be-t' }, [h('small', null, 'Custos fixos'), h('b', null, fnEur0(mFix)), h('em', null, comIva ? 'por mês (custo real)' : 'por mês')]),
        h('span', { class: 'be-op' }, '÷'),
        h('div', { class: 'be-t' }, [h('small', null, comIva ? 'Fica de cada venda' : 'Margem'), h('b', null, margem ? pctM(margemV) : '—'), h('em', null, cfg.margem != null ? 'à mão' : comIva ? 'do que se recebe' : 'de cada venda')]),
        h('span', { class: 'be-op' }, '='),
        h('div', { class: 'be-t be-res' }, [h('small', null, 'Break-even'), h('b', null, be ? fnEur0(be) : '—'), h('em', null, comIva ? 'a receber por mês' : 'vendas por mês')])]),
      h('p', { class: 'be-nota' }, comIva ? 'Vendas com IVA, como entram no banco. De cada 100 € recebidos, ' + fnEur0(100 - 100 / kV) + ' são IVA para o Estado e ' + fnEur0(Math.max(0, 100 / kV - 100 * margemV)) + ' pagam os custos variáveis; os outros ' + fnEur0(100 * margemV) + ' pagam os fixos. Os fixos são o custo real, sem o IVA que se recupera (o DUC fica de fora' + (retRenda ? ' e a retenção da renda, ' + fnEur0(retRenda) + ', soma-se à renda' : '') + '). Sem IVA, o break-even seria ' + fnEur0(beN || 0) + '.' + (cfg.margem != null ? ' Margem posta à mão.' : '') : (semIva ? 'Valores sem IVA (vendas a ' + cfg.ivaVendas + ' %; custos sem o IVA dedutível de cada categoria; o DUC fica de fora' + (retRenda ? ' e a retenção da renda, ' + fnEur0(retRenda) + ', soma-se à renda' : '') + '). ' : 'Valores com IVA, como saíram do banco. ') + 'Margem = (vendas ' + fnEur0(mV) + ' − variáveis ' + fnEur0(mVar) + ') ÷ vendas' + (cfg.margem != null ? '; calculada daria ' + pctM(margemCalc) : '') + '. Fixos = média' + (Object.keys(cfg.referencia || {}).length || (cfg.extras || []).length ? ' ou valor de referência' : '') + ' de cada categoria fixa.')])]);
  /* ---- este mês: o que já se vendeu, o que falta e quanto por dia ---- */
  if (be && iAtual >= 0) {
    var vAte = vendas[iAtual], falta = Math.max(0, be - vAte), dia = agoraD.getDate(), restam = diasMes - dia;
    var nTot = 0, vTot = 0; idxConta.forEach(function(i){ nTot += nVendas[i]; vTot += vendas[i]; });
    var ticketH = nTot ? vTot / nTot : 0;
    /* Preço de um tratamento: o do mês (campanha), o médio configurado, ou a média histórica. */
    var precoCfg = (cfg.precoMes && cfg.precoMes[agora]) || cfg.preco || null;
    var ticket = precoCfg ? (comIva || !semIva ? precoCfg : precoCfg / (1 + (cfg.ivaVendas || 0) / 100)) : ticketH;
    var ticketTxt = precoCfg ? ((cfg.precoMes && cfg.precoMes[agora]) ? 'preço de ' + FN_MESES_L[agoraD.getMonth()] : 'preço médio') + tagV : 'média' + tagV;
    var proj = vAte / dia * diasMes;
    var pAte = Math.min(1, vAte / be), pTempo = dia / diasMes;
    var corM = vAte >= be ? 'var(--fn-in)' : pAte >= pTempo ? 'var(--fn-warn,#d08a1e)' : 'var(--fn-out)';
    zona.appendChild(h('div', { class: 'be-mes' }, [
      h('div', { class: 'be-mes-c' }, [
        h('div', { class: 'be-rot' }, 'Este mês · ' + FN_MESES_L[agoraD.getMonth()] + ' · dia ' + dia + ' de ' + diasMes),
        h('div', { class: 'be-mes-n' }, [h('b', { style: 'color:' + corM }, fnEur0(vAte)), h('span', null, ' de ' + fnEur0(be))]),
        h('div', { class: 'be-regua', style: 'margin:14px 0 6px' }, [
          h('i', { class: 'be-enche', style: 'width:' + (pAte * 100) + '%;background:' + corM }),
          h('b', { class: 'be-marca', style: 'left:' + (pTempo * 100) + '%;background:var(--muted)' }, [h('span', null, 'hoje')])]),
        h('div', { class: 'be-legenda' }, [h('span', null, Math.round(pAte * 100) + ' % do break-even'), h('span', { class: 'fn-muted' }, Math.round(pTempo * 100) + ' % do mês passado')])]),
      h('div', { class: 'be-mes-k' }, [
        h('div', null, [h('small', null, 'Falta vender'), h('b', { class: falta ? 'rl-neg' : 'rl-pos' }, falta ? fnEur0(falta) : 'nada — já pagou o mês')]),
        h('div', null, [h('small', null, 'Por dia, até ao fim do mês'), h('b', null, falta && restam ? fnEur0(falta / restam) : '—'), h('em', null, restam + (restam === 1 ? ' dia' : ' dias') + ' por diante')]),
        h('div', null, [h('small', null, 'Em tratamentos'), h('b', null, falta && ticket ? '≈ ' + Math.ceil(falta / ticket) : '—'), h('em', null, ticket ? 'a ' + fnEur0(ticket) + ' cada (' + ticketTxt + ')' : '')]),
        h('div', null, [h('small', null, 'Ao ritmo de agora'), h('b', { class: proj >= be ? 'rl-pos' : 'rl-neg' }, fnEur0(proj)), h('em', null, 'no fim do mês (' + Math.round(proj / be * 100) + ' %)')])])]));
  }
  zona.appendChild(hero);
  /* E se… : o resultado do mês para um valor de vendas à escolha. */
  var simV = h('b', { class: 'be-simv' }), simR = h('span', { class: 'be-simr' });
  var rng = h('input', { type: 'range', min: '0', max: String(Math.ceil(Math.max(be || 0, mV) * 1.6 / 100) * 100 || 1000), step: '50', value: String(Math.round((vV || mV) / 50) * 50), 'aria-label': 'Vendas por mês' });
  var simular = function(){ var v = Number(rng.value), r = v * margemV - mFix; simV.textContent = fnEur0(v) + ' / mês'; simR.textContent = (r >= 0 ? 'lucro ' : 'prejuízo ') + fnEur0(Math.abs(r)) + ' por mês'; simR.className = 'be-simr ' + (r >= 0 ? 'rl-pos' : 'rl-neg'); };
  rng.addEventListener('input', simular); simular();
  zona.appendChild(h('div', { class: 'be-sim' }, [h('span', { class: 'be-rot' }, 'E se as vendas forem' + (comIva ? ' (com IVA)' : '')), simV, rng, simR]));
  /* ---- gráfico: vendas de cada mês e a linha do break-even ---- */
  var mx = Math.max.apply(null, vendas.filter(function(_, i){ return emVista[i]; }).concat([be || 0, 1])) * 1.08;
  var bar = h('div', { class: 'be-barras' });
  meses.forEach(function(k, i){
    if (!emVista[i]) return;
    var v = vendas[i], p = be ? v / be : 0, ro = vendasN[i] - varis[i] - fixos[i];
    var c = p >= 1 ? 'var(--fn-in)' : p >= 0.7 ? 'var(--fn-warn,#d08a1e)' : 'color-mix(in srgb,var(--accent) 55%,transparent)';
    bar.appendChild(h('div', { class: 'be-col' + (naMedia[i] ? '' : ' fora'), title: rlMes(k) + ': vendas ' + fnEur0(v) + (be ? ' (' + Math.round(p * 100) + '% do break-even)' : '') + ' · resultado da operação ' + fnEur0(ro) }, [
      h('span', { class: 'be-v' }, v ? fnEur0(v) : ''),
      h('i', { style: 'height:' + Math.max(0.5, v / mx * 100) + '%;background:' + c }),
      h('small', null, fnMesCurto(k)),
      h('em', { class: rlCls(ro) }, Math.abs(ro) < 0.5 ? '' : (ro > 0 ? '+' : '−') + fnEur0(Math.abs(ro)).replace(' €', ''))]));
  });
  if (be) bar.appendChild(h('div', { class: 'be-linha', style: 'bottom:calc(38px + (100% - 38px) * ' + (be / mx) + ')' }, [h('span', null, 'break-even ' + fnEur0(be))]));
  zona.appendChild(fnCard('Vendas mês a mês', h('span', { class: 'be-leg' }, [h('i', { style: 'background:var(--fn-in)' }), 'pagou tudo', h('i', { style: 'background:var(--fn-warn,#d08a1e)' }), '≥ 70 %', h('i', { style: 'background:color-mix(in srgb,var(--accent) 55%,transparent)' }), 'abaixo', h('span', { class: 'fn-muted' }, '· por baixo: resultado da operação')]), [bar]));
  /* ---- tabela ---- */
  var cab = h('tr', null, [h('th', null, 'Operação')].concat(meses.filter(function(_, i){ return emVista[i]; }).map(function(m){ return h('th', null, rlMes(m)); })).concat([h('th', { class: 't' }, 'Base/mês')]));
  var tb = h('tbody');
  var linha = function(nome, a, sinal, cls, base){
    var b = base != null ? base : med(a) * sinal;
    tb.appendChild(h('tr', { class: cls || '' }, [h('td', null, nome)].concat(a.map(function(v, i){ return emVista[i] ? h('td', { class: rlCls(v * sinal), style: naMedia[i] ? '' : 'opacity:.45' }, rlNum(v * sinal)) : null; }).filter(Boolean))
      .concat([h('td', { class: 't ' + rlCls(b) }, rlNum(b))])));
  };
  var lista = function(cl){ return Object.keys(cats).map(function(k){ return cats[k]; }).filter(function(c){ return c.classe === cl; }).sort(function(a, b){ return med(b.v) - med(a.v); }); };
  var resM = meses.map(function(_, i){ return vendasN[i] - varis[i] - fixos[i]; }), resB = mVN - mVar - mFix;
  var nomeFixo = function(c){ return c.nome + (cfg.referencia && cfg.referencia[c.id] != null ? ' (ref.)' : '') + (eRenda(c) && retRenda ? ' (+ retenção)' : ''); };
  if (comIva) {
    /* Tudo como passou no banco (com IVA); o IVA líquido ao Estado numa linha. */
    var gFixo = function(c){ return baseFixa(c) + (cfg.referencia && cfg.referencia[c.id] != null ? cfg.referencia[c.id] * (c.iva || 0) / 100 : med(c.g) - med(c.v)); };
    var mVarG = med(varisG), mFixG = lista('fixo').reduce(function(s, c){ return s + gFixo(c); }, 0) + (cfg.extras || []).reduce(function(s, x){ return s + x.valor; }, 0);
    linha('Vendas recebidas', vendas, 1, 'sec');
    lista('venda').forEach(function(c){ linha(c.nome, c.g, 1); });
    linha('Custos variáveis pagos', varisG, -1, 'sec');
    lista('variavel').forEach(function(c){ linha(c.nome, c.g, -1); });
    linha('Custos fixos pagos', fixosG, -1, 'sec', -mFixG);
    lista('fixo').forEach(function(c){ linha(nomeFixo(c), c.g, -1, '', -gFixo(c)); });
    (cfg.extras || []).forEach(function(x){ linha(x.nome + ' (extra)', z(), -1, '', -x.valor); });
    linha('IVA a entregar ao Estado (vendas − dedutível)', meses.map(function(_, i){ return -(vendas[i] - vendasN[i]) + (varisG[i] - varis[i]) + (fixosG[i] - fixos[i]); }), 1, 'sec', resB - mV + mVarG + mFixG);
  } else {
    linha('Vendas', vendas, 1, 'sec');
    lista('venda').forEach(function(c){ linha(c.nome, c.v, 1); });
    linha('Custos variáveis', varis, -1, 'sec');
    lista('variavel').forEach(function(c){ linha(c.nome, c.v, -1); });
    linha('Margem de contribuição', meses.map(function(_, i){ return vendas[i] - varis[i]; }), 1, 'sec');
    linha('Custos fixos', fixos, -1, 'sec', -mFix);
    lista('fixo').forEach(function(c){ linha(nomeFixo(c), c.v, -1, '', -baseFixa(c)); });
    (cfg.extras || []).forEach(function(x){ linha(x.nome + ' (extra)', z(), -1, '', -x.valor); });
  }
  linha('Resultado da operação', resM, 1, 'res', resB);
  var fora = lista('fora');
  zona.appendChild(h('details', { class: 'be-det' }, [h('summary', null, 'Ver a operação rubrica a rubrica'), h('div', null, [
    h('p', { class: 'fn-nota', style: 'margin:0 0 8px' }, 'Os meses mostram o que saiu e entrou de facto. A coluna «Base/mês» é a que entra no cálculo: a média dos meses escolhidos ou, nos fixos com «(ref.)», o valor de referência. Ficam de fora os suprimentos, as devoluções ao sócio' + (fora.length ? ' e ' + fora.map(function(c){ return c.nome; }).join(', ') : '') + '.'),
    h('div', { class: 'fn-scroll' }, [h('table', { class: 'rl-mapa' }, [h('thead', null, [cab]), tb])])])]));
}

/* A janela da configuração: tudo o que entra no break-even. */
function rlOpConfig(d, cfg, cats, med, emp, meses, desde){
  var c2 = JSON.parse(JSON.stringify(cfg));
  var sDesde = h('select', { class: 'fn-sel' }, meses.map(function(k){ return h('option', { value: k }, rlMes(k)); }));
  sDesde.value = desde;
  var sMedia = h('select', { class: 'fn-sel' }, [['todos', 'Todos os meses fechados desde o início'], ['3', 'Só os últimos 3 meses'], ['6', 'Só os últimos 6 meses'], ['12', 'Só os últimos 12 meses']].map(function(o){ return h('option', { value: o[0] }, o[1]); }));
  sMedia.value = c2.media || 'todos';
  var iMargem = h('input', { class: 'fn-in', inputmode: 'decimal', placeholder: 'calculada', value: c2.margem != null ? String(c2.margem).replace('.', ',') : '', style: 'width:110px' });
  var cSem = h('input', { type: 'checkbox', checked: c2.semIva !== false });
  var cVer = h('input', { type: 'checkbox', checked: c2.verComIva !== false });
  var iIvaV = h('input', { class: 'fn-in', inputmode: 'decimal', value: String(c2.ivaVendas != null ? c2.ivaVendas : 23), style: 'width:70px' });
  var iRet = h('input', { class: 'fn-in', inputmode: 'decimal', value: String(c2.retencaoRenda != null ? c2.retencaoRenda : 275).replace('.', ','), style: 'width:90px' });
  var iPreco = h('input', { class: 'fn-in', inputmode: 'decimal', placeholder: 'média', value: c2.preco != null ? String(c2.preco).replace('.', ',') : '', style: 'width:90px' });
  var mesAg = fnHoje().slice(0, 7);
  var iPrecoMes = h('input', { class: 'fn-in', inputmode: 'decimal', placeholder: 'igual', value: c2.precoMes && c2.precoMes[mesAg] != null ? String(c2.precoMes[mesAg]).replace('.', ',') : '', style: 'width:90px' });
  var tb = h('tbody');
  var lst = Object.keys(cats).map(function(k){ return cats[k]; }).filter(function(c){ return c.classe !== 'venda'; }).sort(function(a, b){ return med(b.v) - med(a.v); });
  var ctl = {};
  lst.forEach(function(c){
    var sel = h('select', { class: 'fn-sel' }, [['fixo', 'Fixo'], ['variavel', 'Variável'], ['fora', 'Fora da operação']].map(function(o){ return h('option', { value: o[0] }, o[1]); }));
    sel.value = c.classe;
    var ref = h('input', { class: 'fn-in', inputmode: 'decimal', placeholder: 'média', value: c2.referencia && c2.referencia[c.id] != null ? String(c2.referencia[c.id]).replace('.', ',') : '', style: 'width:100px;text-align:right' });
    var cObj = c.id ? FN.base.categorias.filter(function(x){ return x.id === c.id; })[0] : null;
    var iva = h('select', { class: 'fn-sel', 'aria-label': 'IVA dedutível' }, [0, 6, 13, 23].map(function(t){ return h('option', { value: String(t) }, t ? t + ' %' : 'sem IVA'); }));
    iva.value = String(rlOpIva(c2, cObj));
    var pinta = function(){ ref.disabled = sel.value !== 'fixo'; ref.style.opacity = ref.disabled ? '.4' : '1'; };
    sel.addEventListener('change', pinta); pinta();
    ctl[c.id] = { sel: sel, ref: ref, iva: iva, def: rlOpIva({}, cObj) };
    tb.appendChild(h('tr', null, [h('td', null, c.nome), h('td', { class: 'r' }, fnEur0(med(c.v))), h('td', null, [sel]), h('td', null, [iva]), h('td', { class: 'r' }, [ref])]));
  });
  var extras = h('div', { style: 'display:flex;flex-direction:column;gap:6px' });
  var novaExtra = function(x){
    var n = h('input', { class: 'fn-in', placeholder: 'ex.: Ordenado da Ana Lúcia', value: x ? x.nome : '', style: 'flex:1' });
    var v = h('input', { class: 'fn-in', inputmode: 'decimal', placeholder: '€/mês', value: x ? String(x.valor).replace('.', ',') : '', style: 'width:100px;text-align:right' });
    var l = h('div', { style: 'display:flex;gap:6px;align-items:center' }, [n, v, h('button', { type: 'button', class: 'btn small', 'aria-label': 'Tirar', onclick: function(){ l.remove(); } }, '✕')]);
    l._n = n; l._v = v; extras.appendChild(l);
  };
  (c2.extras || []).forEach(novaExtra);
  var num = function(s){ s = String(s || '').trim().replace(/\s/g, '').replace(',', '.'); return s === '' ? null : Number(s); };
  fnJanela('⚙ Configurar o break-even', [
    h('p', { class: 'fn-nota', style: 'margin-top:0' }, 'Break-even = custos fixos por mês ÷ margem de contribuição. Aqui escolhes que meses entram nas médias, se cada categoria é fixa, variável ou fica de fora, e valores de referência para os fixos (o ordenado a sério, mesmo que tenha sido pago em atraso).'),
    h('div', { class: 'fn-campos' }, [fnCampo('A operação conta a partir de', sDesde), fnCampo('Meses na média', sMedia), fnCampo('Margem de contribuição à mão (%)', iMargem)]),
    h('h4', { style: 'margin:14px 0 6px' }, 'Preço dos tratamentos'),
    h('div', { class: 'fn-campos' }, [fnCampo('Preço médio de um tratamento (€, com IVA)', iPreco), fnCampo('Preço em ' + rlMes(mesAg) + ' (campanha)', iPrecoMes)]),
    h('p', { class: 'fn-nota', style: 'margin:4px 0 0' }, 'Serve para dizer quantos tratamentos faltam este mês. Vazio: usa a média das vendas.'),
    h('h4', { style: 'margin:14px 0 6px' }, 'IVA'),
    h('label', { class: 'fn-check' }, [cSem, 'Calcular sem IVA (regime normal: o IVA liquidado e o dedutível não são da loja)']),
    h('label', { class: 'fn-check' }, [cVer, 'Mostrar as vendas com IVA, como se recebem (o break-even passa a ser o valor a receber)']),
    h('div', { class: 'fn-campos' }, [fnCampo('IVA das vendas (%)', iIvaV), fnCampo('Retenção na fonte da renda, paga no DUC (€/mês)', iRet)]),
    h('p', { class: 'fn-nota', style: 'margin:4px 0 0' }, 'Sem IVA: cada custo conta pelo valor sem o IVA da sua categoria (coluna «IVA»), o DUC fica de fora e a retenção soma-se à renda.'),
    h('h4', { style: 'margin:14px 0 6px' }, 'Categorias de custos'),
    h('div', { class: 'fn-scroll', style: 'max-height:40vh;overflow:auto' }, [h('table', { class: 'fn-tab' }, [h('thead', null, [h('tr', null, [h('th', null, 'Categoria'), h('th', { class: 'r' }, 'Média/mês'), h('th', null, 'Conta como'), h('th', null, 'IVA'), h('th', { class: 'r' }, c2.semIva !== false ? 'Referência €/mês (sem IVA)' : 'Referência €/mês')])]), tb])]),
    h('h4', { style: 'margin:14px 0 6px' }, 'Custos fixos que ainda não passam no banco'),
    extras, fnBtn('+ Custo fixo', function(){ novaExtra(); }, 'small')
  ], [{ txt: 'Guardar', pri: true, fn: function(){
    var corpo = { desde: sDesde.value, media: sMedia.value, margem: num(iMargem.value), classe: {}, referencia: {}, extras: [],
      semIva: cSem.checked, verComIva: cVer.checked, preco: num(iPreco.value), precoMes: Object.assign({}, c2.precoMes || {}), ivaVendas: num(iIvaV.value), retencaoRenda: num(iRet.value), ivaCat: {} };
    lst.forEach(function(c){
      var k = ctl[c.id], def = rlOpClasse({ classe: {} }, c.id ? FN.base.categorias.filter(function(x){ return x.id === c.id; })[0] : null);
      if (k.sel.value !== def) corpo.classe[c.id] = k.sel.value;
      var r = num(k.ref.value); if (k.sel.value === 'fixo' && r != null) corpo.referencia[c.id] = r;
      if (Number(k.iva.value) !== k.def) corpo.ivaCat[c.id] = Number(k.iva.value);
    });
    var pm = num(iPrecoMes.value); if (pm) corpo.precoMes[mesAg] = pm; else delete corpo.precoMes[mesAg];
    Array.prototype.forEach.call(extras.children, function(l){ var v = num(l._v.value); if (l._n.value.trim() && v) corpo.extras.push({ nome: l._n.value.trim(), valor: v }); });
    return fnApi('/api/financas/breakeven/' + emp, 'PUT', corpo).then(function(r){ RL_OP.cfg = r; RL_OP.emp = emp; fnAviso('Break-even atualizado.'); fnRender(); }, fnErro);
  } }, { txt: 'Repor o cálculo automático', fn: function(){
    return fnApi('/api/financas/breakeven/' + emp, 'PUT', {}).then(function(r){ RL_OP.cfg = r; RL_OP.emp = emp; fnRender(); }, fnErro);
  } }], { largo: true });
}


/* O break-even de uma empresa, com a configuração e as contas da Operação
   (Relatórios › Operação & break-even), para o Início mostrar o mesmo
   número em vez de um cálculo seu. Devolve uma promessa. */
function rlBreakEvenEmpresa(emp){
  var hoje = fnHoje().slice(0, 7);
  return Promise.all([
    apiGestao('/api/financas/relatorios?ambito=empresa:' + emp + '&ano=12m'),
    apiGestao('/api/financas/breakeven/' + emp)
  ]).then(function(rr){
    var d = rr[0];
    var ini = ((d.anos && d.anos[0]) || d.de.slice(0, 4)) + '-01';
    var fim = d.meses[d.meses.length - 1] > hoje ? d.meses[d.meses.length - 1] : hoje;
    var todosM = []; for (var k = ini; k <= fim && todosM.length < 60; k = fnSomaMes(k, 1)) todosM.push(k);
    var fimDia = new Date(Number(fim.slice(0, 4)), Number(fim.slice(5, 7)), 0).getDate();
    return apiGestao('/api/financas/movimentos?ambito=tudo&limite=50000&de=' + ini + '-01&ate=' + fim + '-' + fimDia).then(function(m){
      var cfg = Object.assign({ desde: '', media: 'todos', classe: {}, referencia: {}, extras: [], margem: null, semIva: true, ivaVendas: 23, ivaCat: {}, retencaoRenda: 275 }, rr[1] || {});
      return rlOpDesenhar(document.createElement('div'), Object.assign({}, d, { mesesTodos: todosM }), cfg, m.movimentos || [], String(emp), true);
    });
  });
}
window.rlBreakEvenEmpresa = rlBreakEvenEmpresa;
