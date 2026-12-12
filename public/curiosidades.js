'use strict';
/* Farol - Curiosidades (12 dez 2026): Transversal > Curiosidades.
 *
 * Ligacoes e sitios guardados para ver mais tarde (reels, hoteis,
 * restaurantes, lojas). Filtra por categoria e por «por ver / vistos», tem
 * pesquisa, e cada cartao abre o link, marca-se como visto ou apaga-se.
 * Os dados vivem em /api/curiosidades (src/curiosidades.js).
 */

var CU = { itens: null, cats: ['Viagens', 'Restaurantes', 'Compras', 'Aprender', 'Outros'], cat: 'Todas', estado: 'por_ver', q: '', aLer: false, aCriar: false };

var CU_CSS = [
  '#view-curiosidades .cu-topo{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}',
  '#view-curiosidades .cu-chip{font:inherit;font-size:.82rem;font-weight:600;min-height:36px;padding:0 13px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer;white-space:nowrap}',
  '#view-curiosidades .cu-chip.on{background:var(--ink);border-color:var(--ink);color:var(--surface)}',
  '#view-curiosidades .cu-chip small{font-weight:500;opacity:.7;margin-left:4px}',
  '#view-curiosidades .cu-esp{flex:1 1 auto}',
  '#view-curiosidades .cu-seg{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}',
  '#view-curiosidades .cu-seg button{font:inherit;font-size:.82rem;font-weight:600;min-height:36px;padding:0 12px;border:0;background:var(--surface);color:var(--ink);cursor:pointer}',
  '#view-curiosidades .cu-seg button.on{background:var(--ink);color:var(--surface)}',
  '#view-curiosidades .cu-q{font:inherit;font-size:.875rem;min-height:38px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);width:240px;max-width:100%;box-sizing:border-box}',
  '#view-curiosidades .cu-grelha{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}',
  '#view-curiosidades .cu-card{border:1px solid var(--line);border-radius:12px;background:var(--surface);padding:14px;display:flex;flex-direction:column;gap:8px;min-width:0}',
  '#view-curiosidades .cu-card.visto{opacity:.6}',
  '#view-curiosidades .cu-cab{display:flex;align-items:center;gap:8px;font-size:.75rem;color:var(--muted)}',
  '#view-curiosidades .cu-cat{font-weight:600;border-radius:999px;padding:2px 8px;background:var(--surface-2);color:var(--ink-2,var(--ink))}',
  '#view-curiosidades .cu-dom{margin-left:auto;font-family:var(--mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%}',
  '#view-curiosidades .cu-tit{font-weight:600;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;word-break:break-word}',
  '#view-curiosidades .cu-tit a{color:inherit;text-decoration:none}',
  '#view-curiosidades .cu-tit a:hover{text-decoration:underline}',
  '#view-curiosidades .cu-nota{font-size:.8125rem;color:var(--muted);white-space:pre-line;overflow:hidden;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical}',
  '#view-curiosidades .cu-acoes{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto}',
  '#view-curiosidades .cu-acoes .btn{min-height:34px;font-size:.8rem}',
  '#view-curiosidades .cu-novo{border:1px dashed var(--line);border-radius:12px;padding:14px;margin:0 0 14px;display:grid;grid-template-columns:1fr 1fr 160px auto;gap:8px;align-items:center}',
  '#view-curiosidades .cu-novo input,#view-curiosidades .cu-novo select{font:inherit;font-size:.875rem;min-height:38px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);min-width:0}',
  '#view-curiosidades .cu-vazio{color:var(--muted);padding:24px 0}',
  '@media (max-width:720px){#view-curiosidades .cu-novo{grid-template-columns:1fr}}'
].join('\n');

function cuEstilo(){
  if (document.getElementById('cuCss')) return;
  var st = document.createElement('style'); st.id = 'cuCss'; st.textContent = CU_CSS;
  document.head.appendChild(st);
}
function cuJson(url, metodo, corpo){
  return apiGestao(url, { method: metodo || 'GET', headers: { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo) });
}
function cuBtn(txt, cls, fn){
  var b = el('button', cls || 'btn', txt); b.type = 'button';
  if (fn) b.addEventListener('click', fn);
  return b;
}
function cuDominio(u){
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}
function cuData(d){
  if (!d) return '';
  var p = String(d).slice(0, 10).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : d;
}

