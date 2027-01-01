'use strict';
/* Farol — Obras.
 *
 * O que a pagina de um projeto ganha quando o projeto e uma obra: quem faz
 * cada tarefa na obra (o empreiteiro, o eletricista, o carpinteiro — texto
 * livre, porque nao sao gente da casa), a lista de material, os contactos, a
 * fase e a ordem. E os dois botoes que levam tudo para fora do Farol: o manual
 * em PDF e a apresentacao.
 *
 * Nao desenha pagina nenhuma: o projetos.js chama estas funcoes nos sitios
 * onde elas acrescentam alguma coisa, e sem este ficheiro continua igual.
 *
 * Reaproveita os globais do app.js ($, el, clear, toast, apiGestao,
 * loadGestao) e do projetos.js (PJ, pjEhPrograma, pjRenderPagina, pjAbrir).
 */

var OB = { id: null, det: null };

var OB_ESTADOS = [['por_comprar', 'Por comprar'], ['por_orcamentar', 'Por orçamentar'],
  ['encomendado', 'Encomendado'], ['comprado', 'Comprado'], ['na_obra', 'Na obra'],
  ['por_trazer', 'Por trazer'], ['trazido', 'Trazido'],
  ['por_fazer', 'Por fazer'], ['por_confirmar', 'Por confirmar'], ['feito', 'Feito']];
var OB_PRONTO = ['comprado', 'na_obra', 'trazido', 'feito'];
var OB_PRIO = [['essencial', 'Essencial'], ['importante', 'Importante'], ['pode_esperar', 'Pode esperar']];
/* O que se esta a ver na lista de material: fica enquanto a pagina estiver aberta. */
var OB_VER = { id: null, lista: '', divisao: '', prio: '', falta: true, txt: '', abertas: {} };

