/* Farol - o Orcamento no Hoje (11 out 2026).
 *
 * Um cartao na coluna da direita, por cima da Agenda, com o que pede atencao
 * no orcamento do mes:
 *
 *   - o total gasto contra o orcado, com a marca do dia em que se esta;
 *   - Estourado: categorias que ja passaram o que tinham (o acumulado conta);
 *   - Acima do ritmo: categorias variaveis que gastaram mais do que a parte
 *     do mes que ja passou justifica;
 *   - Fixos por pagar: categorias fixas (renda, credito, seguros) ainda sem
 *     movimento este mes;
 *   - Fora do orcamento: o que se gastou em categorias sem orcamento.
 *
 * O resto conta-se numa linha («N dentro do ritmo»). Clicar numa linha ou no
 * «Ver orcamentos» abre Financas > Orcamentos.
 *
 * Le o mesmo /api/financas/orcamentos do ecra dos orcamentos. Nao toca no
 * app.js nem no hoje.js: embrulha o renderHoje.
 */
'use strict';

var HO = { dados: null, lido: 0, aPedir: false, mes: null, atual: null, hist: null, histLido: 0 };
/* Meses de orcamento (o ciclo de 25 a 24 com o nome do mes em que acaba).
   HO.mes vazio e o mes corrente; com um mes passado o cartao mostra se esse
   mes cumpriu (25 dez 2026, pedido do Marco). */
function hoSomaMes(ym, n) { var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
function hoPassado() { return Boolean(HO.mes && HO.atual && HO.mes < HO.atual); }
function hoMesLongo(ym) { return new Date(ym + '-15T00:00:00').toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }); }
function hoTotais(d) {
  var orc = 0, gasto = 0, dentro = 0, n = 0;
  (d.linhas || []).filter(function (l) { return l.natureza === 'despesa'; }).forEach(function (l) {
    var g = Math.max(0, Number(l.gasto) || 0), tem = Number(l.mensal) + (l.acumula ? Number(l.acumulado) : 0);
    orc += Number(l.mensal); gasto += g; n++;
    if (g <= tem + Math.max(1, tem * 0.02)) dentro++;
  });
  return { orc: orc, gasto: gasto, dentro: dentro, n: n };
}
function hoIr(n) {
  var base = HO.mes || HO.atual; if (!base) return;
  var alvo = hoSomaMes(base, n);
  if (HO.atual && alvo >= HO.atual) alvo = null;
  if (alvo === HO.mes) return;
  HO.mes = alvo; HO.dados = null; HO.lido = 0;
  hoLer(true);
}

