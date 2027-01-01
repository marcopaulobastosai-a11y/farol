'use strict';
/**
 * Farol - a ficha de uma pessoa.
 *
 * O ecra da Familia mostrava oito cartoes que nao abriam para lado nenhum.
 * A app sabe muito sobre cada pessoa - o que tem para fazer, que papeis sao
 * seus, o que gastou, em que projectos anda - mas estava tudo espalhado por
 * seis ecras diferentes e por nenhum ao mesmo tempo. Isto junta.
 *
 * Como os outros modulos, nao toca no app.js: cria a seccao, o estilo e o
 * caminho para la chegar, e reaproveita o que ja existe ($ el clear pill row
 * toast show apiGestao G D).
 */

/* As contas de Acessos ficam a parte do resto: a janela de edicao pode ser
   aberta a partir da ficha ou da pagina de Pessoas, e o menu da conta tem
   de ter as mesmas opcoes nos dois sitios. */
var FI = { id: null, dados: null, contas: null, montado: false, cofre: null, cofreDe: null, favEl: null, cofreEl: null, verFav: false, verIban: false, acessos: null, acessosDe: null, acessosEl: null, acProcura: '', bw: null };

var FI_CSS = [
  '.fi-ecra .fi-topo{display:flex;gap:1rem;align-items:flex-start}',
  '.fi-ecra .fi-av{flex:0 0 auto;width:64px;height:64px;border-radius:50%;display:flex;align-items:center;',
  'justify-content:center;color:#fff;font-family:var(--mono);font-size:1.25rem;overflow:hidden}',
  '.fi-ecra .fi-av img{width:100%;height:100%;object-fit:cover;display:block}',
  '.fi-ecra .fi-nome{font-family:var(--serif,Newsreader),serif;font-size:1.5rem;margin:0}',
  '.fi-ecra .fi-sub{color:var(--muted);font-size:.875rem;margin:.15rem 0 .5rem}',
  '.fi-ecra .fi-nota{font-size:.875rem;color:var(--ink-2);margin:.6rem 0 0}',
  '.fi-ecra .fi-num{display:flex;gap:1.5rem;margin-top:.9rem;flex-wrap:wrap}',
  '.fi-ecra .fi-num div{min-width:4rem}',
  '.fi-ecra .fi-num b{display:block;font-family:var(--mono);font-size:1.25rem;color:var(--ink)}',
  '.fi-ecra .fi-num span{font-size:.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}',
  '.fi-ecra .fi-vazio{color:var(--muted);font-size:.8125rem;margin:0;padding:10px 2px}',
  '.fi-ecra .fi-sl{display:block;font-size:.75rem;color:var(--muted);margin-top:2px}',
  '.fi-ecra .fi-volta{margin-bottom:.9rem}',
  '.fi-ecra .fi-topo > .grow{flex:1 1 auto;min-width:0}',
  '.fi-ecra .fi-editar{flex:0 0 auto;align-self:flex-start}',
  '#peDlg{max-height:calc(100dvh - 2rem);overflow-y:auto}',
  '.pe-dlgc .fi-par{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:0 .75rem}',
  '.fi-ecra .fi-quando{flex:0 0 3.4rem;font-family:var(--mono);font-size:.75rem;color:var(--muted);line-height:1.35}',
  '.fi-ecra .fi-quando b{display:block;font-size:.9375rem;color:var(--ink);font-weight:500}',
  '.pe-dlgc textarea{font:inherit;font-size:.875rem;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);',
  'border-radius:8px;padding:9px 11px;width:100%;min-width:0;min-height:4.5rem;resize:vertical;box-sizing:border-box}',
  '.pe-dlgc textarea:focus{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}',
  '.pe-dlgc .fi-checks{display:flex;gap:1.25rem;flex-wrap:wrap;margin:.35rem 0 .1rem}',
  '.pe-dlgc .fi-sec{font-family:var(--mono);font-size:.6875rem;letter-spacing:.08em;text-transform:uppercase;',
  'color:var(--accent);margin:1.2rem 0 .6rem;padding-top:.9rem;border-top:1px solid var(--line-soft)}',
  '.pe-dlgc .fi-dica{font-size:.75rem;color:var(--muted);margin:-.4rem 0 .8rem}',
  '.pe-dlgc input[type=date],.pe-dlgc input[type=email],.pe-dlgc input[type=tel]{font:inherit;font-size:.875rem;',
  'color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:9px 11px;',
  'width:100%;min-width:0;box-sizing:border-box}',
  '.pe-dlgc input[type=date]:focus,.pe-dlgc input[type=email]:focus,.pe-dlgc input[type=tel]:focus',
  '{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}',
  '.fi-ecra .fi-dados{display:grid;grid-template-columns:minmax(7.5rem,auto) 1fr;gap:.45rem 1rem;margin:0;font-size:.875rem}',
  '.fi-ecra .fi-dados dt{color:var(--muted);font-size:.8125rem}',
  '.fi-ecra .fi-dados dd{margin:0;color:var(--ink);min-width:0;overflow-wrap:anywhere}',
  '.fi-ecra .fi-dados .fi-grupo{grid-column:1/-1;font-family:var(--mono);font-size:.6875rem;letter-spacing:.08em;',
  'text-transform:uppercase;color:var(--muted);margin-top:.6rem;padding-top:.6rem;border-top:1px solid var(--line-soft)}',
  '.fi-ecra .fi-dados .fi-grupo:first-child{margin-top:0;padding-top:0;border-top:0}',
  '.fi-ecra .fi-num-id{font-family:var(--mono);letter-spacing:.02em}',
  '.fi-ecra .fi-dados a{color:var(--accent);text-underline-offset:2px}',
  '.fi-ecra .fi-ver{border:0;background:none;color:var(--accent);font:inherit;font-size:.75rem;cursor:pointer;padding:0}',
  '.fi-ecra .fi-g{display:flex;flex-direction:column;gap:5px;align-items:flex-start}',
  '.fi-ecra .fi-g small{color:var(--muted);font-size:.75rem}',
  '.fi-ecra .fi-g small.mau{color:var(--bad)}',
  '.fi-ecra .fi-gb{display:flex;gap:6px;flex-wrap:wrap}',
  '.fi-ecra .fi-gb button{border:1px solid var(--line);background:var(--surface);color:var(--ink-2);',
  'border-radius:99px;padding:3px 10px;font:inherit;font-size:.75rem;cursor:pointer}',
  '.fi-ecra .fi-gb button:hover{border-color:var(--accent);color:var(--accent-ink)}',
  '.fi-ecra .fi-gb button[disabled]{opacity:.5;cursor:default}',
  '.fi-ecra .fi-link{color:var(--accent);cursor:pointer;text-decoration:underline;text-underline-offset:2px}',
  '.fi-ecra .fi-acc > header{cursor:pointer;user-select:none;align-items:center}',
  '.fi-ecra .fi-acc > header h3{flex:1 1 auto;margin:0}',
  '.fi-ecra .fi-acc > header .mono{margin-left:0}',
  '.fi-ecra .fi-acc > header:focus-visible{outline:2px solid var(--accent);outline-offset:4px;border-radius:4px}',
  '.fi-ecra .fi-chev{flex:0 0 auto;color:var(--muted);transition:transform .15s ease;display:inline-flex}',
  '.fi-ecra .fi-acc.fechado .fi-chev{transform:rotate(-90deg)}',
  '.fi-ecra .fi-acc.fechado > header{margin-bottom:0}',
  '.fi-ecra .fi-acc.fechado > .fi-corpo{display:none}',
  '.fi-ecra .fi-col-t{font-family:var(--mono);font-size:.6875rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 -.25rem 2px}',
  '.pe-dlg:has(.fi-tabs){max-width:37rem}',
  '.pe-dlgc .fi-tabs{display:flex;flex-wrap:wrap;gap:2px;border-bottom:1px solid var(--line);margin:0 0 1rem}',
  '.pe-dlgc .fi-tab{border:0;background:none;font:inherit;font-size:.8125rem;color:var(--muted);padding:8px 10px 9px;',
  'border-bottom:2px solid transparent;margin-bottom:-1px;cursor:pointer;white-space:nowrap}',
  '.pe-dlgc .fi-tab:hover{color:var(--ink)}',
  '.pe-dlgc .fi-tab.on{color:var(--ink);border-bottom-color:var(--accent);font-weight:500}',
  '.pe-dlgc .fi-painel{min-height:16rem}',
  /* favoritos no topo da ficha */
  '.fi-ecra .fi-fav{margin-top:1rem;padding-top:.85rem;border-top:1px solid var(--line-soft)}',
  '.fi-ecra .fi-fav-h{display:flex;align-items:center;gap:.75rem;margin-bottom:.55rem}',
  '.fi-ecra .fi-fav-h span{font-family:var(--mono);font-size:.6875rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);flex:1 1 auto}',
  '.fi-ecra .fi-fav-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:.5rem}',
  '.fi-ecra .fi-fv{display:flex;align-items:center;gap:.5rem;border:1px solid var(--line);border-radius:10px;padding:.5rem .65rem;min-width:0;background:var(--surface-2)}',
  '.fi-ecra .fi-fv .grow{min-width:0;flex:1 1 auto}',
  '.fi-ecra .fi-fv small{display:block;font-size:.6875rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.fi-ecra .fi-fv b{display:block;font-weight:500;font-size:.875rem;color:var(--ink);overflow-wrap:anywhere}',
  '.fi-ecra .fi-fv b.fi-num-id{font-family:var(--mono)}',
  '.fi-ecra .fi-ico{flex:0 0 auto;border:0;background:none;color:var(--muted);cursor:pointer;padding:2px;line-height:0;border-radius:6px}',
  '.fi-ecra .fi-ico:hover{color:var(--accent)}',
  '.fi-ecra .fi-est{flex:0 0 auto;border:0;background:none;cursor:pointer;padding:0 2px;font-size:.9rem;line-height:1;color:var(--line);vertical-align:-1px;margin-left:.35rem}',
  '.fi-ecra .fi-est:hover{color:var(--accent)}',
  '.fi-ecra .fi-est.on{color:#D9A33B}',
  /* contas e cartoes */
  '.fi-ecra .fi-cx-l{display:flex;align-items:center;gap:.6rem;padding:9px 2px;border-top:1px solid var(--line-soft)}',
  '.fi-ecra .fi-cx-l:first-of-type{border-top:0}',
  '.fi-ecra .fi-cx-l .grow{flex:1 1 auto;min-width:0;cursor:pointer}',
  '.fi-ecra .fi-cx-l .t{display:block;font-size:.875rem;color:var(--ink)}',
  '.fi-ecra .fi-cx-l .s{display:block;font-size:.75rem;color:var(--muted);overflow-wrap:anywhere}',
  '.fi-ecra .fi-cx-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:.7rem}',
  '.fi-ecra .fi-cx-acts .btn.small,.fi-cxd .btn.small{margin-left:0}',
  '.fi-ecra .fi-cx-av{font-size:.75rem;color:var(--muted);margin:.6rem 0 0}',
  '.fi-ecra .fi-ac-proc{width:100%;margin:0 0 .4rem;padding:6px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;font-size:.8125rem;background:var(--surface);color:var(--ink)}',
  '.fi-ecra .fi-ac-2f{font-family:var(--mono);font-size:.625rem;letter-spacing:.04em;padding:1px 6px;border-radius:6px;background:var(--line-soft);color:var(--ink-2);white-space:nowrap}',
  '.fi-ecra .fi-ac-2f.sem{background:#fbe9e7;color:#a3402e}',
  '.fi-ecra button.fi-ac-ir{background:none;cursor:pointer;font:inherit;font-size:.75rem;white-space:nowrap}',
  '.fi-ecra .fi-ac-ir{font-size:.75rem;color:var(--ink-2);text-decoration:none;padding:2px 6px;border:1px solid var(--line);border-radius:6px}',
  '.fi-cxd label{display:flex;flex-direction:column;gap:4px;font-size:.75rem;color:var(--muted)}',
  '.fi-cxd label.fi-ck{flex-direction:row;align-items:center;gap:8px;font-size:.8125rem;color:var(--ink)}',
  '.fi-cxd input:not([type=checkbox]),.fi-cxd select{font:inherit;font-size:.875rem;color:var(--ink);background:var(--surface-2);',
  'border:1px solid var(--line);border-radius:8px;padding:9px 11px;width:100%;min-width:0;box-sizing:border-box}',
  '.fi-cxd input:focus,.fi-cxd select:focus{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}',
  '.fi-cxd .fi-par2{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
  /* compromissos: so o titulo; o resto abre com um clique */
  '.fi-ecra .fi-comp{cursor:pointer}',
  '.fi-ecra .fi-comp .s{display:none}',
  '.fi-ecra .fi-comp.aberto .s{display:block;white-space:pre-line}',
  '.fi-ecra .fi-comp .t:after{content:"";display:inline-block;width:5px;height:5px;margin-left:7px;vertical-align:2px;',
  'border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(-45deg);transition:transform .15s}',
  '.fi-ecra .fi-comp.aberto .t:after{transform:rotate(45deg);vertical-align:4px}',
  '.fi-ecra .fi-comp.sem .t:after{display:none}',
  '.fi-ecra .fi-comp.sem{cursor:default}',
  '.fi-ecra .fi-doc-sem{border:0;background:none;padding:0;font:inherit;color:var(--ink);text-align:left;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}',
  '.fi-ecra .fi-doc-sem:hover{color:var(--accent)}',
  '.fi-ecra .fi-doc-falta{display:inline-block;margin-left:6px;font-size:.625rem;font-family:var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--warn,#7a4a06);background:var(--warn-soft,#fbebd0);border-radius:4px;padding:1px 5px;vertical-align:1px}',
  '.fi-ecra .fi-doc-det td{background:var(--surface-2);padding:10px 12px}',
  '.fi-ecra .fi-doc-nota{white-space:pre-line;font-size:.8125rem;color:var(--ink);font-family:var(--mono)}',
  '.fi-ecra .fi-comp-lista{position:relative}',
  '.fi-ecra .fi-comp-lista.rola{max-height:34rem;overflow-y:auto;overscroll-behavior:contain;padding-right:6px;margin-right:-6px}',
  '.fi-ecra .fi-comp-mais{margin:.5rem 2px 0}'
].join('');