function cuCarregar(){
  if (CU.aLer) return;
  CU.aLer = true;
  apiGestao('/api/curiosidades').then(function(d){
    CU.aLer = false;
    CU.itens = d.itens || [];
    if (d.categorias && d.categorias.length) CU.cats = d.categorias;
    cuRender();
  }).catch(function(e){
    CU.aLer = false;
    var s = document.getElementById('view-curiosidades');
    if (s){ clear(s); s.appendChild(el('p', 'muted', e.message || 'Não foi possível ler as curiosidades.')); }
  });
}

function cuFiltrados(){
  var q = CU.q.trim().toLowerCase();
  return (CU.itens || []).filter(function(i){
    if (CU.cat !== 'Todas' && i.categoria !== CU.cat) return false;
    if (CU.estado === 'por_ver' && i.visto) return false;
    if (CU.estado === 'vistos' && !i.visto) return false;
    if (q && ((i.titulo || '') + ' ' + (i.nota || '') + ' ' + (i.url || '')).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
}

function cuRender(){
  var sec = document.getElementById('view-curiosidades');
  if (!sec) return;
  clear(sec);
  if (!CU.itens){ sec.appendChild(el('p', 'muted', 'A ler as curiosidades…')); cuCarregar(); return; }

  /* topo: categorias + estado + pesquisa */
  var topo = el('div', 'cu-topo');
  var porVer = CU.itens.filter(function(i){ return !i.visto; });
  ['Todas'].concat(CU.cats).forEach(function(c){
    var n = c === 'Todas' ? porVer.length : porVer.filter(function(i){ return i.categoria === c; }).length;
    var b = cuBtn('', 'cu-chip' + (CU.cat === c ? ' on' : ''), function(){ CU.cat = c; cuRender(); });
    b.textContent = c; if (n) b.appendChild(el('small', null, String(n)));
    topo.appendChild(b);
  });
  topo.appendChild(el('span', 'cu-esp'));
  var seg = el('div', 'cu-seg');
  [['por_ver', 'Por ver'], ['vistos', 'Vistos'], ['todos', 'Todos']].forEach(function(e){
    seg.appendChild(cuBtn(e[1], CU.estado === e[0] ? 'on' : '', function(){ CU.estado = e[0]; cuRender(); }));
  });
  topo.appendChild(seg);
  var q = el('input', 'cu-q'); q.type = 'search'; q.placeholder = 'Pesquisar…'; q.value = CU.q;
  q.addEventListener('input', function(){ CU.q = q.value; cuGrelha(sec); });
  topo.appendChild(q);
  sec.appendChild(topo);

  /* guardar um novo */
  var novo = el('form', 'cu-novo');
  var iUrl = el('input'); iUrl.type = 'url'; iUrl.placeholder = 'Link (https://…)';
  var iTit = el('input'); iTit.placeholder = 'Título ou sítio';
  var iCat = el('select');
  CU.cats.forEach(function(c){ var o = el('option', null, c); o.value = c; iCat.appendChild(o); });
  if (CU.cat !== 'Todas') iCat.value = CU.cat;
  var bOk = cuBtn('Guardar', 'btn primary'); bOk.type = 'submit';
  [iUrl, iTit, iCat, bOk].forEach(function(n){ novo.appendChild(n); });
  novo.addEventListener('submit', function(ev){
    ev.preventDefault();
    if (CU.aCriar || (!iUrl.value.trim() && !iTit.value.trim())) return;
    CU.aCriar = true;
    cuJson('/api/curiosidades', 'POST', { url: iUrl.value, titulo: iTit.value, categoria: iCat.value })
      .then(function(d){ CU.aCriar = false; CU.itens.unshift(d.item); cuRender(); })
      .catch(function(e){ CU.aCriar = false; alert(e.message || 'Não foi possível guardar.'); });
  });
  sec.appendChild(novo);

  sec.appendChild(el('div', 'cu-grelha'));
  cuGrelha(sec);
}

function cuGrelha(sec){
  var g = sec.querySelector('.cu-grelha');
  if (!g) return;
  clear(g);
  var lista = cuFiltrados();
  if (!lista.length){
    g.appendChild(el('p', 'cu-vazio', CU.itens.length ? 'Nada com estes filtros.' : 'Ainda não há curiosidades guardadas.'));
    return;
  }
  lista.forEach(function(i){ g.appendChild(cuCartao(i)); });
}

function cuCartao(i){
  var c = el('article', 'cu-card' + (i.visto ? ' visto' : ''));
  var cab = el('div', 'cu-cab');
  cab.appendChild(el('span', 'cu-cat', i.categoria));
  if (i.guardado_em) cab.appendChild(el('span', null, cuData(i.guardado_em)));
  if (i.url) cab.appendChild(el('span', 'cu-dom', cuDominio(i.url)));
  c.appendChild(cab);
  var t = el('div', 'cu-tit');
  if (i.url){
    var a = el('a', null, i.titulo); a.href = i.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    t.appendChild(a);
  } else t.textContent = i.titulo;
  c.appendChild(t);
  if (i.nota) c.appendChild(el('div', 'cu-nota', i.nota));
  var ac = el('div', 'cu-acoes');
  if (i.url) ac.appendChild(cuBtn('Abrir', 'btn', function(){ window.open(i.url, '_blank', 'noopener'); }));
  ac.appendChild(cuBtn(i.visto ? 'Voltar a por ver' : 'Visto', 'btn', function(){
    cuJson('/api/curiosidades/' + i.id, 'PATCH', { visto: !i.visto }).then(function(d){
      Object.assign(i, d.item); cuRender();
    }).catch(function(e){ alert(e.message); });
  }));
  var sel = el('select', 'btn'); sel.title = 'Categoria';
  CU.cats.forEach(function(cat){ var o = el('option', null, cat); o.value = cat; sel.appendChild(o); });
  sel.value = i.categoria;
  sel.addEventListener('change', function(){
    cuJson('/api/curiosidades/' + i.id, 'PATCH', { categoria: sel.value }).then(function(d){
      Object.assign(i, d.item); cuRender();
    }).catch(function(e){ alert(e.message); });
  });
  ac.appendChild(sel);
  ac.appendChild(cuBtn('Apagar', 'btn', function(){
    if (!confirm('Apagar «' + i.titulo.slice(0, 60) + '»?')) return;
    cuJson('/api/curiosidades/' + i.id, 'DELETE').then(function(){
      CU.itens = CU.itens.filter(function(x){ return x.id !== i.id; }); cuRender();
    }).catch(function(e){ alert(e.message); });
  }));
  c.appendChild(ac);
  return c;
}

/* ------------------------------ ligar ------------------------------ */
function cuMontar(){
  if (document.getElementById('view-curiosidades')) return;
  cuEstilo();
  if (window.TITLES) TITLES.curiosidades = ['Curiosidades', 'Links e sítios guardados para ver mais tarde'];
  var nav = document.getElementById('nav');
  if (nav && !nav.querySelector('[data-view="curiosidades"]')){
    var b = el('button');
    b.dataset.view = 'curiosidades';
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h12a1 1 0 0 1 1 1v16l-7-4-7 4v-16a1 1 0 0 1 1-1z"/></svg>';
    b.appendChild(document.createTextNode(' Curiosidades'));
    nav.appendChild(b);
  }
  var sec = el('section', 'view');
  sec.id = 'view-curiosidades';
  var docs = document.getElementById('view-documentos');
  if (docs) docs.parentNode.insertBefore(sec, docs); else document.querySelector('main').appendChild(sec);
}

function cuLigar(){
  cuMontar();
  if (typeof window.show === 'function' && !window.show.cuEmbrulhado){
    var antes = window.show;
    var novo = function(v){
      var r = antes.apply(this, arguments);
      if (v === 'curiosidades'){ try { CU.itens = CU.itens || null; cuRender(); cuCarregar(); } catch (e) { console.error('[farol] curiosidades', e); } }
      return r;
    };
    for (var k in antes) if (Object.prototype.hasOwnProperty.call(antes, k)) novo[k] = antes[k];
    novo.cuEmbrulhado = true;
    window.show = novo;
  }
  try { if (/[?&]ver=curiosidades\b/.test(location.search)) show('curiosidades'); } catch (e) {}
}

(function cuEsperar(n){
  if (document.getElementById('nav') && typeof el === 'function' && typeof show === 'function' && typeof apiGestao === 'function'){
    try { cuLigar(); } catch (e) { console.error('[farol] curiosidades', e); }
    return;
  }
  if (n < 60) setTimeout(function(){ cuEsperar(n + 1); }, 250);
})(0);