var HO_CSS =
  '#hoOrc .ho-tot{display:flex;align-items:baseline;gap:8px;margin-bottom:6px}' +
  '#hoOrc .ho-tot b{font-family:var(--serif);font-size:1.35rem;font-weight:500;color:var(--ink)}' +
  '#hoOrc .ho-tot span{color:var(--muted);font-size:.8125rem}' +
  '#hoOrc .ho-bar{position:relative;height:8px;background:var(--line-soft);border-radius:4px;overflow:visible;margin:4px 0 4px}' +
  '#hoOrc .ho-bar i{display:block;height:100%;background:var(--accent);border-radius:4px;max-width:100%}' +
  '#hoOrc .ho-bar i.over{background:var(--bad)}#hoOrc .ho-bar i.near{background:var(--warn)}' +
  '#hoOrc .ho-bar em{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--ink);opacity:.55;border-radius:1px}' +
  '#hoOrc header{flex-wrap:wrap;gap:8px}' +
  '#hoOrc .ho-nav{display:inline-flex;align-items:center;gap:2px;border:1px solid var(--line);border-radius:999px;padding:2px;background:var(--surface-2)}' +
  '#hoOrc .ho-nav button{border:0;background:none;width:26px;height:24px;border-radius:999px;cursor:pointer;color:var(--ink-2);font-size:1rem;line-height:1}' +
  '#hoOrc .ho-nav button:hover:not(:disabled){background:var(--surface);box-shadow:var(--shadow)}' +
  '#hoOrc .ho-nav button:disabled{opacity:.3;cursor:default}' +
  '#hoOrc .ho-nav span{font-family:var(--mono);font-size:.6875rem;letter-spacing:.04em;color:var(--muted);padding:0 6px;white-space:nowrap}' +
  '#hoOrc .ho-veredito{display:flex;align-items:center;gap:10px;border-radius:10px;padding:10px 12px;margin:0 0 10px;font-size:.8125rem}' +
  '#hoOrc .ho-veredito.ok{background:color-mix(in srgb,var(--good) 12%,transparent);color:var(--good)}' +
  '#hoOrc .ho-veredito.bad{background:color-mix(in srgb,var(--bad) 12%,transparent);color:var(--bad)}' +
  '#hoOrc .ho-veredito b{font-size:.9375rem}' +
  '#hoOrc .ho-veredito small{color:var(--ink-2);margin-left:auto;text-align:right}' +
  '#hoOrc .ho-hist{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:2px 0 12px}' +
  '#hoOrc .ho-hist button{border:1px solid var(--line-soft);background:var(--surface);border-radius:8px;padding:6px 4px 5px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;font:inherit}' +
  '#hoOrc .ho-hist button:hover{border-color:var(--accent)}#hoOrc .ho-hist button.on{border-color:var(--accent);background:var(--accent-soft)}' +
  '#hoOrc .ho-hist .col{width:14px;height:34px;background:var(--line-soft);border-radius:3px;position:relative;overflow:hidden}' +
  '#hoOrc .ho-hist .col i{position:absolute;left:0;right:0;bottom:0;background:var(--good);border-radius:3px}#hoOrc .ho-hist .col i.over{background:var(--bad)}' +
  '#hoOrc .ho-hist .m{font-family:var(--mono);font-size:.625rem;color:var(--muted);text-transform:uppercase}' +
  '#hoOrc .ho-hist .p{font-family:var(--mono);font-size:.625rem;color:var(--ink-2)}' +
  '#hoOrc .ho-hist .p.bad{color:var(--bad)}' +
  '#hoOrc .ho-leg{display:flex;justify-content:space-between;font-size:.6875rem;color:var(--faint);margin-bottom:10px}' +
  '#hoOrc h4{font-family:var(--mono);font-size:.6875rem;letter-spacing:.07em;text-transform:uppercase;font-weight:500;color:var(--muted);margin:12px 0 4px;display:flex;gap:6px}' +
  '#hoOrc h4 .n{color:var(--faint)}' +
  '#hoOrc h4.bad{color:var(--bad)}#hoOrc h4.warn{color:var(--warn)}' +
  '#hoOrc ul{list-style:none;margin:0;padding:0}' +
  '#hoOrc li{display:grid;grid-template-columns:1fr auto;column-gap:10px;row-gap:3px;padding:6px 6px;margin:0 -6px;border-radius:8px;cursor:pointer}' +
  '#hoOrc li:hover{background:var(--surface-2)}' +
  '#hoOrc li .nm{font-size:.8125rem;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#hoOrc li .vl{font-size:.75rem;color:var(--ink-2);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}' +
  '#hoOrc li .nt{grid-column:1 / -1;font-size:.6875rem;color:var(--muted)}' +
  '#hoOrc li .nt.bad{color:var(--bad)}#hoOrc li .nt.warn{color:var(--warn)}' +
  '#hoOrc li .ho-bar{grid-column:1 / -1;height:5px;margin:0}' +
  '#hoOrc li .ho-bar em{top:-2px;bottom:-2px}' +
  '#hoOrc .ho-ok{font-size:.75rem;color:var(--muted);margin-top:12px;display:flex;align-items:center;gap:8px}' +
  '#hoOrc .ho-ok::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--good);flex:none}' +
  '#hoOrc .ho-vazio{font-size:.8125rem;color:var(--muted)}' +
  '#hoOrc h4.fav{color:var(--ink-2)}#hoOrc h4.fav::before{content:"\u2605";color:#D99A1E;letter-spacing:0}' +
  '#hoOrc .ho-fav{border-bottom:1px solid var(--line-soft);padding-bottom:8px;margin-bottom:2px}';

function hoEstilo() {
  if (document.getElementById('hoCss')) return;
  var s = document.createElement('style'); s.id = 'hoCss'; s.textContent = HO_CSS;
  document.head.appendChild(s);
}

/* Euros a portuguesa: ponto nos milhares (o pt-PT do browser nao o poe em
   numeros de quatro algarismos), virgula nos centimos e so abaixo dos 100 €. */