function fiEstilo() {
  if (document.getElementById('fiCSS')) return;
  var st = document.createElement('style');
  st.id = 'fiCSS';
  st.textContent = FI_CSS;
  document.head.appendChild(st);
}

/* ---------------- pecas ---------------- */
function fiAvatar(p) {
  var a = el('div', 'fi-av');
  a.style.background = p.color || 'var(--c1)';
  if (p.tem_avatar) {
    var img = document.createElement('img');
    img.src = '/api/pessoas/' + p.id + '/avatar?v=' + encodeURIComponent(p.avatar_em || '1');
    img.alt = p.name || '';
    a.appendChild(img);
  } else {
    a.appendChild(document.createTextNode(p.initials || String(p.name || '?').slice(0, 1)));
  }
  return a;
}

/* Cada bloco da ficha e um acordeao: abre sempre aberto e fecha com um
   clique no titulo. Devolve o corpo, que e onde o conteudo entra. */
function fiCartao(pai, titulo, direita) {
  var c = el('div', 'card fi-acc');
  var h = document.createElement('header');
  h.tabIndex = 0;
  h.setAttribute('role', 'button');
  h.setAttribute('aria-expanded', 'true');
  h.appendChild(el('h3', null, titulo));
  if (direita) h.appendChild(el('span', 'mono', direita));
  var chev = el('span', 'fi-chev');
  chev.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
    ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  h.appendChild(chev);
  var corpo = el('div', 'fi-corpo');
  var alternar = function () {
    var fechado = c.classList.toggle('fechado');
    h.setAttribute('aria-expanded', fechado ? 'false' : 'true');
  };
  h.addEventListener('click', function (e) {
    if (e.target.closest('button, a, .fi-link')) return;
    alternar();
  });
  h.addEventListener('keydown', function (e) {
    if (e.target !== h) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); }
  });
  c.appendChild(h);
  c.appendChild(corpo);
  corpo.cabecalho = h;
  pai.appendChild(c);
  return corpo;
}

function fiVazio(c, texto) {
  c.appendChild(el('p', 'fi-vazio', texto || 'Ainda não há nada aqui.'));
}

/* Um prazo so vale como aviso quando esta perto. As contas sao as mesmas do
   resto da app, mas aqui nao se depende delas: se nao existirem, nao ha pill. */
function fiPrazo(data, limite) {
  if (!data) return null;
  var dias = (typeof diasAte === 'function') ? diasAte(data) : null;
  var rotulo = fiData(data);
  if (dias === null || dias === undefined) return pill(rotulo);
  if (dias < 0) return pill(rotulo, 'bad');
  if (dias <= (limite || 7)) return pill(rotulo, 'warn');
  return pill(rotulo, 'good');
}

function fiData(iso) {
  if (!iso) return '';
  var p = String(iso).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
}

function fiArea(x) {
  if (!x || !x.area) return '';
  return x.area_pai ? x.area_pai + ' ' + String.fromCharCode(8250) + ' ' + x.area : x.area;
}

function fiEuros(v) {
  return (Math.round(Number(v || 0) * 100) / 100).toFixed(2).replace('.', ',') + ' ' + String.fromCharCode(8364);
}

var FI_TIPOS = { adulto: 'adulto', crianca: 'criança', familiar: 'familiar', animal: 'animal' };
var FI_DOCS = { cc: 'Cartão de Cidadão', tr: 'Título de residência' };
var FI_HUMANO = { adulto: true, crianca: true, familiar: true };

/* O que cada tipo de pessoa tem de proprio. A ordem e a da janela. */
var FI_DETALHES = {
  adulto:   [['empregador', 'Entidade patronal', 'Onde trabalha']],
  crianca:  [['escola', 'Escola', ''], ['ano_turma', 'Ano e turma', 'Ex.: 5.º B'],
             ['escola_contacto', 'Contacto da escola', 'Telefone ou email da secretaria']],
  familiar: [],
  animal:   [['raca', 'Raça', ''], ['microchip', 'N.º do microchip', ''],
             ['veterinario', 'Veterinário', 'Nome e contacto'], ['seguro', 'Seguro', 'Seguradora e apólice']]
};
/* A mesma relacao chama-se de maneira diferente conforme quem e. */
var FI_RESPONSAVEL = { crianca: 'Encarregado de educação', familiar: 'Quem acompanha' };

function fiIdade(iso) {
  if (!iso) return null;
  var p = String(iso).split('-').map(Number);
  var h = new Date();
  var anos = h.getFullYear() - p[0];
  if (h.getMonth() + 1 < p[1] || (h.getMonth() + 1 === p[1] && h.getDate() < p[2])) anos--;
  return anos >= 0 ? anos : null;
}

/* Os numeros que se pedem ao balcao nao ficam expostos no ecra de quem passa:
   veem-se os ultimos tres e mostram-se todos a pedido. */
function fiMascara(v) {
  var t = String(v || '');
  if (t.length <= 3) return t;
  return new Array(t.length - 2).join(String.fromCharCode(8226)) + t.slice(-3);
}

function fiTabela(c, cabecalhos) {
  var wrap = el('div', 'scroll');
  var t = document.createElement('table');
  var thead = document.createElement('thead');
  var tr = document.createElement('tr');
  cabecalhos.forEach(function (h) { tr.appendChild(el('th', null, h)); });
  thead.appendChild(tr);
  t.appendChild(thead);
  var tb = document.createElement('tbody');
  t.appendChild(tb);
  wrap.appendChild(t);
  c.appendChild(wrap);
  return tb;
}

/* ---------------- o ecra ---------------- */
function fiMontar() {
  if (FI.montado) return;
  fiEstilo();
  if (window.TITLES) TITLES.pessoa = ['Pessoa', 'Tudo o que a casa sabe sobre esta pessoa'];

  var sec = el('section', 'view fi-ecra');
  sec.id = 'view-pessoa';
  var corpo = el('div');
  corpo.id = 'fiCorpo';
  sec.appendChild(corpo);

  var irmao = document.querySelector('.view');
  (irmao ? irmao.parentNode : document.body).appendChild(sec);
  FI.montado = true;
}

function fiAbrir(id) {
  FI.cofreDe = null;   /* o cofre le-se outra vez a cada entrada na ficha */
  fiMontar();
  FI.id = Number(id);
  show('pessoa');
  var corpo = $('fiCorpo');
  clear(corpo);
  corpo.appendChild(el('p', 'fi-vazio', 'A ler a ficha…'));

  apiGestao('/api/pessoas/' + FI.id + '/ficha')
    .then(function (d) { FI.dados = d; FI.contas = d.contas || []; fiDesenhar(); })
    .catch(function (e) {
      clear(corpo);
      corpo.appendChild(el('p', 'fi-vazio', e.message || 'Não foi possível ler a ficha.'));
    });
}

function fiDesenhar() {
  var d = FI.dados;
  if (!d) return;
  var p = d.pessoa;
  var corpo = $('fiCorpo');
  clear(corpo);

  if (window.TITLES) TITLES.pessoa = [p.name, p.full_name && p.full_name !== p.name ? p.full_name : 'Ficha da pessoa'];
  var titulo = $('pageTitle');
  if (titulo) titulo.textContent = p.name;
  var sub = $('pageSub');
  if (sub) sub.textContent = [p.role, p.full_name && p.full_name !== p.name ? p.full_name : null]
    .filter(Boolean).join(' · ');

  var volta = el('button', 'btn fi-volta', String.fromCharCode(8592) + ' Família');
  volta.type = 'button';
  volta.onclick = function () { show('familia'); };
  corpo.appendChild(volta);

  /* --- quem e --- */
  var cab = el('div', 'card');
  var topo = el('div', 'fi-topo');
  topo.appendChild(fiAvatar(p));
  var txt = el('div', 'grow');
  txt.appendChild(el('h2', 'fi-nome', p.name));
  txt.appendChild(el('div', 'fi-sub',
    [p.full_name && p.full_name !== p.name ? p.full_name : null, p.role, FI_TIPOS[p.kind] || p.kind,
     fiIdade(p.birth_on) !== null ? fiIdade(p.birth_on) + (fiIdade(p.birth_on) === 1 ? ' ano' : ' anos') : null]
      .filter(Boolean).join(' · ')));
  var chips = el('div', 'chips');
  if (!p.active) chips.appendChild(pill('desactivada', 'warn'));
  if (p.in_household) chips.appendChild(pill('do agregado'));
  if (p.can_own_tasks) chips.appendChild(pill('pode ter tarefas'));
  txt.appendChild(chips);
  if (p.note) txt.appendChild(el('p', 'fi-nota', p.note));
  topo.appendChild(txt);
  /* Editar aqui mesmo: quem esta a olhar para a pessoa e quem sabe o que
     esta errado nela. So aparece se a pagina de Pessoas estiver carregada,
     porque e dela que vem o formulario. */
  if (typeof peCampo === 'function' && typeof PE !== 'undefined') {
    var editar = el('button', 'btn fi-editar', 'Editar');
    editar.type = 'button';
    editar.onclick = function () { fiEditar(p); };
    topo.appendChild(editar);
  }
  cab.appendChild(topo);

  var porFazer = d.tarefas.filter(function (t) { return !t.done; }).length;
  var compromissos = d.compromissos || [];
  var nums = el('div', 'fi-num');
  [[porFazer, 'por fazer'], [compromissos.length, 'compromissos'], [d.documentos.length, 'documentos'],
   [d.projetos.length, 'projetos'], [d.caixa.length, 'na caixa']].forEach(function (n) {
    var b = el('div');
    b.appendChild(el('b', null, String(n[0])));
    b.appendChild(el('span', null, n[1]));
    nums.appendChild(b);
  });
  cab.appendChild(nums);
  /* Os favoritos: o que se procura sempre (o NIF, o IBAN, o telemovel) a vista,
     sem abrir os blocos. Enche-se outra vez quando o cofre chegar. */
  if (FI_HUMANO[p.kind]) {
    FI.favEl = el('div', 'fi-fav');
    cab.appendChild(FI.favEl);
  } else {
    FI.favEl = null;
  }
  corpo.appendChild(cab);
  if (FI.cofreDe !== p.id) { FI.cofre = null; FI.cofreDe = p.id; FI.verFav = false; FI.verIban = false; }
  if (FI.acessosDe !== p.id) { FI.acessos = null; FI.acessosDe = p.id; FI.acProcura = ''; }

  var grelha = el('div', 'grid split');
  corpo.appendChild(grelha);
  var esq = el('div', 'stack');
  var dir = el('div', 'stack');
  grelha.appendChild(esq);
  grelha.appendChild(dir);

  /* A esquerda quem a pessoa e; a direita o que ela tem em curso. */
  esq.appendChild(el('div', 'fi-col-t', 'Quem é'));
  dir.appendChild(el('div', 'fi-col-t', 'Em curso'));
  fiDados(esq, p, d.dependentes || [], d.google || null);
  fiFavoritos();
  if (FI_HUMANO[p.kind]) fiCofreLer(p);
  if (FI_HUMANO[p.kind]) fiAcessosLer(p);
  fiCompromissos(dir, compromissos, d.compromissosPassados || 0);
  fiTarefas(dir, d.tarefas);
  fiDocumentos(dir, d.documentos);
  fiProjetos(dir, d.projetos);
  fiDespesas(dir, d.despesas);
  fiMovimentos(dir, p);
  fiCaixa(dir, d.caixa);
}

function fiTarefas(pai, tarefas) {
  var abertas = tarefas.filter(function (t) { return !t.done; });
  var feitas = tarefas.length - abertas.length;
  var c = fiCartao(pai, 'Tarefas', feitas ? feitas + ' feitas' : '');
  if (!abertas.length) { fiVazio(c, 'Nada por fazer.'); return; }

  abertas.forEach(function (t) {
    var sub = [t.dono ? 'faz' : 'por causa de si', fiArea(t), t.projeto].filter(Boolean)
      .join('  ' + String.fromCharCode(183) + '  ');
    c.appendChild(row(t.title, sub, fiPrazo(t.due_on, 7)));
  });
}

