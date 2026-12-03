'use strict';
/* Farol - o topo do Hoje (2 dez 2026).
 *
 * Duas coisas pedidas pelo Marco:
 *
 * 1. O stock de emergencia, a caixa de entrada e o estado das areas ocupavam
 *    tres faixas a largura toda antes de se ver uma tarefa. Passam a uma so
 *    linha (#htFaixa): os dois avisos pequenos a esquerda, os cinco numeros a
 *    seguir. Os avisos continuam a ser criados pelo emergencia.js e pelo
 *    menu.js no sitio de sempre; aqui so se mudam para dentro da faixa. Os dois
 *    procuram-nos com view.querySelector, que tambem os encontra la dentro.
 *
 * 2. No titulo do Hoje a data e a semana passam para baixo de «Hoje», e a
 *    frente ficam as caras da familia: um clique abre a ficha da pessoa.
 *    No computador cada cara leva o nome ao lado; no telemovel (ate 760 px)
 *    ficam so as bolinhas com as iniciais (3 dez 2026).
 *
 * Nao toca no app.js nem nos outros modulos.
 */

var HT_CSS =
  /* --- a faixa numa linha --- */
  '#view-hoje #htFaixa{display:flex;align-items:stretch;gap:8px;margin-bottom:12px;flex-wrap:wrap}' +
  '#view-hoje #htFaixa > .se-banner,#view-hoje #htFaixa > .mn-banner{flex:0 1 230px;min-width:190px;margin:0 !important;padding:8px 12px !important;' +
    'display:flex;align-items:center;gap:10px;border-radius:12px;box-shadow:none}' +
  '#view-hoje #htFaixa > .se-banner > div,#view-hoje #htFaixa > .mn-banner > div{min-width:0;flex:1}' +
  '#view-hoje #htFaixa > .se-banner b,#view-hoje #htFaixa > .mn-banner b{display:block;font-size:.8125rem;line-height:1.25}' +
  '#view-hoje #htFaixa > .se-banner span,#view-hoje #htFaixa > .mn-banner .mn-bs{display:block;font-size:.6875rem;line-height:1.3;opacity:.85;' +
    'white-space:normal;margin-top:1px}' +
  '#view-hoje #htFaixa > .se-banner .btn,#view-hoje #htFaixa > .mn-banner .btn{flex:none;padding:4px 10px;font-size:.75rem;min-height:0}' +
  '#view-hoje #htFaixa > .se-banner .btn{font-size:0;padding:4px 10px}' +
  '#view-hoje #htFaixa > .se-banner .btn::after{content:"Compras";font-size:.75rem}' +
  '#view-hoje #htFaixa > .card{flex:1 1 560px;min-width:0;margin:0 !important;padding:6px 8px}' +
  '#view-hoje #htFaixa > .card > header{display:none}' +
  '#view-hoje #htFaixa .tiles{gap:6px;grid-template-columns:repeat(5,minmax(0,1fr))}' +
  '#view-hoje #htFaixa .tile{display:grid;grid-template-columns:auto 1fr;column-gap:8px;align-items:center;padding:6px 10px;box-shadow:none;min-width:0}' +
  '#view-hoje #htFaixa .tile .v{grid-row:1 / span 2;grid-column:1;font-size:1.35rem;margin:0;line-height:1}' +
  '#view-hoje #htFaixa .tile .k{grid-column:2;font-size:.75rem;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#view-hoje #htFaixa .tile .n{grid-column:2;font-size:.625rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '@media (max-width:760px){#view-hoje #htFaixa .tiles{grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}' +
    '#view-hoje #htFaixa > .se-banner,#view-hoje #htFaixa > .mn-banner{flex:1 1 100%}}' +
  /* --- o titulo: data por baixo, caras a frente --- */
  'body.ht-hoje .topbar > div:first-child{flex-direction:column;align-items:flex-start;gap:0}' +
  'body.ht-hoje .topbar .sub{margin-top:2px}' +
  '#htGente{display:none;align-items:center;gap:6px;margin-left:22px;flex-wrap:wrap}' +
  'body.ht-hoje #htGente{display:flex}' +
  /* Computador: cara + nome numa pastilha. Telemovel: so a cara com as iniciais. */
  '#htGente button{display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 12px 0 3px;border-radius:999px;cursor:pointer;' +
    'border:1px solid var(--line,#ddd);background:var(--surface,#fff);color:var(--ink,#1d2433);font:inherit;font-size:.8125rem;font-weight:500;' +
    'white-space:nowrap;transition:transform .12s,box-shadow .12s}' +
  '#htGente button:hover,#htGente button:focus-visible{transform:translateY(-1px);outline:none;box-shadow:0 0 0 2px var(--accent,#F3C27A)}' +
  '#htGente .ht-cara{width:28px;height:28px;border-radius:50%;flex:none;overflow:hidden;display:flex;align-items:center;justify-content:center;' +
    'color:#fff;font-family:var(--mono);font-size:.6875rem;font-weight:600}' +
  '#htGente img{width:100%;height:100%;object-fit:cover;display:block}' +
  '@media (max-width:760px){#htGente{margin-left:0;margin-top:6px}' +
    '#htGente button{width:30px;height:30px;padding:0;gap:0;justify-content:center;border:2px solid var(--surface,#fff);' +
      'box-shadow:0 0 0 1px var(--line,#ddd);border-radius:50%}' +
    '#htGente .ht-cara{width:100%;height:100%}' +
    '#htGente .ht-nome{display:none}}';

function htEstilo(){
  if (document.getElementById('htCss')) return;
  var s = document.createElement('style'); s.id = 'htCss'; s.textContent = HT_CSS;
  document.head.appendChild(s);
}

/* ---------------- a faixa ---------------- */
function htFaixa(){
  var view = document.getElementById('view-hoje');
  if (!view) return;
  var f = document.getElementById('htFaixa');
  if (!f){
    f = document.createElement('div');
    f.id = 'htFaixa';
    view.insertBefore(f, view.firstChild);
  }
  /* A ordem: stock, caixa, numeros. */
  var tiles = document.getElementById('tiles');
  var card = tiles ? tiles.closest('.card') : null;
  var se = view.querySelector(':scope > .se-banner');
  var mn = view.querySelector(':scope > .mn-banner');
  if (se) f.insertBefore(se, f.firstChild);
  if (mn) f.insertBefore(mn, f.querySelector('.card'));
  if (card && card.parentNode !== f) f.appendChild(card);
  if (f !== view.firstChild) view.insertBefore(f, view.firstChild);
}

/* ---------------- as caras ---------------- */
function htPessoas(){
  var ps = (window.D && D.people) || (window.G && G.people) || [];
  return ps.filter(function(p){ return p.active !== false; });
}

function htCaras(){
  var top = document.querySelector('.topbar');
  if (!top) return;
  var box = document.getElementById('htGente');
  if (!box){
    box = document.createElement('div');
    box.id = 'htGente';
    box.setAttribute('aria-label', 'Família');
    var dir = top.querySelector('.right');
    top.insertBefore(box, dir || null);
  }
  var ps = htPessoas();
  var chave = ps.map(function(p){ return p.id + ':' + (p.name || '') + ':' + (p.tem_avatar ? (p.avatar_em || 1) : 0) + ':' + (p.color || ''); }).join('|');
  if (box.dataset.k === chave) return;
  box.dataset.k = chave;
  while (box.firstChild) box.removeChild(box.firstChild);
  ps.forEach(function(p){
    var b = document.createElement('button');
    b.type = 'button';
    b.title = p.name + (p.role ? ' · ' + p.role : '');
    b.setAttribute('aria-label', 'Abrir a ficha de ' + p.name);
    var cara = document.createElement('span');
    cara.className = 'ht-cara';
    cara.style.background = p.color || 'var(--c1)';
    if (p.tem_avatar){
      var img = document.createElement('img');
      img.alt = '';
      img.src = '/api/pessoas/' + p.id + '/avatar?v=' + encodeURIComponent(p.avatar_em || '1');
      cara.appendChild(img);
    } else {
      cara.textContent = p.initials || String(p.name || '?').slice(0, 1).toUpperCase();
    }
    var nome = document.createElement('span');
    nome.className = 'ht-nome';
    nome.textContent = p.name || '';
    b.appendChild(cara);
    b.appendChild(nome);
    b.addEventListener('click', function(){
      if (typeof fiAbrir === 'function') fiAbrir(p.id);
    });
    box.appendChild(b);
  });
}

/* O titulo so muda no Hoje. */
function htMarcar(){
  var v = document.getElementById('view-hoje');
  document.body.classList.toggle('ht-hoje', !!(v && v.classList.contains('is-active')));
}

function htTudo(){
  try { htEstilo(); htFaixa(); htCaras(); htMarcar(); }
  catch (e) { console.error('[farol] hoje-topo', e); }
}

(function(){
  var pend = false;
  function agendar(){ if (pend) return; pend = true; requestAnimationFrame(function(){ pend = false; htTudo(); }); }
  function ligar(){
    var view = document.getElementById('view-hoje');
    if (view) new MutationObserver(agendar).observe(view, { childList: true, attributes: true, attributeFilter: ['class'] });
    /* Mudar de ecra mexe na classe das seccoes; o D.people chega depois do load. */
    var main = document.querySelector('main');
    if (main) new MutationObserver(agendar).observe(main, { subtree: true, attributes: true, attributeFilter: ['class'] });
    var sub = document.getElementById('pageSub');
    if (sub) new MutationObserver(agendar).observe(sub, { childList: true, characterData: true, subtree: true });
    htTudo();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar);
  else ligar();
})();