function hoEur(v) {
  var n = Math.abs(Number(v) || 0);
  var dec = n < 100 && Math.round(n * 100) % 100 ? 2 : 0;
  var p = n.toFixed(dec).split('.');
  var s = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : '') + ' €';
  return Number(v) < 0 ? '−' + s : s;
}

/* Que parte do mes ja passou (0 a 1), contando o dia de hoje. */
/* O mes do orcamento e o ciclo de 25 a 24 que o servidor manda em
   d.periodo; sem ele, o mes do calendario. */
function hoRitmo(d) {
  var p = d && d.periodo;
  if (p && p.de && p.ate) {
    var de = new Date(p.de + 'T00:00:00'), ate = new Date(p.ate + 'T00:00:00');
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var dias = Math.round((ate - de) / 864e5) + 1;
    var dia = Math.min(dias, Math.max(1, Math.round((hoje - de) / 864e5) + 1));
    return { dia: dia, dias: dias, f: dia / dias, de: p.de, ate: p.ate };
  }
  var n = new Date();
  var t = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
  return { dia: n.getDate(), dias: t, f: n.getDate() / t };
}
function hoDataCurta(iso) {
  return Number(iso.slice(8, 10)) + ' ' + new Date(iso + 'T00:00:00').toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '');
}

function hoMesNome() {
  return new Date().toLocaleDateString('pt-PT', { month: 'long' });
}

/* Os movimentos que fizeram o gasto de uma linha do orcamento, numa janela
   (20 dez 2026, pedido do Marco: clicar num orcamento estourado nao muda de
   pagina - mostra o que o estourou). Do maior para o menor; cada um abre. */
function hoMovimentos(l) {
  if (!l || typeof fnJanela !== 'function' || typeof h !== 'function') { hoAbrir(); return; }
  var d = HO.dados || {};
  var r = hoRitmo(d);
  var de = r.de, ate = r.ate;
  var ids = l.ids || (l.categoria_id ? [l.categoria_id] : []);
  var corpo = h('div', { class: 'ho-mv' }, [h('p', { class: 'fn-muted' }, 'A ler…')]);
  var titulo = (l.nome || 'Orçamento') + (de ? ' · ' + hoDataCurta(de) + ' a ' + hoDataCurta(ate) : '');
  fnJanela(titulo, [corpo], [{ txt: 'Ver orçamentos', fn: function(){ hoAbrir(); } }], { largo: true });
  if (!document.getElementById('hoMvCss')) {
    var st = document.createElement('style'); st.id = 'hoMvCss';
    st.textContent = '.ho-mv{min-width:min(560px,86vw)}.ho-mv .ho-mv-res{display:flex;gap:16px;flex-wrap:wrap;margin:2px 0 12px;font-size:.8125rem}' +
      '.ho-mv .ho-mv-res b{font-family:var(--mono)}.ho-mv .bad{color:var(--bad)}' +
      '.ho-mv ul{list-style:none;margin:0;padding:0;max-height:55vh;overflow:auto;border-top:1px solid var(--line-soft)}' +
      '.ho-mv li{display:grid;grid-template-columns:56px 1fr auto;gap:10px;align-items:baseline;padding:8px 4px;border-bottom:1px solid var(--line-soft);cursor:pointer;font-size:.8125rem}' +
      '.ho-mv li:hover{background:var(--surface-2)}.ho-mv li .dt{font-family:var(--mono);color:var(--muted);font-size:.75rem}' +
      '.ho-mv li .ds{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ho-mv li .ds small{display:block;color:var(--muted);font-size:.6875rem}' +
      '.ho-mv li .vl{font-family:var(--mono);text-align:right}.ho-mv li .vl.in{color:var(--good)}' +
      '.ho-mv .ho-mv-nota{font-size:.75rem;color:var(--muted);margin-top:10px}';
    document.head.appendChild(st);
  }
  if (!ids.length) { corpo.innerHTML = ''; corpo.appendChild(h('p', { class: 'fn-muted' }, 'Esta linha não tem categoria.')); return; }
  Promise.all(ids.map(function(id){
    return fetch('/api/financas/movimentos?categoria=' + id + (de ? '&de=' + de + '&ate=' + ate : '') + '&ambito=pessoal&limite=1000', { credentials: 'same-origin' })
      .then(function(x){ return x.json(); }).then(function(j){ return j.movimentos || []; });
  })).then(function(listas){
    var ms = [].concat.apply([], listas).filter(function(m){ return Number(m.valor) !== 0; });
    ms.sort(function(a, b){ return Number(a.valor) - Number(b.valor); });
    var gasto = Math.max(0, -ms.reduce(function(t, m){ return t + Number(m.valor); }, 0));
    var mensal = Number(l.mensal) || 0, acum = l.acumula ? Number(l.acumulado) || 0 : 0;
    var tem = mensal + acum;
    corpo.innerHTML = '';
    var res = h('div', { class: 'ho-mv-res' }, [
      h('span', null, ['Gasto ', h('b', null, hoEur(Number(l.gasto) || gasto))]),
      h('span', null, ['Orçamento do mês ', h('b', null, hoEur(mensal))]),
      acum ? h('span', null, ['Acumulado ', h('b', { class: acum < 0 ? 'bad' : '' }, hoEur(acum))]) : null,
      h('span', null, ['Disponível ', h('b', { class: tem < 0 ? 'bad' : '' }, hoEur(tem))]),
      (Number(l.gasto) || gasto) > tem ? h('span', { class: 'bad' }, [h('b', null, hoEur((Number(l.gasto) || gasto) - tem)), ' acima']) : null
    ].filter(Boolean));
    corpo.appendChild(res);
    if (!ms.length) corpo.appendChild(h('p', { class: 'fn-muted' }, 'Sem movimentos desta categoria neste período.'));
    else {
      var ul = h('ul');
      ms.forEach(function(m){
        var v = Number(m.valor);
        var li = h('li', null, [
          h('span', { class: 'dt' }, hoDataCurta(m.data)),
          h('span', { class: 'ds' }, [m.titulo || m.descricao || 'Movimento', h('small', null, [m.conta || m.conta_nome || '', m.entidade ? ' · ' + m.entidade : ''].join(''))]),
          h('span', { class: 'vl' + (v > 0 ? ' in' : '') }, hoEur(v))
        ]);
        li.addEventListener('click', function(){
          if (typeof fnMovJanela !== 'function') return;
          /* Vindo do Hoje, as Financas podem ainda nao ter lido as contas e as
             categorias: sem elas o detalhe sai sem conta e sem categoria. */
          if (window.FN && !FN.base && typeof fnBase === 'function') fnBase().then(function(){ fnMovJanela(m); });
          else fnMovJanela(m);
        });
        ul.appendChild(li);
      });
      corpo.appendChild(ul);
    }
    if (acum < 0) corpo.appendChild(h('p', { class: 'ho-mv-nota' }, 'O acumulado negativo é o que ficou acima do orçamento nos meses anteriores: esta categoria acumula, por isso o que passou ainda conta este mês.'));
  }).catch(function(){ corpo.innerHTML = ''; corpo.appendChild(h('p', { class: 'fn-muted' }, 'Não foi possível ler os movimentos.')); });
}