function fiDocumentos(pai, docs) {
  var c = fiCartao(pai, 'Documentos', docs.length ? String(docs.length) : '');
  if (!docs.length) { fiVazio(c); return; }
  var tb = fiTabela(c, ['Documento', 'Entidade', 'Válido até']);
  docs.forEach(function (x) {
    var tr = el('tr');
    var td = el('td');
    if (x.inbox_id) {
      var a = el('a', null, x.name);
      a.href = '/api/inbox/' + x.inbox_id + '/ficheiro';
      a.target = '_blank'; a.rel = 'noopener';
      td.appendChild(a);
    } else {
      /* Sem ficheiro (vieram assim do TickTick): o nome abre o que ha - a
         nota - e as maneiras de lhe dar um ficheiro. Nunca um nome morto. */
      var b = el('button', 'fi-doc-sem', x.name);
      b.type = 'button';
      b.title = 'Este documento ainda não tem ficheiro';
      b.onclick = function () { fiDocSemFicheiro(x, tr); };
      td.appendChild(b);
      td.appendChild(el('span', 'fi-doc-falta', 'sem ficheiro'));
    }
    var linha = [fiArea(x), x.kind].filter(Boolean).join('  ' + String.fromCharCode(183) + '  ');
    if (linha) td.appendChild(el('span', 'fi-sl', linha));
    tr.appendChild(td);
    tr.appendChild(el('td', null, x.entity || ''));
    var tv = el('td');
    var pz = fiPrazo(x.valid_on, 30);
    if (pz) tv.appendChild(pz);
    tr.appendChild(tv);
    tb.appendChild(tr);
  });
}

/* A linha que abre por baixo de um documento sem ficheiro: a nota (que e
   muitas vezes o proprio dado - um NIF, um numero) e o que se pode fazer. */
function fiDocSemFicheiro(x, tr) {
  var prox = tr.nextSibling;
  if (prox && prox.classList && prox.classList.contains('fi-doc-det')) { prox.remove(); return; }
  var det = el('tr', 'fi-doc-det');
  var td = el('td');
  td.colSpan = 3;
  var nota = String(x.note || '').replace(/^\[anexo:[^\]]*\]\s*$/gm, '').trim();
  if (nota) td.appendChild(el('div', 'fi-doc-nota', nota));
  else td.appendChild(el('p', 'fi-vazio', 'Sem ficheiro e sem nota.'));
  var acts = el('div', 'fi-cx-acts');
  var an = el('button', 'btn small primary', 'Anexar ficheiro');
  an.type = 'button';
  an.onclick = function () { fiDocAnexar(x, an); };
  acts.appendChild(an);
  if (nota) {
    var pdf = el('button', 'btn small', 'Guardar a nota como PDF');
    pdf.type = 'button';
    pdf.onclick = function () {
      pdf.disabled = true;
      apiGestao('/api/documentos/' + x.id + '/ficheiro-da-nota', { method: 'POST' })
        .then(function () { toast('PDF guardado em «' + x.name + '».'); fiRecarregar(false); },
              function (e) { pdf.disabled = false; toast(e.message || 'Não foi possível gerar o PDF.'); });
    };
    acts.appendChild(pdf);
  }
  td.appendChild(acts);
  det.appendChild(td);
  tr.parentNode.insertBefore(det, tr.nextSibling);
}

function fiDocAnexar(x, botao) {
  var inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'application/pdf,image/*,.doc,.docx,.xls,.xlsx,.txt';
  inp.addEventListener('change', function () {
    var f = inp.files && inp.files[0];
    if (!f) return;
    var fd = new FormData();
    fd.append('ficheiro', f);
    botao.disabled = true;
    toast('A guardar o ficheiro…');
    fetch('/api/documentos/' + x.id + '/ficheiro', { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Falhou.'); return j; }); })
      .then(function () { toast('Ficheiro guardado em «' + x.name + '».'); fiRecarregar(false); },
            function (e) { botao.disabled = false; toast(e.message || 'Não foi possível guardar o ficheiro.'); });
  });
  inp.click();
}

/* ---------------- os dados da pessoa ---------------- */
function fiDados(pai, p, dependentes, google) {
  var feitos = 0;

  function numero(v, lista) {
    if (!v) return null;
    var s = el('span', 'fi-num-id', fiMascara(v));
    s.dataset.inteiro = v;
    lista.push(s);
    return s;
  }
  function ligacao(href, texto) {
    var a = el('a', null, texto);
    a.href = href;
    return a;
  }
  function pessoaLink(x) {
    var a = el('span', 'fi-link', x.name);
    a.dataset.ficha = x.id;
    return a;
  }
  /* Um bloco so vira widget quando tem pelo menos uma linha preenchida. */
  function bloco(titulo, linhas, mascarados) {
    linhas = linhas.filter(function (l) { return l[1] !== null && l[1] !== undefined && l[1] !== ''; });
    if (!linhas.length) return;
    var c = fiCartao(pai, titulo);
    var dl = el('dl', 'fi-dados');
    linhas.forEach(function (l) {
      dl.appendChild(el('dt', null, l[0]));
      var dd = el('dd');
      if (l[1].nodeType) dd.appendChild(l[1]); else dd.appendChild(document.createTextNode(l[1]));
      if (l[2]) dd.appendChild(fiEstrela(fiEhFav(l[2]), function () { fiFavPessoa(l[2]); }));
      dl.appendChild(dd);
    });
    c.appendChild(dl);
    feitos++;
    /* Os numeros veem-se tapados; mostram-se a pedido, so neste bloco. */
    if (mascarados && mascarados.length) {
      var ver = el('button', 'fi-ver', 'mostrar');
      ver.type = 'button';
      var aberto = false;
      ver.onclick = function () {
        aberto = !aberto;
        mascarados.forEach(function (s) { s.textContent = aberto ? s.dataset.inteiro : fiMascara(s.dataset.inteiro); });
        ver.textContent = aberto ? 'esconder' : 'mostrar';
      };
      c.cabecalho.insertBefore(ver, c.cabecalho.querySelector('.fi-chev'));
    }
  }

  var humano = FI_HUMANO[p.kind];
  var idade = fiIdade(p.birth_on);
  bloco('Nascimento', [
    [p.kind === 'animal' ? 'Nasceu' : 'Data',
     p.birth_on ? fiData(p.birth_on) + (idade !== null ? '  ·  ' + idade + (idade === 1 ? ' ano' : ' anos') : '') : null]
  ]);

  if (humano) {
    bloco('Contactos', [
      ['Telemóvel', p.phone ? ligacao('tel:' + String(p.phone).replace(/\s+/g, ''), p.phone) : null, 'phone'],
      ['Email', p.email ? ligacao('mailto:' + p.email, p.email) : null, 'email'],
      ['Morada', p.address, 'address']
    ]);

    var tapados = [];
    var validade = null;
    if (p.id_doc_validade) {
      validade = el('span');
      var pz = fiPrazo(p.id_doc_validade, 60);
      if (pz) validade.appendChild(pz);
    }
    bloco('Identificação', [
      ['NIF', numero(p.nif, tapados), 'nif'],
      ['Utente SNS', numero(p.sns, tapados), 'sns'],
      [FI_DOCS[p.id_doc_tipo] || 'Documento', numero(p.id_doc_numero, tapados), 'id_doc'],
      ['Válido até', validade]
    ], tapados);

    /* As contas e os cartoes da pessoa: enche-se quando o cofre responder. */
    FI.cofreEl = fiCartao(pai, 'Contas e cartões');
    fiCofrePintar();
    /* As contas online (sites, apps, portais): o mapa, sem palavras-passe. */
    FI.acessosEl = fiCartao(pai, 'Contas e acessos');
    fiAcessosPintar();
  } else {
    FI.cofreEl = null;
    FI.acessosEl = null;
  }

  var det = p.detalhes || {};
  var titulos = { adulto: 'Trabalho', crianca: 'Escola', animal: 'Cuidados', familiar: 'Apoio' };
  var chip = [];
  var linhasDet = (FI_DETALHES[p.kind] || []).map(function (f) {
    return [f[1], f[0] === 'microchip' ? numero(det[f[0]], chip) : det[f[0]]];
  });
  if (FI_RESPONSAVEL[p.kind]) linhasDet.push([FI_RESPONSAVEL[p.kind], p.responsavel ? pessoaLink(p.responsavel) : null]);
  if (linhasDet.length) bloco(titulos[p.kind] || 'Apoio', linhasDet, chip);

  /* Do outro lado da mesma relacao: de quem esta pessoa trata. */
  if (dependentes.length) {
    var lista = function (xs) {
      if (!xs.length) return null;
      var sp = el('span');
      xs.forEach(function (x, i) {
        if (i) sp.appendChild(document.createTextNode(', '));
        sp.appendChild(pessoaLink(x));
      });
      return sp;
    };
    bloco('Responsável por', [
      ['Encarregado de', lista(dependentes.filter(function (x) { return x.kind === 'crianca'; }))],
      ['Acompanha', lista(dependentes.filter(function (x) { return x.kind !== 'crianca'; }))]
    ]);
  }

  if (humano) {
    bloco('Em caso de emergência', [
      ['Ligar a', p.emerg_nome, (p.emerg_nome || p.emerg_tel) ? 'emerg' : null],
      ['Telefone', p.emerg_tel ? ligacao('tel:' + String(p.emerg_tel).replace(/\s+/g, ''), p.emerg_tel) : null]
    ]);
    bloco('Na app', [['Conta de acesso', p.conta_email],
                     ['Calendário Google', fiGoogle(p, google)]]);
  }

  if (!feitos) fiVazio(fiCartao(pai, 'Dados'), 'Ainda sem dados. Carrega em Editar para os pôr.');
}

/* ---------------- o calendario Google ---------------- */
/* Cada pessoa liga a conta dela e o calendario dela entra na Agenda. Desde
   4 out o Farol pede tambem licenca para ESCREVER, mas so mexe no que e seu:
   as copias dos eventos marcados no Farol. Os eventos que nasceram no Google
   corrigem-se no Google. Quem ligou antes so deu licenca para ler: o botao
   «Deixar escrever» volta a pedir, com as duas. */
function fiQuando(ms) {
  var n = Number(ms || 0);
  if (!n) return 'ainda não foi lido';
  var seg = Math.round((Date.now() - n) / 1000);
  if (seg < 90) return 'lido agora mesmo';
  if (seg < 5400) return 'lido há ' + Math.round(seg / 60) + ' min';
  if (seg < 172800) return 'lido há ' + Math.round(seg / 3600) + ' h';
  return 'lido a ' + fiData(new Date(n).toISOString().slice(0, 10));
}

function fiGoogle(p, g) {
  var caixa = el('div', 'fi-g');
  var botoes = el('div', 'fi-gb');

  if (!g) {
    var ligar = el('button', null, 'Ligar o Google');
    ligar.type = 'button';
    ligar.title = 'Traz o calendário desta pessoa para a Agenda do Farol';
    ligar.onclick = function () { location.href = '/api/google/ligar?pessoa=' + p.id; };
    botoes.appendChild(ligar);
    caixa.appendChild(botoes);
    caixa.appendChild(el('small', null, 'Por ligar — a Agenda não tem o calendário desta pessoa.'));
    return caixa;
  }

  caixa.appendChild(document.createTextNode(g.email || 'ligado'));
  var linha = [fiQuando(g.lido_ms), g.proximos ? g.proximos + ' a chegar' : null].filter(Boolean).join('  ·  ');
  caixa.appendChild(el('small', null, linha));
  if (g.erro) caixa.appendChild(el('small', 'mau', g.erro));
  caixa.appendChild(el('small', null, g.escrever
    ? 'Lê e escreve: os eventos do Farol com esta pessoa podem ir para o calendário dela.'
    : 'Só lê. Para o Farol pôr eventos no calendário desta pessoa, carrega em «Deixar escrever».'));
  if (g.extra) caixa.appendChild(el('small', null, g.extra + (g.extra === 1 ? ' calendário a mais' : ' calendários a mais') + ' na Agenda.'));

  var actualizar = el('button', null, 'Actualizar');
  actualizar.type = 'button';
  actualizar.onclick = function () {
    actualizar.disabled = true;
    actualizar.textContent = 'a ler…';
    fiGooglePedir('/api/google/sincronizar', { pessoa: p.id })
      .then(function () { toast('Calendário de ' + p.name + ' lido.'); fiRecarregar(true); })
      .catch(function (e) { toast(e.message || 'Não foi possível ler o calendário.'); fiRecarregar(false); });
  };
  var desligar = el('button', null, 'Desligar');
  desligar.type = 'button';
  desligar.onclick = function () {
    if (!confirm('Desligar o Google de ' + p.name + '? Os eventos que vieram de lá saem da Agenda; no Google fica tudo como está.')) return;
    desligar.disabled = true;
    fiGooglePedir('/api/google/desligar', { pessoa: p.id })
      .then(function () { toast('Google desligado.'); fiRecarregar(true); })
      .catch(function (e) { toast(e.message || 'Não foi possível desligar.'); fiRecarregar(false); });
  };
  var cals = el('button', null, 'Calendários');
  cals.type = 'button';
  cals.title = 'Escolher que calendários desta conta entram na Agenda, e quais só como «ocupado»';
  cals.onclick = function () { fiCalendarios(p); };
  botoes.appendChild(actualizar);
  botoes.appendChild(cals);
  if (!g.escrever) {
    var esc = el('button', null, 'Deixar escrever');
    esc.type = 'button';
    esc.title = 'Volta à Google para dar licença ao Farol de pôr eventos neste calendário';
    esc.onclick = function () { location.href = '/api/google/ligar?pessoa=' + p.id; };
    botoes.appendChild(esc);
  }
  botoes.appendChild(desligar);
  caixa.appendChild(botoes);
  return caixa;
}

/* Os calendarios da conta: o principal entra sempre; os outros entram
   completos, so como «ocupado» (o do trabalho) ou nao entram. */
function fiCalendarios(p) {
  var velho = document.getElementById('fiCalDlg');
  if (velho) velho.remove();
  var dlg = el('dialog', 'folha');
  dlg.id = 'fiCalDlg';
  dlg.style.cssText = 'border:none;border-radius:14px;padding:0;width:min(520px,calc(100% - 2rem));background:transparent';
  var c = el('div');
  c.style.cssText = 'background:var(--surface);border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;gap:10px;max-height:88vh;overflow:auto';
  c.appendChild(el('h3', null, 'Calendários de ' + p.name));
  var dica = el('p', null, 'O principal entra sempre. «Só ocupado» mostra que a hora está tomada sem dizer o que é — serve para o calendário do trabalho.');
  dica.style.cssText = 'margin:0;font-size:.8125rem;color:var(--muted)';
  c.appendChild(dica);
  var lista = el('div'); lista.textContent = 'A pedir a lista à Google…';
  c.appendChild(lista);
  var fim = el('div'); fim.style.cssText = 'display:flex;justify-content:flex-end';
  var fechar = el('button', 'btn small', 'Fechar'); fechar.type = 'button';
  fechar.onclick = function () { dlg.close(); dlg.remove(); fiRecarregar(true); };
  fim.appendChild(fechar); c.appendChild(fim);
  dlg.appendChild(c);
  dlg.addEventListener('cancel', function () { setTimeout(function () { dlg.remove(); fiRecarregar(true); }, 0); });
  document.body.appendChild(dlg);
  dlg.showModal();

  apiGestao('/api/google/calendarios?pessoa=' + p.id).then(function (r) {
    clear(lista);
    (r.calendarios || []).forEach(function (cal) {
      var linha = el('div');
      linha.style.cssText = 'display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid var(--line-soft)';
      var cor = el('i'); cor.style.cssText = 'width:10px;height:10px;border-radius:3px;flex:none;background:' + (cal.cor || 'var(--c3)');
      var nome = el('span', null, cal.nome + (cal.principal ? ' · principal' : ''));
      nome.style.cssText = 'flex:1;min-width:0;font-size:.875rem;overflow:hidden;text-overflow:ellipsis';
      linha.appendChild(cor); linha.appendChild(nome);
      if (cal.principal) {
        linha.appendChild(el('small', null, 'completo'));
      } else {
        var s = el('select');
        [['fora', 'Não entra'], ['completo', 'Completo'], ['ocupado', 'Só ocupado']].forEach(function (o) { s.appendChild(new Option(o[1], o[0])); });
        s.value = cal.modo || 'fora';
        s.onchange = function () {
          s.disabled = true;
          fiGooglePedir('/api/google/calendarios', { pessoa: p.id, cal_id: cal.id, nome: cal.nome, modo: s.value })
            .then(function () { toast(s.value === 'fora' ? cal.nome + ' saiu da Agenda.' : cal.nome + ' entrou na Agenda.'); })
            .catch(function (e) { toast(e.message || 'Não foi possível gravar.'); })
            .then(function () { s.disabled = false; });
        };
        linha.appendChild(s);
      }
      lista.appendChild(linha);
    });
    if (!lista.childNodes.length) lista.textContent = 'A Google não devolveu calendários.';
  }).catch(function (e) { lista.textContent = e.message || 'Não foi possível pedir a lista.'; });
}

function fiGooglePedir(url, corpo) {
  return apiGestao(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo)
  });
}