var OB_CSS = [
  "#view-projetos .ob-fase{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:2px 0 12px;font-size:.8125rem;color:var(--muted)}",
  "#view-projetos .ob-fase label{display:flex;align-items:center;gap:6px}",
  "#view-projetos .ob-fase input{font:inherit;font-size:.8125rem;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:5px 9px;min-width:150px}",
  "#view-projetos .ob-lin{display:grid;gap:6px;align-items:center;padding:6px 0;border-top:1px solid var(--line-soft)}",
  "#view-projetos .ob-lin.mat{grid-template-columns:minmax(0,2.2fr) minmax(0,1.1fr) minmax(0,1.1fr) minmax(0,1fr) 28px}",
  "#view-projetos .ob-lin.con{grid-template-columns:minmax(0,1.4fr) minmax(0,1.6fr) minmax(0,1.1fr) minmax(0,1.3fr) 28px}",
  "#view-projetos .ob-lin.cab{border-top:0;font-size:.6875rem;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}",
  "#view-projetos .ob-lin input,#view-projetos .ob-lin select{font:inherit;font-size:.8125rem;color:var(--ink);background:transparent;border:1px solid transparent;border-radius:7px;padding:5px 7px;min-width:0;width:100%}",
  "#view-projetos .ob-lin input:hover,#view-projetos .ob-lin select:hover,#view-projetos .ob-lin input:focus,#view-projetos .ob-lin select:focus{border-color:var(--line);background:var(--surface-2)}",
  "#view-projetos .ob-lin .ob-x{border:0;background:none;color:var(--faint);cursor:pointer;font-size:1rem;line-height:1;padding:4px}",
  "#view-projetos .ob-lin .ob-x:hover{color:var(--bad)}",
  "#view-projetos .ob-lin .ob-ro{font-size:.8125rem;color:var(--ink);padding:5px 7px;overflow-wrap:anywhere}",
  "#view-projetos .ob-grupo{font-family:var(--mono);font-size:.6875rem;color:var(--muted);margin:14px 0 2px}",
  "#view-projetos .ob-fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;margin-top:6px}",
  "#view-projetos .ob-foto{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--surface-2);display:flex;flex-direction:column}",
  "#view-projetos .ob-foto a{display:block;background:var(--surface)}",
  "#view-projetos .ob-foto img{display:block;width:100%;height:170px;object-fit:contain}",
  "#view-projetos .ob-foto .ob-leg{display:flex;gap:4px;align-items:center;padding:6px}",
  "#view-projetos .ob-foto input,#view-projetos .ob-foto select{font:inherit;font-size:.75rem;color:var(--ink);background:transparent;border:1px solid transparent;border-radius:6px;padding:4px 5px;min-width:0}",
  "#view-projetos .ob-foto input{flex:1}",
  "#view-projetos .ob-foto input:hover,#view-projetos .ob-foto input:focus,#view-projetos .ob-foto select:hover{border-color:var(--line);background:var(--surface)}",
  "#view-projetos .ob-foto .ob-x{border:0;background:none;color:var(--faint);cursor:pointer;font-size:1rem;padding:2px 6px}",
  "#view-projetos .ob-foto .ob-x:hover{color:var(--bad)}",
  "#view-projetos .ob-largar{margin-top:12px;border:1px dashed var(--line);border-radius:10px;padding:16px;text-align:center;font-size:.8125rem;color:var(--muted);cursor:pointer;background:var(--surface-2)}",
  "#view-projetos .ob-largar.sobre{border-color:var(--ink);color:var(--ink)}",
  "#view-projetos .ob-quem{cursor:pointer;border-bottom:1px dotted var(--faint)}",
  "#view-projetos .ob-exp{display:flex;gap:6px;align-items:center;flex-wrap:wrap}",
  "#view-projetos .ob-exp select{font:inherit;font-size:.75rem;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:6px 8px;max-width:170px}",
  "#view-projetos .ob-listas{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}",
  "#view-projetos .ob-listas button{font:inherit;font-size:.8125rem;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:999px;padding:6px 12px;cursor:pointer}",
  "#view-projetos .ob-listas button.is-active{background:var(--ink);border-color:var(--ink);color:var(--surface)}",
  "#view-projetos .ob-filtros{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px;font-size:.8125rem;color:var(--muted)}",
  "#view-projetos .ob-filtros input[type=search],#view-projetos .ob-filtros select{font:inherit;font-size:.8125rem;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:6px 9px;min-width:0;max-width:190px}",
  "#view-projetos .ob-filtros label{display:flex;align-items:center;gap:6px;cursor:pointer}",
  "#view-projetos .ob-art{border-top:1px solid var(--line-soft);padding:7px 0}",
  "#view-projetos .ob-art-l{display:grid;grid-template-columns:22px minmax(0,1fr) auto auto 26px;gap:8px;align-items:center}",
  "#view-projetos .ob-art-l input[type=checkbox]{width:17px;height:17px;margin:0;cursor:pointer}",
  "#view-projetos .ob-art-n{font:inherit;font-size:.875rem;color:var(--ink);background:none;border:0;padding:3px 0;text-align:left;cursor:pointer;overflow-wrap:anywhere}",
  "#view-projetos .ob-art.pronto .ob-art-n{color:var(--muted);text-decoration:line-through}",
  "#view-projetos .ob-art-s{font-size:.75rem;color:var(--muted);line-height:1.45;margin:1px 34px 2px 30px;overflow-wrap:anywhere}",
  "#view-projetos .ob-prio{font-size:.6875rem;border:1px solid var(--line);border-radius:999px;padding:2px 8px;color:var(--muted);white-space:nowrap}",
  "#view-projetos .ob-prio.essencial{color:var(--bad);border-color:currentColor}",
  "#view-projetos .ob-prio.importante{color:var(--ink);border-color:currentColor}",
  "#view-projetos .ob-est{font-size:.75rem;color:var(--muted);white-space:nowrap}",
  "#view-projetos .ob-x{border:0;background:none;color:var(--faint);cursor:pointer;font-size:1rem;line-height:1;padding:4px}",
  "#view-projetos .ob-det{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:8px 10px;margin:8px 0 8px 30px;padding:10px;background:var(--surface-2);border-radius:10px}",
  "#view-projetos .ob-det label{display:flex;flex-direction:column;gap:3px;font-size:.6875rem;color:var(--muted);min-width:0}",
  "#view-projetos .ob-det label.todo{grid-column:1/-1}",
  "#view-projetos .ob-det input,#view-projetos .ob-det select,#view-projetos .ob-det textarea{font:inherit;font-size:.8125rem;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:7px;padding:6px 8px;width:100%;min-width:0;box-sizing:border-box}",
  "#view-projetos .ob-det textarea{min-height:76px;resize:vertical}",
  "#view-projetos .ob-acoes{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}",
  "@media (max-width:700px){#view-projetos .ob-art-l{grid-template-columns:22px minmax(0,1fr) auto 26px}#view-projetos .ob-est{display:none}#view-projetos .ob-det{margin-left:0}}",
  "@media (max-width:700px){#view-projetos .ob-lin.mat,#view-projetos .ob-lin.con{grid-template-columns:1fr 1fr}}"
].join('\n');

function obEstilo(){
  if ($('obCss')) return;
  var s = document.createElement('style');
  s.id = 'obCss';
  s.textContent = OB_CSS;
  document.head.appendChild(s);
}