/* Abre Financas > Orcamentos. */
function hoAbrir() {
  try {
    if (window.FN) { FN.aba.financas = 'orcamentos'; if (typeof fnGuardar === 'function') fnGuardar(); }
    show('financas');
  } catch (e) { console.error('[farol] abrir orcamentos', e); }
}

function hoBarra(pct, ritmo, cls) {
  var b = el('div', 'ho-bar');
  var i = document.createElement('i');
  i.style.width = Math.max(0, Math.min(100, pct)) + '%';
  if (cls) i.className = cls;
  b.appendChild(i);
  if (ritmo != null) {
    var m = document.createElement('em');
    m.style.left = 'calc(' + Math.round(ritmo * 100) + '% - 1px)';
    m.title = 'Hoje';
    b.appendChild(m);
  }
  return b;
}

/* Classifica cada linha do orcamento. O acumulado conta como dinheiro que a
   categoria tem: uma categoria que acumula e chega ao mes com folga nao esta
   «acima do ritmo» so por ter gasto mais do que o mensal. */
function hoClassificar(d) {
  var r = hoRitmo(d);
  var linhas = (d.linhas || []).filter(function (l) { return l.natureza === 'despesa'; });
  var out = { estourado: [], ritmo: [], fixos: [], ok: 0, fora: [], r: r, orc: 0, gasto: 0 };
  linhas.forEach(function (l) {
    var tem = Number(l.mensal) + (l.acumula ? Number(l.acumulado) : 0);
    var gasto = Math.max(0, Number(l.gasto) || 0);
    out.orc += Number(l.mensal);
    out.gasto += gasto;
    /* Os favoritos tem bloco proprio, sempre a vista: nao se repetem abaixo. */
    if (l.favorito || ((HO.dados && HO.dados.grupos_fav) || []).indexOf(l.grupo) >= 0) return;
    var nome = l.nome || '';
    var pct = tem > 0 ? gasto / tem * 100 : (gasto > 0 ? 999 : 0);
    var x = { l: l, nome: nome, tem: tem, gasto: gasto, pct: pct };
    /* Estourado so a partir de 1 € e 2% acima: os centimos de um seguro
       que subiu nao sao um alarme. */
    if (gasto > tem + Math.max(1, tem * 0.02)) { out.estourado.push(x); return; }
    if (l.fixa) {
      if (gasto === 0) out.fixos.push(x); else out.ok++;
      return;
    }
    /* Acima do ritmo: mais de 15 pontos a frente do mes e ja com metade
       gasta - no inicio do mes uma compra so nao chega para alarmar. */
    if (pct >= 50 && pct > r.f * 100 + 15) { out.ritmo.push(x); return; }
    out.ok++;
  });
  out.estourado.sort(function (a, b) { return (b.gasto - b.tem) - (a.gasto - a.tem); });
  out.ritmo.sort(function (a, b) { return b.pct - a.pct; });
  out.fixos.sort(function (a, b) { return b.tem - a.tem; });
  out.fora = (d.sem || []).filter(function (s) { return s.gasto >= 20; }).slice(0, 4);
  out.foraTotal = (d.sem || []).reduce(function (s, x) { return s + x.gasto; }, 0);
  return out;
}