/* Depois de mexer no calendario: o ecra volta a ser o que a base diz, e a
   Agenda tambem, porque os eventos mudaram. O mesmo bloco «Na app» aparece
   na ficha da Familia e no ecra de dados em Pessoas - relê-se aquele que
   estiver a ser visto. */
function fiRecarregar(tambemAgenda) {
  var p = tambemAgenda && typeof apiGestao === 'function'
    ? apiGestao('/api/bootstrap').then(function (b) {
        if (b && b.people && typeof renderAll === 'function') { D = b; renderAll(); }
      }).catch(function () {})
    : Promise.resolve();
  return p.then(function () {
    var v = document.getElementById('view-pessoa');
    if (!(v && v.classList.contains('is-active') && FI.id)) {
      return typeof pdRecarregar === 'function' ? pdRecarregar() : null;
    }
    var aqui = FI.id;
    return apiGestao('/api/pessoas/' + aqui + '/ficha').then(function (f) {
      if (FI.id !== aqui) return;
      FI.dados = f;
      FI.contas = f.contas || [];
      fiDesenhar();
    });
  }).catch(function () {});
}

/* A volta da Google: diz como correu, limpa o endereco e abre a ficha. */
(function () {
  var m = /[?&]google=([^&]+)/.exec(location.search);
  if (!m) return;
  var v = decodeURIComponent(m[1]);
  var msg = {
    ok: 'Calendário ligado. Os eventos já estão na Agenda.',
    recusado: 'A Google não deu autorização.',
    'sem-calendario': 'Falta autorizar a leitura do calendário.',
    'sem-acesso': 'A Google não devolveu acesso permanente: tenta outra vez.',
    estado: 'A ligação expirou: tenta outra vez.',
    erro: 'Não foi possível ligar o Google.'
  }[v] || 'Google: ' + v;
  history.replaceState(null, '', location.pathname);
  setTimeout(function () { if (typeof toast === 'function') toast(msg); }, 1500);
})();

/* O que esta na Agenda com o nome desta pessoa, de hoje em diante. */
var FI_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function fiCompromissos(pai, lista, passados) {
  var c = fiCartao(pai, 'Compromissos', lista.length ? String(lista.length) : '');
  if (!lista.length) {
    fiVazio(c, passados
      ? 'Nada marcado daqui para a frente.'
      : 'Nada na Agenda com o nome desta pessoa.');
    return;
  }
  var ponto = '  ' + String.fromCharCode(183) + '  ';
  /* Veem-se os proximos 10; os outros ficam na mesma lista, a rolar dentro do
     cartao, para a coluna nao empurrar os Documentos para longe. */
  var caixa = el('div', 'fi-comp-lista');
  c.appendChild(caixa);
  var linhas = [];
  lista.forEach(function (x) {
    /* Um compromisso de quem esta pessoa acompanha diz de quem e. */
    var sub = [x.de_outro && x.com ? 'de ' + x.com : null, x.detail,
               !x.de_outro && x.com ? 'com ' + x.com : null].filter(Boolean).join(ponto);
    var r = row(x.title, sub, x.at ? pill(x.at) : null);
    r.classList.add('fi-comp');
    if (!sub) r.classList.add('sem');
    else {
      r.tabIndex = 0;
      r.setAttribute('aria-expanded', 'false');
      var abrir = function () { r.setAttribute('aria-expanded', r.classList.toggle('aberto') ? 'true' : 'false'); };
      r.addEventListener('click', function (e) { if (!e.target.closest('a, button')) abrir(); });
      r.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
    }
    var p = String(x.day).split('-');
    var q = el('div', 'fi-quando');
    q.appendChild(el('b', null, String(Number(p[2]))));
    q.appendChild(document.createTextNode(FI_MESES[Number(p[1]) - 1] || ''));
    r.insertBefore(q, r.firstChild);
    caixa.appendChild(r);
    linhas.push(r);
  });
  if (linhas.length > FI_COMP_VISIVEIS) {
    caixa.classList.add('rola');
    c.appendChild(el('p', 'fi-sl fi-comp-mais', 'Mais ' + (linhas.length - FI_COMP_VISIVEIS) +
      ' a seguir ' + String.fromCharCode(8212) + ' rola a lista.'));
    var medir = function () {
      var alto = linhas[FI_COMP_VISIVEIS].offsetTop;
      if (alto > 0) caixa.style.maxHeight = alto + 'px';
    };
    requestAnimationFrame(medir);
    /* Se o cartao estava fechado nao havia alturas: mede-se ao abrir. */
    c.cabecalho.addEventListener('click', function () { requestAnimationFrame(medir); });
  }
}
var FI_COMP_VISIVEIS = 10;

function fiProjetos(pai, projetos) {
  var c = fiCartao(pai, 'Projetos', projetos.length ? String(projetos.length) : '');
  if (!projetos.length) { fiVazio(c); return; }
  projetos.forEach(function (x) {
    var sub = [x.member_role, x.status].filter(Boolean).join('  ' + String.fromCharCode(183) + '  ');
    c.appendChild(row(x.name, sub, x.target_on ? fiPrazo(x.target_on, 30) : null));
  });
}

function fiDespesas(pai, despesas) {
  var total = despesas.reduce(function (s, x) { return s + Number(x.amount || 0); }, 0);
  var c = fiCartao(pai, 'Despesas', despesas.length ? fiEuros(total) : '');
  if (!despesas.length) { fiVazio(c); return; }
  var tb = fiTabela(c, ['Dia', 'O que foi', 'Valor']);
  despesas.forEach(function (x) {
    var tr = el('tr');
    tr.appendChild(el('td', 'n', fiData(x.spent_on)));
    var td = el('td', null, x.description);
    var linha = [x.merchant, fiArea(x)].filter(Boolean).join('  ' + String.fromCharCode(183) + '  ');
    if (linha) td.appendChild(el('span', 'fi-sl', linha));
    tr.appendChild(td);
    tr.appendChild(el('td', 'n', fiEuros(x.amount)));
    tb.appendChild(tr);
  });
}

/* Os movimentos do banco associados a esta pessoa (nas Finanças, no campo
   «De quem é»). Lê-se à parte, para a ficha não esperar pelas Finanças. */
function fiMovimentos(pai, p) {
  var c = fiCartao(pai, 'Movimentos do banco', '');
  var ler = el('p', 'fi-vazio', 'A ler…');
  c.appendChild(ler);
  apiGestao('/api/financas/movimentos?pessoa=' + p.id + '&desde=0&limite=40').then(function (r) {
    if (ler.parentNode) ler.parentNode.removeChild(ler);
    var ms = r.movimentos || [];
    if (!ms.length) {
      fiVazio(c, 'Nenhum movimento associado. Nas Finanças › Movimentos, abre um movimento e escolhe «De quem é», ou associa vários de uma vez.');
      return;
    }
    var rs = r.resumo || {};
    var cab = c.cabecalho && c.cabecalho.querySelector('.mono');
    var n = String(r.total || ms.length);
    if (cab) cab.textContent = n; else if (c.cabecalho) c.cabecalho.insertBefore(el('span', 'mono', n), c.cabecalho.lastChild);
    c.appendChild(el('p', 'fi-sl', [rs.saidas ? 'Saiu ' + fiEuros(rs.saidas) : '', rs.entradas ? 'entrou ' + fiEuros(rs.entradas) : '']
      .filter(Boolean).join('  ' + String.fromCharCode(183) + '  ')));
    var tb = fiTabela(c, ['Dia', 'Movimento', 'Valor']);
    ms.forEach(function (m) {
      var tr = el('tr');
      tr.appendChild(el('td', 'n', fiData(m.data)));
      var td = el('td', null, m.descricao);
      var conta = (typeof fnConta === 'function' && fnConta(m.conta_id)) || null;
      var cat = (typeof fnCatNome === 'function' && (m.categoria_id || m.ia_categoria_id)) ? fnCatNome(m.categoria_id || m.ia_categoria_id, true) : '';
      var linha = [conta ? conta.nome : '', cat].filter(Boolean).join('  ' + String.fromCharCode(183) + '  ');
      if (linha) td.appendChild(el('span', 'fi-sl', linha));
      tr.appendChild(td);
      tr.appendChild(el('td', 'n', (m.valor > 0 ? '+' : '') + fiEuros(m.valor)));
      tb.appendChild(tr);
    });
    if (typeof FN !== 'undefined') {
      var ver = el('button', 'btn small', (r.total > ms.length ? 'Ver os ' + r.total + ' nas Finanças' : 'Ver nas Finanças'));
      ver.type = 'button';
      ver.style.marginTop = '8px';
      ver.onclick = function () {
        FN.aba.financas = 'movimentos'; FN.mov.pessoa = String(p.id); FN.mov.projeto = ''; FN.mov.periodo = 'tudo';
        FN.mov.estado = ''; FN.mov.q = ''; FN.mov.conta = ''; FN.mov.categoria = ''; FN.ambito = 'tudo'; FN.area = '';
        FN.mov.sel = {}; FN.mov.mostrar = 0;
        show('financas');
        if (typeof fnRender === 'function') fnRender('financas');
      };
      c.appendChild(ver);
    }
  }, function () {
    if (ler.parentNode) ler.parentNode.removeChild(ler);
    fiVazio(c, 'As Finanças não responderam.');
  });
}