function obPedir(url, metodo, corpo){
  return apiGestao(url, {
    method: metodo, headers: { 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
}

/* Le o que as obras acrescentam ao projeto aberto e volta a desenhar a pagina
   com isso. So o projetos.js chama isto, depois de ter o projeto lido. */
function obCarregar(id){
  obEstilo();
  return apiGestao('/api/obras/' + id).then(function(d){
    if (PJ.aberto !== id) return;
    OB.id = id;
    OB.det = d;
    pjRenderPagina();
  }, function(){ /* sem as obras, a pagina do projeto continua a servir */ });
}

function obPronto(){ return OB.det && OB.id === PJ.aberto; }

function obRecarregar(){ return obCarregar(PJ.aberto); }

/* ---- os dois botoes de exportar ---- */
function obResponsaveis(){
  var nomes = [];
  if (!obPronto()) return nomes;
  OB.det.tarefas.forEach(function(t){
    if (t.executor && nomes.indexOf(t.executor) < 0) nomes.push(t.executor);
  });
  return nomes.sort();
}

function obBotoes(top, pr){
  obEstilo();
  var caixa = el('div', 'ob-exp');
  var quem = el('select');
  quem.title = 'O que vai para o ficheiro';
  var tudo = el('option', null, 'Tudo');
  tudo.value = '';
  quem.appendChild(tudo);
  obResponsaveis().forEach(function(n){
    var o = el('option', null, 'Só ' + n);
    o.value = n;
    quem.appendChild(o);
  });
  if (quem.options.length > 1) caixa.appendChild(quem);
  function botao(rotulo, rota){
    var b = el('button', 'btn', rotulo);
    b.type = 'button';
    b.addEventListener('click', function(){
      var url = '/api/obras/' + pr.id + '/' + rota
        + (quem.value ? '?pessoa=' + encodeURIComponent(quem.value) : '');
      toast('A preparar o ficheiro…');
      window.location.href = url;
    });
    caixa.appendChild(b);
  }
  botao('Exportar PDF', 'manual.pdf');
  botao('Criar apresentação', 'apresentacao.pptx');
  top.appendChild(caixa);
}

/* ---- fase e ordem de um projeto ---- */
function obFase(box, pr){
  if (pjEhPrograma(pr)) return;
  obEstilo();
  var d = obPronto() ? OB.det : { fase: '', ordem: '' };
  var lin = el('div', 'ob-fase');
  function campo(rotulo, valor, chave, dica){
    var l = el('label', null, rotulo);
    var i = el('input');
    i.type = 'text';
    i.value = valor || '';
    i.placeholder = dica;
    i.addEventListener('change', function(){
      var c = {};
      c[chave] = i.value.trim();
      obPedir('/api/obras/' + pr.id, 'PATCH', c)
        .then(function(){ if (obPronto()) OB.det[chave] = c[chave]; })
        .catch(function(){ toast('Não deu para gravar.'); });
    });
    l.appendChild(i);
    lin.appendChild(l);
  }
  campo('Fase', d.fase, 'fase', '1.ª fase');
  campo('Ordem', d.ordem, 'ordem', 'quando entra');
  box.appendChild(lin);
}

function obFaseDe(id){
  if (!obPronto()) return null;
  var f = (OB.det.filhos || []).filter(function(x){ return x.id === id; })[0];
  if (!f) return null;
  return [f.fase, f.ordem].filter(Boolean).join(' · ') || null;
}

/* ---- quem faz a tarefa na obra ---- */
function obQuem(m, t){
  if (!obPronto()) return;
  var o = OB.det.tarefas.filter(function(x){ return x.id === t.id; })[0];
  var s = el('span', 'ob-quem');
  s.title = 'Quem faz esta tarefa na obra';
  s.textContent = o && o.executor
    ? 'Na obra: ' + o.executor + (o.intervenientes ? ' · com ' + o.intervenientes : '')
    : 'quem faz?';
  s.addEventListener('click', function(e){
    e.stopPropagation();
    var quem = window.prompt('Responsável na obra (quem faz):', (o && o.executor) || '');
    if (quem === null) return;
    var com = window.prompt('Intervenientes (separados por ponto e vírgula):', (o && o.intervenientes) || '');
    if (com === null) return;
    obPedir('/api/obras/tarefas/' + t.id, 'PATCH', { executor: quem, intervenientes: com })
      .then(obRecarregar)
      .catch(function(){ toast('Não deu para gravar.'); });
  });
  m.appendChild(s);
}

/* ---- os separadores Material e Contactos ---- */
function obAbas(abas){
  var d = obPronto() ? OB.det : { materiais: [], contactos: [], fotos: [] };
  abas.push(['fotos', 'Fotos e plantas', (d.fotos || []).length]);
  abas.push(['material', 'Material', d.materiais.length]);
  abas.push(['contactos', 'Contactos', d.contactos.length]);
}

function obAba(box){
  if (PJ.aba !== 'material' && PJ.aba !== 'contactos' && PJ.aba !== 'fotos') return false;
  obEstilo();
  if (!obPronto()){ box.appendChild(el('p', 'vazio', 'A ler…')); return true; }
  if (PJ.aba === 'fotos'){ obAbaFotos(box); return true; }
  if (PJ.aba === 'material' && !pjEhPrograma(PJ.det.projeto)){ obAbaMaterial(box); return true; }
  if (PJ.aba === 'material') obAbaLista(box, 'materiais', 'mat',
    [['nome', 'Material'], ['quantidade', 'Quantidade'], ['quem', 'Quem indica'], ['estado', 'Estado']],
    'Sem material nesta obra.', '+ Material (Enter para acrescentar)');
  else obAbaLista(box, 'contactos', 'con',
    [['nome', 'Nome'], ['papel', 'Papel'], ['telefone', 'Telefone'], ['email', 'Email']],
    'Sem contactos.', '+ Contacto (Enter para acrescentar)');
  return true;
}

function obLinha(qual, classe, colunas, x, editavel){
  var lin = el('div', 'ob-lin ' + classe);
  colunas.forEach(function(c){
    if (!editavel){
      var ro = el('div', 'ob-ro');
      if (c[0] === 'telefone' && x.telefone){
        var a = el('a', null, x.telefone);
        a.href = 'tel:' + String(x.telefone).replace(/[^+0-9]/g, '');
        ro.appendChild(a);
      } else {
        ro.textContent = c[0] === 'estado'
          ? ((OB_ESTADOS.filter(function(e){ return e[0] === x.estado; })[0] || [])[1] || '')
          : (x[c[0]] || '');
      }
      lin.appendChild(ro);
      return;
    }
    var campo;
    if (c[0] === 'estado'){
      campo = el('select');
      OB_ESTADOS.forEach(function(e){
        var o = el('option', null, e[1]);
        o.value = e[0];
        if (e[0] === x.estado) o.selected = true;
        campo.appendChild(o);
      });
    } else {
      campo = el('input');
      campo.type = c[0] === 'telefone' ? 'tel' : 'text';
      campo.value = x[c[0]] || '';
      campo.placeholder = c[1];
    }
    campo.setAttribute('aria-label', c[1]);
    campo.addEventListener('change', function(){
      var corpo = {};
      corpo[c[0]] = campo.value;
      obPedir('/api/obras/' + qual + '/' + x.id, 'PATCH', corpo)
        .then(function(){ x[c[0]] = campo.value; })
        .catch(function(){ toast('Não deu para gravar.'); });
    });
    lin.appendChild(campo);
  });
  if (editavel){
    var tirar = el('button', 'ob-x', '×');
    tirar.type = 'button';
    tirar.title = 'Tirar';
    tirar.setAttribute('aria-label', 'Tirar ' + (x.nome || ''));
    tirar.addEventListener('click', function(){
      if (!window.confirm('Tirar «' + x.nome + '»?')) return;
      obPedir('/api/obras/' + qual + '/' + x.id, 'DELETE').then(obRecarregar)
        .catch(function(){ toast('Não deu para tirar.'); });
    });
    lin.appendChild(tirar);
  } else {
    lin.appendChild(el('div'));
  }
  return lin;
}

function obAbaLista(box, qual, classe, colunas, vazio, dica){
  var pr = PJ.det.projeto;
  var linhas = OB.det[qual];
  var programa = pjEhPrograma(pr);
  function cabecalho(){
    var cab = el('div', 'ob-lin cab ' + classe);
    colunas.forEach(function(c){ cab.appendChild(el('div', null, c[1])); });
    cab.appendChild(el('div'));
    box.appendChild(cab);
  }
  if (!linhas.length) box.appendChild(el('p', 'vazio', vazio));

  if (qual === 'materiais' && programa){
    /* Num programa o material e o dos projetos dele, agrupado por projeto:
       acrescenta-se dentro de cada projeto. */
    (PJ.det.filhos || []).forEach(function(f){
      var seus = linhas.filter(function(x){ return x.project_id === f.id; });
      if (!seus.length) return;
      var h = el('div', 'ob-grupo', f.name + ' · ' + seus.length);
      h.style.cursor = 'pointer';
      h.addEventListener('click', function(){ PJ.aba = 'material'; pjAbrir(f.id); PJ.aba = 'material'; });
      box.appendChild(h);
      cabecalho();
      seus.forEach(function(x){ box.appendChild(obLinha(qual, classe, colunas, x, false)); });
    });
    box.appendChild(el('p', 'vazio', 'O material entra em cada projeto, não no programa.'));
    return;
  }

  var proprios = linhas.filter(function(x){ return x.project_id === pr.id; });
  var herdados = linhas.filter(function(x){ return x.project_id !== pr.id; });
  if (proprios.length){
    cabecalho();
    proprios.forEach(function(x){ box.appendChild(obLinha(qual, classe, colunas, x, true)); });
  }
  if (herdados.length){
    box.appendChild(el('div', 'ob-grupo', programa ? 'Nos projetos' : 'Do programa'));
    if (!proprios.length) cabecalho();
    herdados.forEach(function(x){ box.appendChild(obLinha(qual, classe, colunas, x, false)); });
  }

  var add = el('input', 'pj-add');
  add.type = 'text';
  add.placeholder = dica;
  add.addEventListener('keydown', function(e){
    if (e.key !== 'Enter') return;
    var nome = add.value.trim();
    if (!nome) return;
    add.value = '';
    obPedir('/api/obras/' + pr.id + '/' + qual, 'POST', { nome: nome })
      .then(obRecarregar)
      .catch(function(){ toast('Não deu para acrescentar.'); });
  });
  box.appendChild(add);
}

/* ---- a lista de material: as obras, as compras e a mudanca ----
 *
 * Cada linha pertence a uma lista («Comprar», «Trazer de…», «Carpinteiro»), a
 * uma divisao e tem uma prioridade. O visto marca-a como tratada, com o estado
 * que essa lista pede: o que se compra fica comprado, o que se traz, trazido. */
function obPar(x){
  var l = String(x.lista || '').toLowerCase();
  if (/^trazer/.test(l) || x.estado === 'por_trazer' || x.estado === 'trazido') return ['por_trazer', 'trazido'];
  if (/carpint|fazer/.test(l) || x.estado === 'por_fazer' || x.estado === 'feito') return ['por_fazer', 'feito'];
  return ['por_comprar', 'comprado'];
}
function obRotulo(lista, v){
  return (lista.filter(function(e){ return e[0] === v; })[0] || [])[1] || '';
}
function obUnicos(linhas, chave){
  var v = [];
  linhas.forEach(function(x){ if (x[chave] && v.indexOf(x[chave]) < 0) v.push(x[chave]); });
  return v;
}

function obAbaMaterial(box){
  var pr = PJ.det.projeto, todas = OB.det.materiais;
  if (OB_VER.id !== pr.id) OB_VER = { id: pr.id, lista: '', divisao: '', prio: '', falta: true, txt: '', abertas: {} };
  var V = OB_VER;
  var listas = obUnicos(todas, 'lista');
  /* Uma lista ou divisao que ja nao existe (a ultima linha saiu) nao pode
     ficar a esconder o resto. */
  if (V.lista && listas.indexOf(V.lista) < 0) V.lista = '';
  if (V.divisao && obUnicos(todas, 'divisao').indexOf(V.divisao) < 0) V.divisao = '';
  function falta(x){ return OB_PRONTO.indexOf(x.estado) < 0; }

  var corpo = el('div');
  function pintar(){
    clear(corpo);
    var t = V.txt.trim().toLowerCase();
    var vistas = todas.filter(function(x){
      return (!V.lista || x.lista === V.lista) && (!V.divisao || x.divisao === V.divisao)
        && (!V.prio || x.prioridade === V.prio) && (!V.falta || falta(x))
        && (!t || [x.nome, x.notas, x.divisao, x.categoria, x.quem].join(' ').toLowerCase().indexOf(t) >= 0);
    });
    if (!vistas.length){
      corpo.appendChild(el('p', 'vazio', todas.length ? 'Nada a mostrar com estes filtros.' : 'Sem material nesta obra.'));
      return;
    }
    var divs = [];
    vistas.forEach(function(x){ var d = x.divisao || ''; if (divs.indexOf(d) < 0) divs.push(d); });
    divs.forEach(function(d){
      var suas = vistas.filter(function(x){ return (x.divisao || '') === d; });
      if (d || divs.length > 1) corpo.appendChild(el('div', 'ob-grupo', (d || 'Sem divisão') + ' · ' + suas.length));
      suas.forEach(function(x){ corpo.appendChild(obArtigo(x, pintar, listas.length > 1 && !V.lista)); });
    });
    var total = 0, sem = 0;
    vistas.forEach(function(x){
      if (x.preco === null || x.preco === undefined || x.preco === ''){ sem += 1; return; }
      var q = parseFloat(String(x.quantidade || '1').replace(',', '.'));
      total += Number(x.preco) * (q > 0 ? q : 1);
    });
    if (total) corpo.appendChild(el('p', 'vazio', 'Total do que está à vista: '
      + total.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' })
      + (sem ? ' · ' + sem + ' sem preço' : '')));
  }

  if (listas.length){
    var chips = el('div', 'ob-listas');
    [''].concat(listas).forEach(function(l){
      var n = todas.filter(function(x){ return (!l || x.lista === l) && falta(x); }).length;
      var b = el('button', V.lista === l ? 'is-active' : '', (l || 'Tudo') + ' · ' + n);
      b.type = 'button';
      b.setAttribute('aria-pressed', V.lista === l ? 'true' : 'false');
      b.title = n + ' por tratar';
      b.addEventListener('click', function(){ V.lista = l; pjRenderPagina(); });
      chips.appendChild(b);
    });
    box.appendChild(chips);
  }
  if (todas.length){
    var f = el('div', 'ob-filtros');
    var p = el('input');
    p.type = 'search';
    p.placeholder = 'Procurar';
    p.value = V.txt;
    p.setAttribute('aria-label', 'Procurar na lista');
    p.addEventListener('input', function(){ V.txt = p.value; pintar(); });
    f.appendChild(p);
    var escolha = function(rotulo, pares, chave){
      if (!pares.length) return;
      var s = el('select');
      s.setAttribute('aria-label', rotulo);
      [['', rotulo + ': todas']].concat(pares).forEach(function(e){
        var o = el('option', null, e[1]);
        o.value = e[0];
        if (e[0] === V[chave]) o.selected = true;
        s.appendChild(o);
      });
      s.addEventListener('change', function(){ V[chave] = s.value; pintar(); });
      f.appendChild(s);
    };
    escolha('Divisão', obUnicos(todas, 'divisao').map(function(d){ return [d, d]; }), 'divisao');
    escolha('Prioridade', OB_PRIO.filter(function(e){
      return todas.some(function(x){ return x.prioridade === e[0]; }); }), 'prio');
    var l = el('label');
    var c = el('input');
    c.type = 'checkbox';
    c.checked = V.falta;
    c.addEventListener('change', function(){ V.falta = c.checked; pintar(); });
    l.appendChild(c);
    l.appendChild(document.createTextNode('Só o que falta'));
    f.appendChild(l);
    box.appendChild(f);
  }
  box.appendChild(corpo);
  pintar();

  var add = el('input', 'pj-add');
  add.type = 'text';
  add.placeholder = '+ Artigo' + (V.lista ? ' em «' + V.lista + '»' : '') + ' (Enter para acrescentar)';
  add.setAttribute('aria-label', 'Acrescentar artigo');
  add.addEventListener('keydown', function(e){
    if (e.key !== 'Enter') return;
    var nome = add.value.trim();
    if (!nome) return;
    add.value = '';
    var x = { nome: nome, lista: V.lista, divisao: V.divisao, prioridade: V.prio };
    x.estado = obPar(x)[0];
    obPedir('/api/obras/' + pr.id + '/materiais', 'POST', x)
      .then(function(r){ V.abertas[r.id] = true; return obRecarregar(); })
      .catch(function(){ toast('Não deu para acrescentar.'); });
  });
  box.appendChild(add);

  var ac = el('div', 'ob-acoes');
  if (todas.length){
    var pdf = el('button', 'btn small', V.lista ? 'PDF de «' + V.lista + '»' : 'PDF da lista');
    pdf.type = 'button';
    pdf.addEventListener('click', function(){
      toast('A preparar o ficheiro…');
      window.location.href = '/api/obras/' + pr.id + '/lista.pdf?lista=' + encodeURIComponent(V.lista)
        + (V.falta ? '&falta=1' : '');
    });
    ac.appendChild(pdf);
  }
  var imp = el('button', 'btn small', 'Importar lista');
  imp.type = 'button';
  imp.title = 'Acrescentar artigos de um ficheiro .json';
  var fic = el('input');
  fic.type = 'file';
  fic.accept = '.json,application/json';
  fic.hidden = true;
  imp.addEventListener('click', function(){ fic.value = ''; fic.click(); });
  fic.addEventListener('change', function(){
    var file = fic.files && fic.files[0];
    if (!file) return;
    file.text().then(function(txt){
      var d;
      try { d = JSON.parse(txt); } catch (e) { throw new Error('O ficheiro não é um JSON válido.'); }
      return obPedir('/api/obras/' + pr.id + '/materiais/importar', 'POST', { materiais: Array.isArray(d) ? d : d.materiais });
    }).then(function(r){
      toast(r.novas + (r.novas === 1 ? ' artigo novo' : ' artigos novos')
        + (r.repetidas ? ', ' + r.repetidas + ' já cá estavam.' : '.'));
      return obRecarregar();
    }).catch(function(e){ toast((e && e.message) || 'Não deu para importar.'); });
  });
  ac.appendChild(imp);
  ac.appendChild(fic);
  box.appendChild(ac);
}

function obArtigo(x, pintar, comLista){
  var V = OB_VER;
  var pronto = OB_PRONTO.indexOf(x.estado) >= 0;
  var art = el('div', 'ob-art' + (pronto ? ' pronto' : ''));
  /* Grava um campo e, se correr mal, volta a mostrar o que la estava. */
  function gravar(chave, valor){
    var corpo = {}, antes = x[chave];
    corpo[chave] = valor;
    x[chave] = valor;
    return obPedir('/api/obras/materiais/' + x.id, 'PATCH', corpo).catch(function(){
      x[chave] = antes;
      toast('Não deu para gravar.');
      pintar();
    });
  }
  var l = el('div', 'ob-art-l');
  var v = el('input');
  v.type = 'checkbox';
  v.checked = pronto;
  v.setAttribute('aria-label', 'Tratado: ' + x.nome);
  v.addEventListener('change', function(){
    gravar('estado', obPar(x)[v.checked ? 1 : 0]).then(pjRenderPagina);
  });
  l.appendChild(v);
  var q = String(x.quantidade || '');
  var n = el('button', 'ob-art-n', x.nome + (q && q !== '1' ? ' (' + q + ')' : ''));
  n.type = 'button';
  n.setAttribute('aria-expanded', V.abertas[x.id] ? 'true' : 'false');
  n.addEventListener('click', function(){ V.abertas[x.id] = !V.abertas[x.id]; pintar(); });
  l.appendChild(n);
  l.appendChild(el('span', 'ob-est', obRotulo(OB_ESTADOS, x.estado)));
  l.appendChild(x.prioridade ? el('span', 'ob-prio ' + x.prioridade, obRotulo(OB_PRIO, x.prioridade)) : el('span'));
  var tirar = el('button', 'ob-x', '×');
  tirar.type = 'button';
  tirar.title = 'Tirar';
  tirar.setAttribute('aria-label', 'Tirar ' + x.nome);
  tirar.addEventListener('click', function(){
    if (!window.confirm('Tirar «' + x.nome + '»?')) return;
    obPedir('/api/obras/materiais/' + x.id, 'DELETE').then(obRecarregar)
      .catch(function(){ toast('Não deu para tirar.'); });
  });
  l.appendChild(tirar);
  art.appendChild(l);
  if (!V.abertas[x.id]){
    var sub = [comLista ? x.lista : '', x.medidas, x.quem, x.notas].filter(Boolean).join(' · ');
    if (sub) art.appendChild(el('div', 'ob-art-s', sub));
    return art;
  }
  var det = el('div', 'ob-det');
  function campo(rotulo, chave, pares, todo){
    var lb = el('label', todo ? 'todo' : '', rotulo);
    var i;
    if (pares && chave !== 'lista' && chave !== 'divisao' && chave !== 'categoria'){
      i = el('select');
      pares.forEach(function(e){
        var o = el('option', null, e[1]);
        o.value = e[0];
        if (e[0] === (x[chave] || '')) o.selected = true;
        i.appendChild(o);
      });
    } else {
      i = el(chave === 'notas' ? 'textarea' : 'input');
      i.value = x[chave] === null || x[chave] === undefined ? ''
        : chave === 'preco' ? String(x[chave]).replace('.', ',') : x[chave];
      /* As listas, as divisoes e as categorias que ja existem aparecem como sugestao. */
      if (pares){
        var dl = el('datalist');
        dl.id = 'obdl-' + chave + '-' + x.id;
        pares.forEach(function(p){ var o = el('option'); o.value = p; dl.appendChild(o); });
        lb.appendChild(dl);
        i.setAttribute('list', dl.id);
      }
    }
    i.addEventListener('change', function(){
      if (chave === 'nome' && !i.value.trim()){ i.value = x.nome; return; }
      gravar(chave, i.value.trim()).then(chave === 'notas' ? null : obRecarregar);
    });
    lb.appendChild(i);
    det.appendChild(lb);
  }
  var t = OB.det.materiais;
  campo('Artigo', 'nome', null, true);
  campo('Lista', 'lista', obUnicos(t, 'lista'));
  campo('Divisão', 'divisao', obUnicos(t, 'divisao'));
  campo('Prioridade', 'prioridade', [['', '—']].concat(OB_PRIO));
  campo('Estado', 'estado', OB_ESTADOS);
  campo('Quantidade', 'quantidade');
  campo('Preço por unidade (€)', 'preco');
  campo('Categoria', 'categoria', obUnicos(t, 'categoria'));
  campo('Medidas', 'medidas');
  campo('Quem indica', 'quem');
  campo('Notas', 'notas', null, true);
  art.appendChild(det);
  return art;
}

/* ---- importar um programa de obras de um ficheiro ---- */
function obImportarBotao(bar){
  var b = el('button', 'btn small', 'Importar obras');
  b.type = 'button';
  b.style.marginLeft = '6px';
  b.title = 'Criar um programa de obras a partir de um ficheiro .json';
  var f = el('input');
  f.type = 'file';
  f.accept = '.json,application/json';
  f.hidden = true;
  b.addEventListener('click', function(){ f.value = ''; f.click(); });
  f.addEventListener('change', function(){
    var file = f.files && f.files[0];
    if (!file) return;
    file.text().then(function(txt){
      var dados;
      try { dados = JSON.parse(txt); } catch (e) { throw new Error('O ficheiro não é um JSON válido.'); }
      var n = (dados.obras || []).length;
      if (!window.confirm('Criar o programa «' + ((dados.programa || {}).name || '?') + '» com ' + n
        + (n === 1 ? ' obra' : ' obras') + '?')) return null;
      return obPedir('/api/obras/importar', 'POST', dados);
    }).then(function(r){
      if (!r) return;
      toast('Programa criado: ' + r.obras + ' obras, ' + r.tarefas + ' tarefas'
        + (r.fotos ? ', ' + r.fotos + ' imagens.' : '.'));
      return loadGestao().then(function(){ pjAbrir(r.id); });
    }).catch(function(e){ toast((e && e.message) || 'Não deu para importar.'); });
  });
  bar.appendChild(b);
  bar.appendChild(f);
}

/* ---- fotos e plantas ---- */
var OB_TIPOS_FOTO = [['foto', 'Foto'], ['planta', 'Planta'], ['simulacao', 'Simulação']];

/* Reduz a imagem no browser antes de a mandar: uma foto de telemovel tem dez
   megas e o manual nao precisa de mais do que 1800 pixeis de lado. */
function obReduzir(file){
  return new Promise(function(ok, mal){
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function(){
      var max = 1800, esc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      var w = Math.round(img.naturalWidth * esc), h = Math.round(img.naturalHeight * esc);
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      ok({ mime: 'image/jpeg', dados: c.toDataURL('image/jpeg', 0.85), largura: w, altura: h });
    };
    img.onerror = function(){ URL.revokeObjectURL(url); mal(new Error('Não deu para ler «' + file.name + '».')); };
    img.src = url;
  });
}

function obMandarFotos(files){
  var lista = Array.prototype.filter.call(files || [], function(f){ return /^image\//.test(f.type); });
  if (!lista.length) return;
  var id = PJ.aberto, feitas = 0;
  toast('A guardar ' + lista.length + (lista.length === 1 ? ' imagem…' : ' imagens…'));
  lista.reduce(function(antes, f){
    return antes.then(function(){ return obReduzir(f); }).then(function(x){
      x.legenda = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      x.tipo = /planta/i.test(f.name) ? 'planta' : 'foto';
      return obPedir('/api/obras/' + id + '/fotos', 'POST', x);
    }).then(function(){ feitas += 1; });
  }, Promise.resolve()).then(function(){
    toast(feitas + (feitas === 1 ? ' imagem guardada.' : ' imagens guardadas.'));
  }, function(e){
    toast((e && e.message) || 'Não deu para guardar todas as imagens.');
  }).then(obRecarregar);
}

function obCartaoFoto(x, editavel){
  var c = el('div', 'ob-foto');
  var a = el('a');
  a.href = '/api/obras/fotos/' + x.id;
  a.target = '_blank';
  a.rel = 'noopener';
  var img = el('img');
  img.src = '/api/obras/fotos/' + x.id;
  img.alt = x.legenda || 'Imagem da obra';
  img.loading = 'lazy';
  a.appendChild(img);
  c.appendChild(a);
  var leg = el('div', 'ob-leg');
  if (!editavel){
    var t = el('div', null, [(OB_TIPOS_FOTO.filter(function(e){ return e[0] === x.tipo; })[0] || [])[1], x.legenda]
      .filter(Boolean).join(': '));
    t.style.cssText = 'font-size:.75rem;color:var(--muted);padding:2px 4px';
    leg.appendChild(t);
    c.appendChild(leg);
    return c;
  }
  var tipo = el('select');
  tipo.setAttribute('aria-label', 'Tipo de imagem');
  OB_TIPOS_FOTO.forEach(function(e){
    var o = el('option', null, e[1]);
    o.value = e[0];
    if (e[0] === x.tipo) o.selected = true;
    tipo.appendChild(o);
  });
  var txt = el('input');
  txt.type = 'text';
  txt.value = x.legenda || '';
  txt.placeholder = 'Legenda';
  txt.setAttribute('aria-label', 'Legenda');
  function gravar(){
    obPedir('/api/obras/fotos/' + x.id, 'PATCH', { legenda: txt.value, tipo: tipo.value })
      .catch(function(){ toast('Não deu para gravar.'); });
  }
  tipo.addEventListener('change', gravar);
  txt.addEventListener('change', gravar);
  var tirar = el('button', 'ob-x', '×');
  tirar.type = 'button';
  tirar.title = 'Apagar a imagem';
  tirar.setAttribute('aria-label', 'Apagar a imagem ' + (x.legenda || ''));
  tirar.addEventListener('click', function(){
    if (!window.confirm('Apagar esta imagem?')) return;
    obPedir('/api/obras/fotos/' + x.id, 'DELETE').then(obRecarregar)
      .catch(function(){ toast('Não deu para apagar.'); });
  });
  leg.appendChild(tipo);
  leg.appendChild(txt);
  leg.appendChild(tirar);
  c.appendChild(leg);
  return c;
}

function obAbaFotos(box){
  var pr = PJ.det.projeto;
  var todas = OB.det.fotos || [];
  var proprias = todas.filter(function(x){ return x.project_id === pr.id; });
  if (!todas.length) box.appendChild(el('p', 'vazio', 'Ainda sem fotos nem plantas.'));
  if (proprias.length){
    var g = el('div', 'ob-fotos');
    proprias.forEach(function(x){ g.appendChild(obCartaoFoto(x, true)); });
    box.appendChild(g);
  }
  /* Num programa veem-se tambem as de cada projeto, agrupadas. */
  (PJ.det.filhos || []).forEach(function(f){
    var suas = todas.filter(function(x){ return x.project_id === f.id; });
    if (!suas.length) return;
    var h = el('div', 'ob-grupo', f.name + ' · ' + suas.length);
    h.style.cursor = 'pointer';
    h.addEventListener('click', function(){ pjAbrir(f.id); });
    box.appendChild(h);
    var gg = el('div', 'ob-fotos');
    suas.forEach(function(x){ gg.appendChild(obCartaoFoto(x, false)); });
    box.appendChild(gg);
  });

  var largar = el('div', 'ob-largar', pjEhPrograma(pr)
    ? 'Arrasta para aqui as plantas e fotos gerais, ou clica para escolher'
    : 'Arrasta para aqui fotos do espaço e plantas, ou clica para escolher');
  largar.setAttribute('role', 'button');
  largar.tabIndex = 0;
  var f = el('input');
  f.type = 'file';
  f.accept = 'image/*';
  f.multiple = true;
  f.hidden = true;
  largar.addEventListener('click', function(){ f.value = ''; f.click(); });
  largar.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); f.click(); } });
  f.addEventListener('change', function(){ obMandarFotos(f.files); });
  largar.addEventListener('dragover', function(e){ e.preventDefault(); largar.classList.add('sobre'); });
  largar.addEventListener('dragleave', function(){ largar.classList.remove('sobre'); });
  largar.addEventListener('drop', function(e){
    e.preventDefault();
    largar.classList.remove('sobre');
    obMandarFotos(e.dataTransfer && e.dataTransfer.files);
  });
  box.appendChild(largar);
  box.appendChild(f);
}