function hoLinha(x, tipo, r) {
  var li = el('li');
  li.appendChild(el('span', 'nm', x.nome));
  li.appendChild(el('span', 'vl', hoEur(x.gasto) + ' / ' + hoEur(x.tem)));
  if (tipo !== 'fixo') li.appendChild(hoBarra(x.pct, tipo === 'estourado' ? null : r.f, tipo === 'estourado' ? 'over' : 'near'));
  var nt;
  if (tipo === 'estourado') nt = el('span', 'nt bad', hoEur(x.gasto - x.tem) + ' acima do orçamento');
  else if (tipo === 'ritmo') {
    /* Ao ritmo de agora, quanto se gasta no mes inteiro. */
    var proj = r.f > 0 ? x.gasto / r.f : x.gasto;
    nt = el('span', 'nt warn', Math.round(x.pct) + '% gasto com ' + Math.round(r.f * 100) + '% do mês · restam ' + hoEur(x.tem - x.gasto) +
      (proj > x.tem ? ' · a este ritmo, ' + hoEur(proj) : ''));
  } else nt = el('span', 'nt', hoPassado() ? 'Sem movimento nesse mês' : 'Ainda sem movimento este mês');
  li.appendChild(nt);
  li.addEventListener('click', function(){ hoMovimentos(x.l); });
  return li;
}

function hoBloco(box, titulo, cls, lista, tipo, r) {
  if (!lista.length) return;
  var t = el('h4', cls);
  t.appendChild(el('span', null, titulo));
  t.appendChild(el('span', 'n', String(lista.length)));
  box.appendChild(t);
  var ul = el('ul');
  lista.forEach(function (x) { ul.appendChild(hoLinha(x, tipo, r)); });
  box.appendChild(ul);
}

function hoCartao() {
  var col = document.querySelector('#view-hoje .grid.split > .stack:nth-child(2)');
  if (!col) return null;
  var card = document.getElementById('hoOrc');
  if (!card) {
    card = el('div', 'card'); card.id = 'hoOrc';
    col.insertBefore(card, col.firstChild);
  }
  return card;
}