function fiCaixa(pai, itens) {
  var c = fiCartao(pai, 'Na caixa de entrada', itens.length ? String(itens.length) : '');
  if (!itens.length) { fiVazio(c); return; }
  itens.forEach(function (x) {
    var estado = x.status === 'por_triar' ? pill('por triar', 'warn') : pill('catalogado', 'good');
    c.appendChild(row(x.title || x.file_name || 'Sem nome', fiData(x.captured_at), estado));
  });
}

/* ---------------- favoritos ---------------- */
/* O que se marca com a estrela sobe para o topo da ficha. Os dados da pessoa
   guardam-se em people.favoritos (uma lista de chaves); as contas e os
   cartoes, em fam_cofre.favorito. Os numeros continuam tapados ate se pedir. */
var FI_FAV = {
  phone:   ['Telemóvel', function (p) { return p.phone; }, false],
  email:   ['Email', function (p) { return p.email; }, false],
  address: ['Morada', function (p) { return p.address; }, false],
  nif:     ['NIF', function (p) { return p.nif; }, true],
  sns:     ['Utente SNS', function (p) { return p.sns; }, true],
  id_doc:  [null, function (p) { return p.id_doc_numero; }, true],
  emerg:   ['Em caso de emergência', function (p) { return [p.emerg_nome, p.emerg_tel].filter(Boolean).join(' · '); }, false]
};
var FI_SUBTIPO = { debito: 'Débito', credito: 'Crédito', 'pre-pago': 'Pré-pago', ordem: 'À ordem', poupanca: 'Poupança' };

function fiEhFav(k) {
  var f = FI.dados && FI.dados.pessoa && FI.dados.pessoa.favoritos;
  return Array.isArray(f) && f.indexOf(k) >= 0;
}

function fiEstrela(on, fn) {
  var b = el('button', 'fi-est' + (on ? ' on' : ''), on ? String.fromCharCode(9733) : String.fromCharCode(9734));
  b.type = 'button';
  b.title = on ? 'Tirar dos favoritos' : 'Pôr nos favoritos (aparece no topo)';
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.onclick = function (e) { e.stopPropagation(); b.disabled = true; fn(); };
  return b;
}

function fiCopiar(texto) {
  var ok = function () { toast('Copiado.'); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(texto).then(ok, function () { toast('Não foi possível copiar.'); });
    return;
  }
  var t = document.createElement('textarea');
  t.value = texto; document.body.appendChild(t); t.select();
  try { document.execCommand('copy'); ok(); } catch (e) { toast('Não foi possível copiar.'); }
  t.remove();
}

function fiBotaoCopiar(texto) {
  var b = el('button', 'fi-ico');
  b.type = 'button';
  b.title = 'Copiar';
  b.setAttribute('aria-label', 'Copiar');
  b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"' +
    ' stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/>' +
    '<path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  b.onclick = function (e) { e.stopPropagation(); fiCopiar(texto); };
  return b;
}

function fiIbanBonito(ib) { return String(ib || '').replace(/(.{4})/g, '$1 ').trim(); }
function fiIbanTapado(ib) {
  var t = String(ib || '');
  if (t.length < 8) return t;
  return t.slice(0, 4) + ' ' + String.fromCharCode(8226, 8226, 8226, 8226) + ' ' + t.slice(-4);
}
function fiValidade(v) { return v ? 'val. ' + v.slice(5, 7) + '/' + v.slice(2, 4) : ''; }
function fiCartaoTexto(x) {
  return [x.entidade, FI_SUBTIPO[x.subtipo] || null,
          x.ultimos4 ? String.fromCharCode(8226, 8226, 8226, 8226) + ' ' + x.ultimos4 : null, fiValidade(x.validade)]
    .filter(Boolean).join(' · ');
}

function fiFavPessoa(k) {
  var p = FI.dados.pessoa;
  var f = Array.isArray(p.favoritos) ? p.favoritos.slice() : [];
  var i = f.indexOf(k);
  if (i >= 0) f.splice(i, 1); else f.push(k);
  apiGestao('/api/pessoas/' + p.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ favoritos: f }) })
    .then(function () { p.favoritos = f; fiDesenhar(); },
          function (e) { toast(e.message || 'Não foi possível gravar.'); fiDesenhar(); });
}

function fiFavoritos() {
  var box = FI.favEl;
  if (!box || !FI.dados) return;
  clear(box);
  var p = FI.dados.pessoa;
  var itens = [];
  (Array.isArray(p.favoritos) ? p.favoritos : []).forEach(function (k) {
    var f = FI_FAV[k];
    if (!f) return;
    var v = f[1](p);
    if (!v) return;
    var rotulo = f[0] || FI_DOCS[p.id_doc_tipo] || 'Documento';
    itens.push({ rotulo: rotulo, valor: v, tapado: f[2] ? fiMascara(v) : null, copiar: v, tirar: function () { fiFavPessoa(k); } });
  });
  (Array.isArray(FI.cofre) ? FI.cofre : []).filter(function (x) { return x.favorito && x.tipo !== 'id'; }).forEach(function (x) {
    if (x.tipo === 'conta') {
      itens.push({ rotulo: [x.nome, x.entidade].filter(Boolean).join(' · '), valor: fiIbanBonito(x.iban) || '—',
                   tapado: x.iban ? fiIbanTapado(x.iban) : null, copiar: x.iban, tirar: function () { fiFavCofre(x); } });
    } else {
      itens.push({ rotulo: x.nome, valor: fiCartaoTexto(x) || '—', tapado: null, copiar: null, tirar: function () { fiFavCofre(x); } });
    }
  });

  var h = el('div', 'fi-fav-h');
  h.appendChild(el('span', null, 'Favoritos'));
  box.appendChild(h);
  if (!itens.length) {
    box.appendChild(el('p', 'fi-vazio', 'Marca com ' + String.fromCharCode(9734) +
      ' os dados que queres ter aqui à mão — NIF, telemóvel, uma conta, um cartão.'));
    return;
  }
  if (itens.some(function (x) { return x.tapado; })) {
    var ver = el('button', 'fi-ver', FI.verFav ? 'esconder' : 'mostrar');
    ver.type = 'button';
    ver.onclick = function () { FI.verFav = !FI.verFav; fiFavoritos(); };
    h.appendChild(ver);
  }
  var g = el('div', 'fi-fav-g');
  itens.forEach(function (x) {
    var c = el('div', 'fi-fv');
    var t = el('div', 'grow');
    t.appendChild(el('small', null, x.rotulo));
    t.appendChild(el('b', x.tapado ? 'fi-num-id' : null, x.tapado && !FI.verFav ? x.tapado : x.valor));
    c.appendChild(t);
    if (x.copiar) c.appendChild(fiBotaoCopiar(x.copiar));
    c.appendChild(fiEstrela(true, x.tirar));
    g.appendChild(c);
  });
  box.appendChild(g);
}

/* ---------------- contas e cartoes ---------------- */
/* Usa o cofre da Familia (fam_cofre): so os adultos da casa o leem. De um
   cartao guardam-se o banco, o tipo, os ultimos 4 digitos e a validade —
   nunca o numero completo, o CVV nem o PIN (o servidor corta). */
function fiCofreLer(p) {
  if (FI.cofre !== null) { fiCofrePintar(); fiFavoritos(); return; }
  apiGestao('/api/cofre?pessoas=' + p.id).then(function (r) {
    if (FI.cofreDe !== p.id) return;
    FI.cofre = r.itens || [];
    fiCofrePintar(); fiFavoritos();
  }, function (e) {
    if (FI.cofreDe !== p.id) return;
    FI.cofre = /adultos/.test((e && e.message) || '') ? 'fechado' : 'erro';
    fiCofrePintar();
  });
}

function fiCofrePintar() {
  var c = FI.cofreEl;
  if (!c || !FI.dados) return;
  var p = FI.dados.pessoa;
  clear(c);
  var cab = c.cabecalho;
  var velho = cab.querySelector('.fi-ver');
  if (velho) velho.remove();
  if (FI.cofre === null) { fiVazio(c, 'A ler…'); return; }
  if (FI.cofre === 'fechado') { fiVazio(c, 'Só os adultos da casa veem as contas e os cartões.'); return; }
  if (FI.cofre === 'erro') { fiVazio(c, 'Não foi possível ler as contas e os cartões.'); return; }

  var contas = FI.cofre.filter(function (x) { return x.tipo === 'conta'; });
  var cartoes = FI.cofre.filter(function (x) { return x.tipo === 'banco'; });
  if (contas.some(function (x) { return x.iban; })) {
    var ver = el('button', 'fi-ver', FI.verIban ? 'esconder' : 'mostrar');
    ver.type = 'button';
    ver.onclick = function () { FI.verIban = !FI.verIban; fiCofrePintar(); };
    cab.insertBefore(ver, cab.querySelector('.fi-chev'));
  }

  var linha = function (x, titulo, sub, copiar) {
    var r = el('div', 'fi-cx-l');
    var g = el('div', 'grow');
    g.appendChild(el('span', 't', titulo));
    if (sub) g.appendChild(el('span', 's', sub));
    g.title = 'Editar';
    g.onclick = function () { fiCofreJanela(p.id, x); };
    r.appendChild(g);
    if (copiar) r.appendChild(fiBotaoCopiar(copiar));
    r.appendChild(fiEstrela(x.favorito, function () { fiFavCofre(x); }));
    c.appendChild(r);
  };

  if (!contas.length && !cartoes.length) fiVazio(c, 'Ainda sem contas nem cartões.');
  if (contas.length) {
    c.appendChild(el('div', 'fi-col-t', 'Contas'));
    contas.forEach(function (x) {
      var sub = [x.entidade, FI_SUBTIPO[x.subtipo] || null,
                 x.iban ? (FI.verIban ? fiIbanBonito(x.iban) : fiIbanTapado(x.iban)) : null].filter(Boolean).join(' · ');
      linha(x, x.nome, sub, x.iban);
    });
  }
  if (cartoes.length) {
    var t = el('div', 'fi-col-t', 'Cartões');
    if (contas.length) t.style.marginTop = '.8rem';
    c.appendChild(t);
    cartoes.forEach(function (x) {
      linha(x, x.nome, fiCartaoTexto(x), null);
      /* Atalho para a app Palavras-passe da Apple, onde vivem o PIN e o CVV:
         a Apple nao deixa abrir uma entrada por link, por isso copia-se o nome
         da entrada para colar na pesquisa da app. */
      var chave = fiCartaoChaveApple(x);
      var pp = el('button', 'fi-ac-ir', '🔑 PIN/CVV');
      pp.type = 'button';
      pp.title = 'Copiar «' + chave + '» para procurar na app Palavras-passe';
      pp.onclick = function (ev) {
        ev.stopPropagation();
        var ok = function () { toast('Copiado: «' + chave + '». Abre a app Palavras-passe e cola na pesquisa (⌘F, ⌘V).'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(chave).then(ok, function () { window.prompt('Copia e procura na app Palavras-passe:', chave); });
        else window.prompt('Copia e procura na app Palavras-passe:', chave);
      };
      var ult0 = c.lastChild; ult0.insertBefore(pp, ult0.lastChild);
      if (x.ficheiro) {
        var a = el('a', 'fi-ac-ir', 'foto');
        a.href = '/api/inbox/' + x.ficheiro + '/ficheiro'; a.target = '_blank'; a.rel = 'noopener'; a.title = 'Fotografia da frente do cartão';
        var ult = c.lastChild; ult.insertBefore(a, ult.querySelector('.fi-copiar, .fi-estrela') || ult.lastChild);
      }
    });
  }

  var acts = el('div', 'fi-cx-acts');
  var nc = el('button', 'btn small', '+ Conta'); nc.type = 'button';
  nc.onclick = function () { fiCofreJanela(p.id, { tipo: 'conta' }); };
  var nk = el('button', 'btn small', '+ Cartão'); nk.type = 'button';
  nk.onclick = function () { fiCofreJanela(p.id, { tipo: 'banco' }); };
  acts.appendChild(nc); acts.appendChild(nk);
  c.appendChild(acts);
  c.appendChild(el('p', 'fi-cx-av', 'Dos cartões guardam-se só os últimos 4 dígitos — nunca o número completo, o CVV nem o PIN.'));
}

function fiFavCofre(x) {
  apiGestao('/api/cofre/' + x.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ favorito: !x.favorito }) })
    .then(function () { x.favorito = !x.favorito; }, function (e) { toast(e.message || 'Não foi possível gravar.'); })
    .then(function () { fiCofrePintar(); fiFavoritos(); });
}

/* A janela de uma conta ou de um cartao. Tambem serve a Familia (o cofre de
   la chama-a para as contas), por isso recebe o que fazer depois de gravar. */