function hoDesenhar() {
  var card = hoCartao();
  if (!card) return;
  hoEstilo();
  clear(card);
  var hd = el('header');
  hd.appendChild(el('h3', null, 'Orçamento'));
  var nav = el('span', 'ho-nav');
  var ant = el('button', null, '‹'); ant.type = 'button'; ant.title = 'Mês anterior'; ant.setAttribute('aria-label', 'Mês anterior');
  ant.disabled = !HO.atual; ant.addEventListener('click', function () { hoIr(-1); });
  var st = el('span', null, HO.mes ? hoMesLongo(HO.mes) : hoMesNome());
  var seg = el('button', null, '›'); seg.type = 'button'; seg.title = 'Mês seguinte'; seg.setAttribute('aria-label', 'Mês seguinte');
  seg.disabled = !HO.mes; seg.addEventListener('click', function () { hoIr(1); });
  nav.appendChild(ant); nav.appendChild(st); nav.appendChild(seg);
  hd.appendChild(nav);
  if (HO.mes) {
    var volta = el('button', 'btn small', 'Mês atual'); volta.type = 'button';
    volta.addEventListener('click', function () { HO.mes = null; HO.dados = null; hoLer(true); });
    hd.appendChild(volta);
  }
  var ver = el('button', 'btn small', 'Ver orçamentos');
  ver.type = 'button';
  ver.addEventListener('click', hoAbrir);
  hd.appendChild(ver);
  card.appendChild(hd);

  if (!HO.dados) { card.appendChild(el('p', 'ho-vazio', 'A carregar…')); return; }
  var c = hoClassificar(HO.dados);
  if (!c.orc) {
    card.appendChild(el('p', 'ho-vazio', 'Ainda sem orçamentos. Criam-se em Finanças › Orçamentos.'));
    return;
  }
  var r = c.r, passado = hoPassado();
  st.textContent = (r.de ? hoDataCurta(r.de) + ' – ' + hoDataCurta(r.ate) : hoMesNome()) + (passado ? '' : ' · dia ' + r.dia + ' de ' + r.dias);
  if (passado) {
    /* Mes fechado: o veredito primeiro - cumpriu ou nao, e por quanto. */
    var T = hoTotais(HO.dados), cumpriu = T.gasto <= T.orc + 0.005;
    var v = el('div', 'ho-veredito ' + (cumpriu ? 'ok' : 'bad'));
    v.appendChild(el('b', null, cumpriu ? '✓ Cumprido' : '✕ Excedido'));
    v.appendChild(el('span', null, cumpriu ? 'sobraram ' + hoEur(T.orc - T.gasto) : hoEur(T.gasto - T.orc) + ' acima'));
    v.appendChild(el('small', null, T.dentro + ' de ' + T.n + ' categorias dentro'));
    card.appendChild(v);
  }

  var tot = el('div', 'ho-tot');
  tot.appendChild(el('b', null, hoEur(c.gasto)));
  tot.appendChild(el('span', null, 'de ' + hoEur(c.orc) + ' · ' + Math.round(c.gasto / c.orc * 100) + '%'));
  card.appendChild(tot);
  var pctT = c.gasto / c.orc * 100;
  card.appendChild(hoBarra(pctT, passado ? null : r.f, pctT > 100 ? 'over' : (pctT > r.f * 100 + 10 ? 'near' : '')));
  var leg = el('div', 'ho-leg');
  leg.appendChild(el('span', null, (passado ? (c.orc >= c.gasto ? 'Sobrou ' : 'Faltou ') : 'Disponível ') + hoEur(Math.abs(c.orc - c.gasto))));
  leg.appendChild(el('span', null, passado ? 'Mês fechado' : 'Mês a ' + Math.round(r.f * 100) + '%'));
  card.appendChild(leg);
  hoHistorico(card);

  /* Os favoritos (a estrela em Financas > Orcamentos): sempre a vista, com a
     barra e o que resta, estejam bem ou mal. */
  var favs = (HO.dados.linhas || []).filter(function (l) { return l.favorito; });
  /* Uma categoria inteira com estrela entra como uma linha só, com o total
     das subcategorias (as que já são favoritas sozinhas saem daqui). */
  var gfav = HO.dados.grupos_fav || [];
  if (gfav.length) {
    var soltas = favs;
    favs = gfav.map(function (g) {
      var ls = (HO.dados.linhas || []).filter(function (l) { return l.grupo === g && l.natureza === 'despesa'; });
      if (!ls.length) return null;
      return { nome: g + ' (toda)', grupo: g, natureza: 'despesa', acumula: true, ids: ls.map(function (l) { return l.categoria_id; }).filter(Boolean),
        mensal: ls.reduce(function (s, l) { return s + Number(l.mensal); }, 0),
        acumulado: ls.reduce(function (s, l) { return s + (l.acumula ? Number(l.acumulado) : 0); }, 0),
        gasto: ls.reduce(function (s, l) { return s + Math.max(0, Number(l.gasto) || 0); }, 0) };
    }).filter(Boolean).concat(soltas.filter(function (l) { return gfav.indexOf(l.grupo) < 0; }));
  }
  if (favs.length) {
    var fb = el('div', 'ho-fav');
    var ft = el('h4', 'fav');
    ft.appendChild(el('span', null, 'Favoritos'));
    ft.appendChild(el('span', 'n', String(favs.length)));
    fb.appendChild(ft);
    var ful = el('ul');
    favs.forEach(function (l) {
      var tem = Number(l.mensal) + (l.acumula ? Number(l.acumulado) : 0);
      var gasto = Math.max(0, Number(l.gasto) || 0);
      var pct = tem > 0 ? gasto / tem * 100 : (gasto > 0 ? 999 : 0);
      var meta = l.natureza !== 'despesa';
      var li = el('li');
      li.appendChild(el('span', 'nm', l.nome));
      li.appendChild(el('span', 'vl', hoEur(gasto) + ' / ' + hoEur(tem)));
      var over = !meta && gasto > tem + 0.005;
      li.appendChild(hoBarra(pct, meta ? null : r.f, over ? 'over' : (!meta && pct > r.f * 100 + 15 ? 'near' : '')));
      var resta = tem - gasto;
      li.appendChild(el('span', 'nt' + (over ? ' bad' : ''), meta
        ? hoEur(gasto) + ' poupados de ' + hoEur(tem)
        : (over ? hoEur(-resta) + ' acima do orçamento' : 'Restam ' + hoEur(resta) + ' · ' + Math.round(pct) + '% gasto')));
      li.addEventListener('click', function(){ hoMovimentos(l); });
      ful.appendChild(li);
    });
    fb.appendChild(ful);
    card.appendChild(fb);
  }

  hoBloco(card, 'Estourado', 'bad', c.estourado, 'estourado', r);
  hoBloco(card, 'Acima do ritmo', 'warn', c.ritmo, 'ritmo', r);
  /* Os fixos grandes (100 € ou mais) tem linha propria; os pequenos - as
     subscricoes - juntam-se numa so linha, para nao encherem o cartao. */
  var grandes = c.fixos.filter(function (x) { return x.tem >= 100; });
  var pequenos = c.fixos.filter(function (x) { return x.tem < 100; });
  hoBloco(card, passado ? 'Fixos sem movimento' : 'Fixos por pagar', '', grandes, 'fixo', r);
  if (pequenos.length) {
    if (!grandes.length) {
      var tf = el('h4');
      tf.appendChild(el('span', null, passado ? 'Fixos sem movimento' : 'Fixos por pagar'));
      tf.appendChild(el('span', 'n', String(pequenos.length)));
      card.appendChild(tf);
    }
    var ulp = el('ul'), lp = el('li');
    lp.appendChild(el('span', 'nm', pequenos.length + (pequenos.length === 1 ? ' pequeno' : ' pequenos')));
    lp.appendChild(el('span', 'vl', hoEur(pequenos.reduce(function (t, x) { return t + x.tem; }, 0))));
    lp.appendChild(el('span', 'nt', pequenos.map(function (x) { return x.nome; }).join(' · ')));
    lp.addEventListener('click', hoAbrir);
    ulp.appendChild(lp);
    card.appendChild(ulp);
  }

  if (c.fora.length) {
    var t = el('h4');
    t.appendChild(el('span', null, 'Fora do orçamento'));
    t.appendChild(el('span', 'n', hoEur(c.foraTotal)));
    card.appendChild(t);
    var ul = el('ul');
    c.fora.forEach(function (s) {
      var li = el('li');
      li.appendChild(el('span', 'nm', s.nome.split(' › ').pop()));
      li.appendChild(el('span', 'vl', hoEur(s.gasto)));
      if (s.media6) li.appendChild(el('span', 'nt', 'média ' + hoEur(s.media6) + '/mês'));
      li.addEventListener('click', hoAbrir);
      ul.appendChild(li);
    });
    card.appendChild(ul);
  }

  var palavra = passado ? 'do orçamento' : 'do ritmo';
  var ok = el('div', 'ho-ok', c.ok ? c.ok + (c.ok === 1 ? ' categoria dentro ' : ' categorias dentro ') + palavra : 'Nenhuma categoria dentro ' + palavra);
  if (!c.estourado.length && !c.ritmo.length && !c.fixos.length) ok.textContent = 'Tudo dentro ' + palavra + ' · ' + c.ok + ' categorias';
  if (!passado) card.appendChild(ok);
}

/* Os seis meses fechados antes do corrente, numa faixa: verde se cumpriu,
   vermelho se passou. Le-se uma vez por cinco minutos; cada mes abre-se. */
function hoHistorico(card) {
  if (!HO.atual) return;
  var box = el('div', 'ho-hist'); box.setAttribute('aria-label', 'Últimos meses');
  card.appendChild(box);
  var meses = []; for (var i = 6; i >= 1; i--) meses.push(hoSomaMes(HO.atual, -i));
  var pinta = function () {
    clear(box);
    meses.forEach(function (ym) {
      var T = HO.hist && HO.hist[ym];
      var b = el('button'); b.type = 'button';
      if (HO.mes === ym) b.className = 'on';
      var col = el('span', 'col'), fill = document.createElement('i');
      var pct = T && T.orc ? T.gasto / T.orc * 100 : 0;
      fill.style.height = Math.min(100, pct) + '%'; if (pct > 100.05) fill.className = 'over';
      col.appendChild(fill);
      b.appendChild(col);
      b.appendChild(el('span', 'm', new Date(ym + '-15T00:00:00').toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '')));
      b.appendChild(el('span', 'p' + (pct > 100.05 ? ' bad' : ''), T ? (T.orc ? Math.round(pct) + '%' : '—') : '…'));
      b.title = T ? hoMesLongo(ym) + ': ' + hoEur(T.gasto) + ' de ' + hoEur(T.orc) + ' · ' + T.dentro + ' de ' + T.n + ' categorias dentro' : hoMesLongo(ym);
      b.addEventListener('click', function () { HO.mes = HO.mes === ym ? null : ym; HO.dados = null; hoLer(true); });
      box.appendChild(b);
    });
  };
  pinta();
  if (HO.hist && Date.now() - HO.histLido < 300000) return;
  if (HO.aLerHist) return;
  HO.aLerHist = true;
  Promise.all(meses.map(function (ym) {
    return fetch('/api/financas/orcamentos?ambito=pessoal&mes=' + ym, { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return [ym, d ? hoTotais(d) : null]; }, function () { return [ym, null]; });
  })).then(function (xs) {
    HO.hist = {}; xs.forEach(function (x) { if (x[1]) HO.hist[x[0]] = x[1]; });
    HO.histLido = Date.now(); HO.aLerHist = false;
    if (document.body.contains(box)) pinta();
  });
}