function fiCofreJanela(pid, x, depois) {
  fiEstilo();
  var conta = x.tipo === 'conta';
  var velho = document.getElementById('fiCxDlg');
  if (velho) velho.remove();
  var dlg = el('dialog', 'folha');
  dlg.id = 'fiCxDlg';
  dlg.style.cssText = 'border:none;border-radius:14px;padding:0;width:min(460px,calc(100% - 2rem));background:transparent';
  var c = el('div', 'fi-cxd');
  c.style.cssText = 'background:var(--surface);border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;gap:12px;max-height:88vh;overflow:auto';
  c.appendChild(el('h3', null, x.id ? (conta ? 'Conta bancária' : 'Cartão') : (conta ? 'Nova conta bancária' : 'Novo cartão')));

  var campo = function (rotulo, input) { var l = el('label'); l.appendChild(document.createTextNode(rotulo)); l.appendChild(input); return l; };
  var entrada = function (tipo, valor, dica) {
    var i = document.createElement('input'); i.type = tipo; i.value = valor || ''; if (dica) i.placeholder = dica; return i;
  };
  var escolha = function (ops, valor) {
    var s = document.createElement('select');
    ops.forEach(function (o) { s.appendChild(new Option(o[1], o[0])); });
    s.value = valor || ops[0][0];
    return s;
  };
  var nome = entrada('text', x.nome, conta ? 'ex.: Conta à ordem' : 'ex.: Classic Dual');
  var banco = entrada('text', x.entidade, 'Banco');
  var sub = conta ? escolha([['ordem', 'À ordem'], ['poupanca', 'Poupança']], x.subtipo)
                  : escolha([['debito', 'Débito'], ['credito', 'Crédito'], ['pre-pago', 'Pré-pago']], x.subtipo);
  c.appendChild(campo('Nome', nome));
  var par = el('div', 'fi-par2');
  par.appendChild(campo('Banco', banco));
  par.appendChild(campo('Tipo', sub));
  c.appendChild(par);

  var iban = null, u4 = null, val = null, foto = null;
  if (conta) {
    iban = entrada('text', fiIbanBonito(x.iban), 'PT50 0000 0000 0000 0000 0000 0');
    iban.autocomplete = 'off'; iban.spellcheck = false;
    c.appendChild(campo('IBAN', iban));
  } else {
    var par2 = el('div', 'fi-par2');
    u4 = entrada('text', x.ultimos4, '0000'); u4.maxLength = 4; u4.inputMode = 'numeric'; u4.autocomplete = 'off';
    val = entrada('month', x.validade ? x.validade.slice(0, 7) : '');
    par2.appendChild(campo('Últimos 4 dígitos', u4));
    par2.appendChild(campo('Validade', val));
    c.appendChild(par2);
    /* A frente do cartao, so a frente: o verso traz o codigo de seguranca,
       que fica (com o PIN) na app Palavras-passe da Apple. */
    foto = document.createElement('input');
    foto.type = 'file'; foto.accept = 'image/*,application/pdf';
    var lf = campo(x.ficheiro ? 'Fotografia da frente (substituir)' : 'Fotografia da frente', foto);
    if (x.ficheiro) {
      var vf = el('a', null, 'ver a atual');
      vf.href = '/api/inbox/' + x.ficheiro + '/ficheiro'; vf.target = '_blank'; vf.rel = 'noopener';
      vf.style.cssText = 'font-size:.75rem;margin-left:6px';
      lf.firstChild.after(vf);
    }
    c.appendChild(lf);
    c.appendChild(el('p', 'fi-cx-av', 'Só a frente. O PIN e o código de segurança (verso) ficam na app Palavras-passe, nunca no Farol.'));
  }
  var nota = entrada('text', x.nota, conta ? 'ex.: titulares, para que serve' : 'ex.: associado à conta à ordem');
  c.appendChild(campo('Nota', nota));
  var fl = el('label', 'fi-ck');
  var fav = document.createElement('input'); fav.type = 'checkbox'; fav.checked = Boolean(x.favorito);
  fl.appendChild(fav); fl.appendChild(document.createTextNode('Mostrar nos favoritos, no topo da ficha'));
  c.appendChild(fl);

  var fechar = function () { dlg.close(); dlg.remove(); };
  var acabou = function () {
    fechar();
    if (typeof depois === 'function') { depois(); return; }
    FI.cofre = null;
    if (FI.dados) fiCofreLer(FI.dados.pessoa);
  };
  var fim = el('div'); fim.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:4px';
  if (x.id) {
    var apagar = el('button', 'btn small', 'Apagar'); apagar.type = 'button';
    apagar.style.marginRight = 'auto';
    var certo = false;
    apagar.onclick = function () {
      if (!certo) { certo = true; apagar.textContent = 'Carrega outra vez para apagar'; return; }
      apagar.disabled = true;
      apiGestao('/api/cofre/' + x.id, { method: 'DELETE' }).then(acabou, function (e) { apagar.disabled = false; toast(e.message || 'Não foi possível apagar.'); });
    };
    fim.appendChild(apagar);
  }
  var cancelar = el('button', 'btn small', 'Cancelar'); cancelar.type = 'button'; cancelar.onclick = fechar;
  var gravar = el('button', 'btn small primary', 'Guardar'); gravar.type = 'button';
  gravar.onclick = function () {
    if (!nome.value.trim()) { toast('Falta o nome.'); nome.focus(); return; }
    var corpo = { person_id: pid, tipo: conta ? 'conta' : 'banco', nome: nome.value, entidade: banco.value,
                  subtipo: sub.value, nota: nota.value, favorito: fav.checked };
    if (conta) corpo.iban = iban.value;
    else {
      var d = u4.value.replace(/\D/g, '');
      if (u4.value.trim() && d.length !== 4) { toast('Só os últimos 4 dígitos.'); u4.focus(); return; }
      corpo.ultimos4 = d;
      /* Um cartao vale ate ao ultimo dia do mes que traz escrito. */
      if (val.value) {
        var a = val.value.split('-').map(Number);
        var ult = new Date(a[0], a[1], 0).getDate();
        corpo.validade = val.value + '-' + String(ult).padStart(2, '0');
      } else corpo.validade = null;
    }
    gravar.disabled = true;
    var o = { method: x.id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) };
    apiGestao(x.id ? '/api/cofre/' + x.id : '/api/cofre', o)
      .then(function (r) {
        var f = foto && foto.files && foto.files[0];
        if (!f) return;
        var fd = new FormData();
        fd.append('foto', f);
        toast('A guardar a fotografia…');
        return fetch('/api/cofre/' + (x.id || (r && r.id)) + '/foto', { method: 'POST', body: fd, credentials: 'same-origin' })
          .then(function (res) { if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Não foi possível guardar a fotografia.'); }); });
      })
      .then(acabou, function (e) { gravar.disabled = false; toast(e.message || 'Não foi possível gravar.'); });
  };
  fim.appendChild(cancelar); fim.appendChild(gravar);
  c.appendChild(fim);
  dlg.appendChild(c);
  dlg.addEventListener('cancel', function () { setTimeout(function () { dlg.remove(); }, 0); });
  document.body.appendChild(dlg);
  dlg.showModal();
  nome.focus();
}

/* O nome da entrada do cartao na app Palavras-passe: «Cartão CA CCCAM ···5610». */
function fiCartaoChaveApple(x) {
  var ent = String(x.entidade || '').trim();
  if (/cr[eé]dito agr[ií]cola/i.test(ent)) ent = 'CA';
  return ['Cartão', ent, x.nome, x.ultimos4 ? '···' + x.ultimos4 : null].filter(Boolean).join(' ');
}

/* ---------------- contas e acessos ---------------- */
/* O mapa das contas online de cada pessoa: que conta existe, com que
   utilizador, onde vive a palavra-passe, que segundo fator tem e como se
   recupera. A palavra-passe nunca entra: a base nao tem cifra em repouso e o
   repositorio e publico (decisao de set 2026, confirmada a 29 nov). */
var FI_AC_CAT = [['email', 'Email'], ['banco', 'Bancos e finanças'], ['governo', 'Estado'], ['saude', 'Saúde'],
                 ['escola', 'Escola e formação'], ['trabalho', 'Trabalho e empresas'], ['compras', 'Compras'],
                 ['casa', 'Casa e serviços'], ['lazer', 'Lazer e streaming'], ['redes', 'Redes sociais'], ['outro', 'Outros']];
var FI_AC_2F = [['', '—'], ['nenhum', 'Sem 2.º fator'], ['sms', 'SMS'], ['app', 'App autenticadora'], ['email', 'Código por email'],
                ['chave', 'Chave de segurança'], ['cmd', 'Chave Móvel Digital']];
var FI_AC_ONDE = ['Porta-chaves iCloud', 'Gestor do Google', 'Microsoft Authenticator', 'Bitwarden', '1Password', 'De memória', 'Em papel'];

function fiAcessosLer(p) {
  if (FI.bw === null) {
    FI.bw = { ligado: false, aLer: true };
    apiGestao('/api/contas-online/cofre').then(function (r) { FI.bw = r || { ligado: false }; fiAcessosPintar(); },
                                              function () { FI.bw = { ligado: false }; });
  }
  if (FI.acessos !== null) { fiAcessosPintar(); return; }
  apiGestao('/api/contas-online?pessoa=' + p.id).then(function (r) {
    if (FI.acessosDe !== p.id) return;
    FI.acessos = r.itens || [];
    fiAcessosPintar();
  }, function (e) {
    if (FI.acessosDe !== p.id) return;
    FI.acessos = /adultos/.test((e && e.message) || '') ? 'fechado' : 'erro';
    fiAcessosPintar();
  });
}

function fiAcessosPintar() {
  var c = FI.acessosEl;
  if (!c || !FI.dados) return;
  var p = FI.dados.pessoa;
  clear(c);
  if (FI.acessos === null) { fiVazio(c, 'A ler…'); return; }
  if (FI.acessos === 'fechado') { fiVazio(c, 'Só os adultos da casa veem as contas e acessos.'); return; }
  if (FI.acessos === 'erro') { fiVazio(c, 'Não foi possível ler as contas e acessos.'); return; }
  var lista = FI.acessos;
  var cab = c.cabecalho;
  var conta = cab.querySelector('.mono');
  if (conta) conta.remove();
  if (lista.length) {
    var n = el('span', 'mono', String(lista.length));
    cab.insertBefore(n, cab.querySelector('.fi-chev'));
  }
  if (lista.length > 6) {
    var proc = document.createElement('input');
    proc.type = 'search'; proc.className = 'fi-ac-proc'; proc.placeholder = 'Procurar conta…';
    proc.value = FI.acProcura;
    proc.oninput = function () { FI.acProcura = proc.value; desenharLista(); };
    c.appendChild(proc);
  }
  if (FI.bw && FI.bw.ligado && !FI.bw.desbloqueado) {
    c.appendChild(el('p', 'fi-cx-av', 'O cofre do Bitwarden não está a responder' + (FI.bw.problema ? ' (' + FI.bw.problema + ')' : '') + '. Até voltar, não se criam contas novas.'));
  }
  var caixa = el('div');
  c.appendChild(caixa);
  function desenharLista() {
    clear(caixa);
    var q = FI.acProcura.trim().toLowerCase();
    var vis = lista.filter(function (x) {
      return !q || [x.servico, x.utilizador, x.url, x.nota].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    if (!lista.length) { fiVazio(caixa, 'Ainda sem contas registadas.'); return; }
    if (!vis.length) { fiVazio(caixa, 'Nenhuma conta com esse nome.'); return; }
    [['__fav', 'Favoritas']].concat(FI_AC_CAT).forEach(function (cat) {
      var xs = vis.filter(function (x) {
        return cat[0] === '__fav' ? x.favorito : (!x.favorito && (x.categoria || 'outro') === cat[0]);
      });
      if (!xs.length) return;
      var t = el('div', 'fi-col-t', cat[1]);
      if (caixa.childNodes.length) t.style.marginTop = '.8rem';
      caixa.appendChild(t);
      xs.forEach(function (x) {
        var r = el('div', 'fi-cx-l');
        var g = el('div', 'grow');
        g.appendChild(el('span', 't', x.servico));
        var sub = [x.utilizador, x.bw_item_id ? 'no Bitwarden' : (x.guardada_em ? 'palavra-passe: ' + x.guardada_em : null)].filter(Boolean).join(' · ');
        if (sub) g.appendChild(el('span', 's', sub));
        g.title = 'Editar';
        g.onclick = function () { fiAcessoJanela(p.id, x); };
        r.appendChild(g);
        if (x.dois_fatores) {
          var curto = { sms: 'SMS', app: 'app', email: 'email', chave: 'chave', cmd: 'CMD' }[x.dois_fatores];
          r.appendChild(el('span', 'fi-ac-2f' + (x.dois_fatores === 'nenhum' ? ' sem' : ''), x.dois_fatores === 'nenhum' ? 'sem 2FA' : '2FA · ' + curto));
        }
        if (x.url) {
          var a = el('a', 'fi-ac-ir', 'abrir');
          a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
          r.appendChild(a);
        }
        if (x.bw_item_id && FI.bw && FI.bw.cofre) {
          var bwl = el('a', 'fi-ac-ir', 'Bitwarden');
          bwl.href = FI.bw.cofre + '/#/vault?itemId=' + encodeURIComponent(x.bw_item_id);
          bwl.target = '_blank'; bwl.rel = 'noopener noreferrer'; bwl.title = 'Abrir a entrada no Bitwarden';
          r.appendChild(bwl);
        }
        if (x.utilizador) r.appendChild(fiBotaoCopiar(x.utilizador));
        r.appendChild(fiEstrela(x.favorito, function () { fiFavAcesso(x); }));
        caixa.appendChild(r);
      });
    });
  }
  desenharLista();
  var acts = el('div', 'fi-cx-acts');
  var nova = el('button', 'btn small', '+ Conta online'); nova.type = 'button';
  nova.onclick = function () { fiAcessoJanela(p.id, {}); };
  acts.appendChild(nova);
  c.appendChild(acts);
  c.appendChild(el('p', 'fi-cx-av', FI.bw && FI.bw.ligado
    ? 'Cada conta criada aqui é criada no teu Bitwarden, na pasta «Farol». A palavra-passe fica só lá; o Farol guarda o resto.'
    : 'Aqui fica o mapa das contas — utilizador, onde está a palavra-passe e como se recupera. A palavra-passe em si não entra no Farol.'));
}

function fiFavAcesso(x) {
  apiGestao('/api/contas-online/' + x.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                                           body: JSON.stringify({ favorito: !x.favorito }) })
    .then(function () { x.favorito = !x.favorito; }, function (e) { toast(e.message || 'Não foi possível gravar.'); })
    .then(fiAcessosPintar);
}

function fiAcessoJanela(pid, x) {
  fiEstilo();
  var velho = document.getElementById('fiAcDlg');
  if (velho) velho.remove();
  var dlg = el('dialog', 'folha');
  dlg.id = 'fiAcDlg';
  dlg.style.cssText = 'border:none;border-radius:14px;padding:0;width:min(480px,calc(100% - 2rem));background:transparent';
  var c = el('div', 'fi-cxd');
  c.style.cssText = 'background:var(--surface);border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;gap:12px;max-height:88vh;overflow:auto';
  c.appendChild(el('h3', null, x.id ? 'Conta online' : 'Nova conta online'));
  var campo = function (rotulo, input) { var l = el('label'); l.appendChild(document.createTextNode(rotulo)); l.appendChild(input); return l; };
  var entrada = function (valor, dica) {
    var i = document.createElement('input'); i.type = 'text'; i.value = valor || ''; if (dica) i.placeholder = dica;
    i.autocomplete = 'off'; i.spellcheck = false; return i;
  };
  var escolha = function (ops, valor) {
    var s = document.createElement('select');
    ops.forEach(function (o) { s.appendChild(new Option(o[1], o[0])); });
    s.value = valor || ops[0][0];
    return s;
  };
  var servico = entrada(x.servico, 'ex.: Portal das Finanças');
  var url = entrada(x.url, 'ex.: portaldasfinancas.gov.pt');
  var utilizador = entrada(x.utilizador, 'email, NIF ou nome de utilizador');
  var cat = escolha(FI_AC_CAT, x.categoria || 'outro');
  var onde = entrada(x.id ? x.guardada_em : (x.guardada_em || 'Porta-chaves iCloud'), 'ex.: Porta-chaves iCloud');
  var dl = document.createElement('datalist'); dl.id = 'fiAcOnde';
  FI_AC_ONDE.forEach(function (o) { dl.appendChild(new Option(o)); });
  onde.setAttribute('list', 'fiAcOnde');
  var f2 = escolha(FI_AC_2F, x.dois_fatores || '');
  var rec = entrada(x.recuperacao, 'email ou telemóvel de recuperação');
  var nota = entrada(x.nota, 'ex.: conta partilhada com a Ana Lúcia');
  c.appendChild(campo('Serviço', servico));
  var par = el('div', 'fi-par2');
  par.appendChild(campo('Categoria', cat));
  par.appendChild(campo('Endereço', url));
  c.appendChild(par);
  c.appendChild(campo('Utilizador', utilizador));
  var bwOn = Boolean(FI.bw && FI.bw.ligado && FI.bw.desbloqueado);
  var pw = null;
  if (bwOn) {
    pw = document.createElement('input');
    pw.type = 'password'; pw.autocomplete = 'new-password'; pw.spellcheck = false;
    pw.placeholder = x.bw_item_id ? 'deixa em branco para não mudar' : 'escreve ou gera';
    var linhaPw = el('div'); linhaPw.style.cssText = 'display:flex;gap:6px;align-items:center';
    pw.style.flex = '1 1 auto';
    linhaPw.appendChild(pw);
    var ver = el('button', 'btn small', 'mostrar'); ver.type = 'button';
    ver.onclick = function () { var v = pw.type === 'password'; pw.type = v ? 'text' : 'password'; ver.textContent = v ? 'esconder' : 'mostrar'; };
    var gerar = el('button', 'btn small', 'Gerar'); gerar.type = 'button';
    gerar.onclick = function () {
      gerar.disabled = true;
      apiGestao('/api/contas-online/gerar', { method: 'POST' })
        .then(function (r) { pw.value = r.palavra_passe || ''; pw.type = 'text'; ver.textContent = 'esconder'; },
              function (e) { toast(e.message || 'Não foi possível gerar.'); })
        .then(function () { gerar.disabled = false; });
    };
    linhaPw.appendChild(ver); linhaPw.appendChild(gerar);
    c.appendChild(campo(x.bw_item_id ? 'Palavra-passe nova (vai para o Bitwarden)' : 'Palavra-passe (vai para o Bitwarden)', linhaPw));
    c.appendChild(campo('Segundo fator', f2));
  } else {
    var par2 = el('div', 'fi-par2');
    par2.appendChild(campo('Onde está a palavra-passe', onde));
    par2.appendChild(campo('Segundo fator', f2));
    c.appendChild(par2);
    c.appendChild(dl);
  }
  c.appendChild(campo('Recuperação', rec));
  c.appendChild(campo('Nota', nota));
  var fl = el('label', 'fi-ck');
  var fav = document.createElement('input'); fav.type = 'checkbox'; fav.checked = Boolean(x.favorito);
  fl.appendChild(fav); fl.appendChild(document.createTextNode('Marcar como favorita (sobe ao topo)'));
  c.appendChild(fl);
  c.appendChild(el('p', 'fi-cx-av', bwOn
    ? 'A palavra-passe segue direta para o Bitwarden e não fica guardada no Farol. Na nota não escrevas palavras-passe nem códigos.'
    : 'Não escrevas aqui a palavra-passe nem códigos: o Farol recusa-os.'));

  var fechar = function () { if (pw) pw.value = ''; dlg.close(); dlg.remove(); };
  var acabou = function () { fechar(); FI.acessos = null; if (FI.dados) fiAcessosLer(FI.dados.pessoa); };
  var fim = el('div'); fim.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:4px';
  if (x.id) {
    var apagar = el('button', 'btn small', 'Apagar'); apagar.type = 'button';
    apagar.style.marginRight = 'auto';
    var certo = false;
    apagar.onclick = function () {
      if (!certo) { certo = true; apagar.textContent = x.bw_item_id ? 'Outra vez: apaga aqui e manda para o lixo do Bitwarden' : 'Carrega outra vez para apagar'; return; }
      apagar.disabled = true;
      apiGestao('/api/contas-online/' + x.id, { method: 'DELETE' }).then(acabou, function (e) { apagar.disabled = false; toast(e.message || 'Não foi possível apagar.'); });
    };
    fim.appendChild(apagar);
  }
  var cancelar = el('button', 'btn small', 'Cancelar'); cancelar.type = 'button'; cancelar.onclick = fechar;
  var gravar = el('button', 'btn small primary', 'Guardar'); gravar.type = 'button';
  gravar.onclick = function () {
    if (!servico.value.trim()) { toast('Falta o serviço.'); servico.focus(); return; }
    var corpo = { person_id: pid, servico: servico.value, url: url.value, utilizador: utilizador.value, categoria: cat.value,
                  dois_fatores: f2.value, recuperacao: rec.value, nota: nota.value, favorito: fav.checked };
    if (!bwOn) corpo.guardada_em = onde.value;
    if (pw && pw.value) corpo.palavra_passe = pw.value;
    if (bwOn && x.id && !x.bw_item_id) corpo.para_bitwarden = true;
    gravar.disabled = true;
    apiGestao(x.id ? '/api/contas-online/' + x.id : '/api/contas-online',
              { method: x.id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
      .then(acabou, function (e) { gravar.disabled = false; toast(e.message || 'Não foi possível gravar.'); });
  };
  fim.appendChild(cancelar); fim.appendChild(gravar);
  c.appendChild(fim);
  dlg.appendChild(c);
  dlg.addEventListener('cancel', function () { setTimeout(function () { dlg.remove(); }, 0); });
  document.body.appendChild(dlg);
  dlg.showModal();
  servico.focus();
}

/* ---------------- editar ---------------- */
/* O formulario e o da pagina de Pessoas (pessoas.js): os mesmos campos, as
   mesmas cores, a mesma fotografia encolhida no browser. Aqui so se abre numa
   janela e se acrescenta a nota, que e o que aparece no cartao da Familia. */
function fiEditar(p, aoGravar) {
  if (typeof peMontarDialogo === 'function') peMontarDialogo();
  var dlg = $('peDlg');
  var cx = $('peDlgC');
  if (!dlg || !cx) { toast('Não foi possível abrir a edição.'); return; }
  var nova = !p.id;
  PE.fotoNova = null;
  PE.fotoFora = false;
  clear(cx);
  cx.appendChild(el('h3', null, nova ? 'Nova pessoa' : 'Editar ' + p.name));
  cx.appendChild(el('p', 'pe-dlgs', nova
    ? 'Conta quem é. O que não souberes agora fica para depois — só o nome é obrigatório.'
    : 'Muda o que estiver errado. O resto da app passa a ver a pessoa assim.'));

  /* Um separador por bloco, como na ficha. O Geral nao muda; os outros
     dependem do tipo e redesenham-se quando ele muda, sem perder o que ja
     se escreveu nos campos que continuam a fazer sentido. */
  var tabs = el('div', 'fi-tabs');
  tabs.setAttribute('role', 'tablist');
  cx.appendChild(tabs);
  var paineis = el('div');
  cx.appendChild(paineis);

  var geral = el('div', 'fi-painel');
  geral.dataset.tab = 'Geral';
  var par1 = el('div', 'fi-par');
  par1.appendChild(peCampo('Como lhe chamas', peTexto('fiENome', p.name)));
  par1.appendChild(peCampo('Nome completo', peTexto('fiECompleto', p.full_name, 'Como está nos documentos')));
  geral.appendChild(par1);
  var par2 = el('div', 'fi-par');
  par2.appendChild(peCampo('Quem é', peTexto('fiEPapel', p.role, 'Ex.: Filha')));
  par2.appendChild(peCampo('Tipo', peSelectTipo('fiETipo', p.kind)));
  geral.appendChild(par2);
  fiPar(geral, peCampo('Data de nascimento', fiInput('fiDNasc', 'date', p.birth_on)));

  var nota = el('textarea');
  nota.id = 'fiENota';
  nota.value = p.note || '';
  nota.placeholder = 'Uma linha que aparece no cartão da Família';
  geral.appendChild(peCampo('Nota', nota));

  geral.appendChild(peBloco('Cor', peCores('fiECor', p.color)));
  geral.appendChild(peBloco('Fotografia', peFoto('fiECor', p)));

  var checks = el('div', 'fi-checks');
  checks.appendChild(peCheck('fiETarefas', 'Pode ter tarefas atribuídas', p.can_own_tasks));
  checks.appendChild(peCheck('fiEActiva', 'Activa', p.active));
  geral.appendChild(checks);
  paineis.appendChild(geral);

  var dados = el('div');
  dados.id = 'fiEDados';
  paineis.appendChild(dados);
  var v = fiValoresDe(p);
  var ativo = 'Geral';
  var redesenhar = function (kind) {
    fiCamposDados(dados, p, kind, v);
    fiSeparadores(tabs, paineis, ativo, function (t) { ativo = t; });
  };
  redesenhar(p.kind);
  $('fiETipo').onchange = function () {
    v = Object.assign(v, fiLerDados());
    redesenhar($('fiETipo').value);
  };

  var acts = el('div', 'pe-acoes');
  var cancelar = el('button', 'btn', 'Cancelar');
  cancelar.type = 'button';
  cancelar.onclick = peFecharDlg;
  var guardar = el('button', 'btn primary', nova ? 'Criar pessoa' : 'Guardar');
  guardar.type = 'button';
  guardar.onclick = function () { fiGravar(p, guardar, aoGravar); };
  acts.appendChild(cancelar);
  acts.appendChild(guardar);
  cx.appendChild(acts);

  if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
  $('fiENome').focus();
}

/* ---- os campos de dados na janela ---- */
function fiValoresDe(p) {
  var v = {
    birth_on: p.birth_on, phone: p.phone, email: p.email, email_trabalho: p.email_trabalho, address: p.address,
    nif: p.nif, sns: p.sns, id_doc_tipo: p.id_doc_tipo, id_doc_numero: p.id_doc_numero,
    id_doc_validade: p.id_doc_validade, emerg_nome: p.emerg_nome, emerg_tel: p.emerg_tel,
    conta_email: p.conta_email, responsavel_id: p.responsavel_id
  };
  var det = p.detalhes || {};
  Object.keys(det).forEach(function (k) { v['det_' + k] = det[k]; });
  return v;
}

function fiInput(id, tipo, valor, dica) {
  var i = el('input');
  i.type = tipo; i.id = id; i.value = valor || '';
  if (dica) i.placeholder = dica;
  return i;
}

function fiSelect(id, opcoes, valor) {
  var s = el('select');
  s.id = id;
  opcoes.forEach(function (o) { s.appendChild(new Option(o[1], o[0])); });
  s.value = valor === null || valor === undefined ? '' : String(valor);
  return s;
}

function fiPar(pai, a, b) {
  var d = el('div', 'fi-par');
  d.appendChild(a);
  if (b) d.appendChild(b);
  pai.appendChild(d);
}

/* A barra de separadores sai dos paineis que existem nesse momento. */
function fiSeparadores(tabs, paineis, ativo, mudou) {
  clear(tabs);
  var todos = paineis.querySelectorAll('.fi-painel');
  var nomes = [];
  for (var i = 0; i < todos.length; i++) nomes.push(todos[i].dataset.tab);
  if (nomes.indexOf(ativo) < 0) ativo = 'Geral';
  var abrir = function (nome) {
    for (var k = 0; k < todos.length; k++) todos[k].hidden = todos[k].dataset.tab !== nome;
    var bs = tabs.querySelectorAll('.fi-tab');
    for (var m = 0; m < bs.length; m++) {
      var on = bs[m].dataset.tab === nome;
      bs[m].classList.toggle('on', on);
      bs[m].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    mudou(nome);
  };
  nomes.forEach(function (nome) {
    var b = el('button', 'fi-tab', nome);
    b.type = 'button';
    b.dataset.tab = nome;
    b.setAttribute('role', 'tab');
    b.onclick = function () { abrir(nome); };
    tabs.appendChild(b);
  });
  abrir(ativo);
}

function fiCamposDados(box, p, kind, v) {
  clear(box);
  var humano = FI_HUMANO[kind];
  var painel = function (nome) {
    var d = el('div', 'fi-painel');
    d.dataset.tab = nome;
    box.appendChild(d);
    return d;
  };

  if (humano) {
    var ct = painel('Contactos');
    fiPar(ct, peCampo('Telemóvel', fiInput('fiDTel', 'tel', v.phone, '9xx xxx xxx')),
              peCampo('Email', fiInput('fiDEmail', 'email', v.email)));
    ct.appendChild(peCampo('Email do trabalho', fiInput('fiDEmailT', 'email', v.email_trabalho)));
    ct.appendChild(el('p', 'fi-dica', 'Os eventos profissionais da Agenda seguem para aqui como convite.'));
    ct.appendChild(peCampo('Morada', fiInput('fiDMorada', 'text', v.address)));
    ct.appendChild(el('p', 'fi-dica', 'Só se não viver na casa.'));

    var id = painel('Identificação');
    fiPar(id, peCampo('NIF', fiInput('fiDNif', 'text', v.nif, '9 algarismos')),
              peCampo('N.º de utente SNS', fiInput('fiDSns', 'text', v.sns, '9 algarismos')));
    fiPar(id, peCampo('Documento', fiSelect('fiDDocTipo',
                [['', '—'], ['cc', 'Cartão de Cidadão'], ['tr', 'Título de residência']], v.id_doc_tipo)),
              peCampo('Número', fiInput('fiDDocNum', 'text', v.id_doc_numero)));
    fiPar(id, peCampo('Válido até', fiInput('fiDDocVal', 'date', v.id_doc_validade)));
    id.appendChild(el('p', 'fi-dica', 'A validade avisa no Hoje dois meses antes.'));
  }

  var campos = FI_DETALHES[kind] || [];
  var resp = FI_RESPONSAVEL[kind];
  if (campos.length || resp) {
    var tp = painel({ adulto: 'Trabalho', crianca: 'Escola', animal: 'Cuidados' }[kind] || 'Apoio');
    var pares = campos.map(function (f) {
      return peCampo(f[1], fiInput('fiDet_' + f[0], 'text', v['det_' + f[0]], f[2]));
    });
    if (resp) {
      var gente = ((typeof G !== 'undefined' && G.people && G.people.length) ? G.people : (D && D.people) || [])
        .filter(function (x) { return x.id !== p.id && x.kind !== 'animal' && x.kind !== 'crianca'; });
      pares.push(peCampo(resp, fiSelect('fiDResp',
        [['', '—']].concat(gente.map(function (x) { return [String(x.id), x.name]; })), v.responsavel_id)));
    }
    for (var i = 0; i < pares.length; i += 2) fiPar(tp, pares[i], pares[i + 1]);
  }

  if (humano) {
    var em = painel('Emergência');
    fiPar(em, peCampo('Ligar a', fiInput('fiDEmNome', 'text', v.emerg_nome, 'Nome')),
              peCampo('Telefone', fiInput('fiDEmTel', 'tel', v.emerg_tel)));

    var ap = painel('Na app');
    var contas = FI.contas || (FI.dados && FI.dados.contas) || [];
    if (v.conta_email && contas.indexOf(v.conta_email) < 0) contas = contas.concat([v.conta_email]);
    ap.appendChild(peCampo('Conta de acesso', fiSelect('fiDConta',
      [['', '— sem conta —']].concat(contas.map(function (e) { return [e, e]; })), v.conta_email)));
    ap.appendChild(el('p', 'fi-dica', 'O email com que entra no Farol. Só aparecem as contas da página Acessos.'));
  }
}

/* Le o que esta escrito nos campos que existem agora na janela. */
function fiLerDados() {
  var v = {};
  var ler = function (id) { var x = $(id); return x ? x.value.trim() : undefined; };
  var mapa = { birth_on: 'fiDNasc', phone: 'fiDTel', email: 'fiDEmail', email_trabalho: 'fiDEmailT', address: 'fiDMorada',
    nif: 'fiDNif', sns: 'fiDSns', id_doc_tipo: 'fiDDocTipo', id_doc_numero: 'fiDDocNum',
    id_doc_validade: 'fiDDocVal', emerg_nome: 'fiDEmNome', emerg_tel: 'fiDEmTel',
    conta_email: 'fiDConta', responsavel_id: 'fiDResp' };
  Object.keys(mapa).forEach(function (k) { var x = ler(mapa[k]); if (x !== undefined) v[k] = x; });
  Object.keys(FI_DETALHES).forEach(function (t) {
    FI_DETALHES[t].forEach(function (f) { var x = ler('fiDet_' + f[0]); if (x !== undefined) v['det_' + f[0]] = x; });
  });
  return v;
}

/* Quando o servidor recusa, abre o separador onde esta o campo em causa:
   um NIF errado num separador escondido e um erro que ninguem encontra. */
function fiIrParaErro(msg) {
  var alvo = /NIF|utente|documento/i.test(msg) ? 'Identificação'
    : /conta/i.test(msg) ? 'Na app'
    : /nascimento|nome/i.test(msg) ? 'Geral'
    : /email/i.test(msg) ? 'Contactos'
    : /respons/i.test(msg) ? null : null;
  var bs = document.querySelectorAll('#peDlgC .fi-tab');
  for (var i = 0; i < bs.length; i++) {
    if ((alvo && bs[i].dataset.tab === alvo) ||
        (!alvo && /respons/i.test(msg) && ['Escola', 'Apoio'].indexOf(bs[i].dataset.tab) >= 0)) { bs[i].click(); return; }
  }
}

/* Serve os tres sitios de onde se mexe numa pessoa: a ficha da Familia, o
   ecra de dados em Pessoas, e o botao de criar. Sem `p.id` e uma pessoa
   nova; `aoGravar` e o que o ecra que abriu a janela quer fazer a seguir. */
function fiGravar(p, botao, aoGravar) {
  var corpo = {
    name: ($('fiENome').value || '').trim(),
    full_name: ($('fiECompleto').value || '').trim(),
    role: ($('fiEPapel').value || '').trim(),
    kind: $('fiETipo').value,
    note: ($('fiENota').value || '').trim(),
    color: $('fiECor').dataset.cor,
    can_own_tasks: $('fiETarefas').checked,
    active: $('fiEActiva').checked
  };
  if (!corpo.name) { toast('A pessoa tem de ter um nome.'); fiIrParaErro('nome'); return; }

  /* Os dados vao todos; o que nao se aplica ao tipo vai vazio, para nao
     ficar guardado escondido um NIF do Brownie ou uma escola de um adulto. */
  var lidos = fiLerDados();
  var humano = FI_HUMANO[corpo.kind];
  ['birth_on', 'phone', 'email', 'email_trabalho', 'address', 'nif', 'sns', 'id_doc_tipo', 'id_doc_numero',
   'id_doc_validade', 'emerg_nome', 'emerg_tel', 'conta_email', 'responsavel_id'].forEach(function (k) {
    corpo[k] = (k === 'birth_on' || humano || k === 'responsavel_id') && lidos[k] ? lidos[k] : null;
  });
  if (!FI_RESPONSAVEL[corpo.kind]) corpo.responsavel_id = null;
  corpo.detalhes = {};
  (FI_DETALHES[corpo.kind] || []).forEach(function (f) {
    if (lidos['det_' + f[0]]) corpo.detalhes[f[0]] = lidos['det_' + f[0]];
  });
  if (corpo.id_doc_numero && !corpo.id_doc_tipo) {
    toast('Diz que documento é: Cartão de Cidadão ou Título de residência.');
    fiIrParaErro('documento');
    return;
  }

  var foto = PE.fotoNova, fora = PE.fotoFora;
  var nome = corpo.name;
  botao.disabled = true;

  /* Criar leva a fotografia no mesmo pedido, porque ainda nao ha id a quem
     a mandar; corrigir manda-a a seguir, e so se ela mudou. */
  var pedido;
  if (p.id) {
    pedido = apiGestao('/api/pessoas/' + p.id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    }).then(function (d) {
      if (foto) {
        return apiGestao('/api/pessoas/' + p.id + '/avatar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ avatar: foto })
        });
      }
      if (fora) return apiGestao('/api/pessoas/' + p.id + '/avatar', { method: 'DELETE' });
      return d;
    });
  } else {
    if (foto) corpo.avatar = foto;
    pedido = apiGestao('/api/pessoas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });
  }

  pedido.then(function (d) {
    peFecharDlg();
    toast(p.id ? 'Guardado.' : nome + ' entrou na lista.');
    /* A fotografia vai para a cache do browser por um dia. Os cartoes da
       Familia pedem-na sem versao, por isso refresca-se a copia guardada. */
    if (p.id && (foto || fora)) {
      try { fetch('/api/pessoas/' + p.id + '/avatar', { cache: 'reload', credentials: 'same-origin' }).catch(function () {}); }
      catch (e) { /* sem fetch */ }
    }
    /* Tudo o que mostra esta pessoa passa a mostra-la como ficou. */
    if (typeof peGuardar === 'function' && d && d.pessoas) peGuardar(d);
    if (window.loadGestao) loadGestao();
    /* Primeiro o arranque (cartoes da Familia), depois o ecra: o renderAll
       reescreve o subtitulo da pagina e o ecra tem de ficar por cima. */
    var arranque = apiGestao('/api/bootstrap').then(function (b) {
      if (b && b.people && typeof renderAll === 'function') { D = b; renderAll(); }
    }).catch(function () { /* os cartoes actualizam no proximo arranque */ });

    if (typeof aoGravar === 'function') { arranque.then(function () { aoGravar(d); }); return; }
    /* Sem ficha aberta nao ha ficha para reler: a janela pode ter sido aberta
       da lista de Pessoas, onde a lista ja se actualizou acima. */
    if (!p.id || !FI.id) return;
    var aqui = FI.id;
    arranque.then(function () { return apiGestao('/api/pessoas/' + aqui + '/ficha'); })
      .then(function (f) {
        if (FI.id !== aqui) return;
        FI.dados = f;
        FI.contas = f.contas || [];
        var v = document.getElementById('view-pessoa');
        if (v && v.classList.contains('is-active')) fiDesenhar();
      }).catch(function () { /* a ficha antiga fica */ });
  }).catch(function (e) {
    toast(e.message || 'Não foi possível guardar.');
    fiIrParaErro(e.message || '');
  }).then(function () { botao.disabled = false; });
}

/* ---------------- como se chega la ---------------- */
/* Qualquer coisa com data-ficha abre a ficha: a fila de pessoas ao lado do
   titulo da Familia, uma linha de tarefa, um nome numa lista. Assim este
   modulo nao tem de saber quem o chama. */
document.addEventListener('click', function (e) {
  var linha = e.target.closest && e.target.closest('[data-ficha]');
  if (linha) fiAbrir(linha.dataset.ficha);
});

(function esperarApp() {
  if ($('nav') && document.querySelector('.view')) { fiMontar(); return; }
  setTimeout(esperarApp, 400);
})();