/* Le os orcamentos no maximo uma vez por minuto; o Actualizar do topo
   (que chama o load e depois o renderHoje) forca uma leitura nova. */
function hoLer(forcar) {
  hoDesenhar();
  if (HO.aPedir) return;
  if (!forcar && HO.dados && Date.now() - HO.lido < 60000) return;
  HO.aPedir = true;
  var pedido = HO.mes;
  fetch('/api/financas/orcamentos?ambito=pessoal' + (pedido ? '&mes=' + pedido : ''), { credentials: 'same-origin' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) {
      if (!pedido && d.mes) HO.atual = d.mes;
      if (pedido !== HO.mes) return;   /* entretanto mudou de mes */
      HO.dados = d; HO.lido = Date.now();
    })
    .catch(function (e) { console.error('[farol] orcamento no hoje', e); })
    .then(function () { HO.aPedir = false; try { hoDesenhar(); } catch (e) { console.error('[farol] orcamento no hoje', e); } });
}

if (typeof renderHoje === 'function') {
  var _hoRenderHoje = renderHoje;
  renderHoje = function () {
    _hoRenderHoje();
    try { hoLer(true); } catch (e) { console.error('[farol] orcamento no hoje', e); }
  };
}

/* Mudou um orcamento ou um movimento nas Financas: ao voltar ao Hoje, le-se
   de novo. */
if (typeof show === 'function') {
  var _hoShow = show;
  show = function (v) { _hoShow(v); if (v === 'hoje') { try { hoLer(false); } catch (e) {} } };
}

(function hoEsperar(n) {
  n = n || 0;
  if (window.D && D.attention && document.querySelector('#view-hoje .grid.split')) { try { hoLer(true); } catch (e) {} return; }
  if (n < 50) setTimeout(function () { hoEsperar(n + 1); }, 300);
})();
