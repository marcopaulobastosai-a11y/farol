'use strict';
/* Farol — Finanças: Resumo, Movimentos, Orçamentos e Análise.
 * As peças comuns (filtros, janelas, gráficos) estão no financas.js. */

/* ======================= RESUMO ======================= */
function fn_financas_resumo(corpo){
  if (!FN.base.contas.length) { corpo.appendChild(fnSemContas()); return; }
  fnBarraFiltros(corpo, true, [fnBtn('Importar extrato', function(){ fnImportar(); }), fnBtn('+ Movimento', function(){ fnNovoMovimento(); }, 'primary')]);
  fnCarregar(corpo, fnLer('resumo|' + fnQs(fnFiltro()), '/api/financas/resumo?' + fnQs(fnFiltro())), function(d){
    var k = d.kpi;
    /* O mes que ainda vai a meio nao se compara com meses inteiros. */
    var corrente = FN.mes === fnHoje().slice(0, 7);
    var vEnt = corrente ? null : fnVar(k.entradas, k.entradas_media), vDesp = corrente ? null : fnVar(k.despesas, k.despesas_media);
    var sub = function(v, media){ return v != null ? (v >= 0 ? '+' : '') + fnPct(v) + ' vs média 12m' : media != null ? (corrente ? 'até hoje · ' : '') + 'média ' + fnEur0(media) : 'sem histórico'; };
    var kp = h('div', { class: 'fn-kpis' }, [
      fnKpi('Entradas', fnEur(k.entradas), sub(vEnt, k.entradas_media), vEnt != null && vEnt < 0 ? 'fn-warn' : ''),
      fnKpi('Despesas', fnEur(k.despesas), sub(vDesp, k.despesas_media), vDesp != null && vDesp > 5 ? 'fn-warn' : vDesp != null ? 'fn-good' : ''),
      fnKpi('Poupado', fnEur(k.poupado), k.taxa == null ? 'sem entradas' : 'taxa de poupança ' + fnPct(k.taxa), k.poupado < 0 ? 'fn-bad' : ''),
      k.orcado ? h('div', { class: 'fn-kpi' }, [h('span', { class: 'mono' }, 'Orçamento usado'), h('span', { class: 'v' }, fnPct(k.orcamento_pct)),
        h('div', { class: 'fn-acoes' }, [fnBarra(k.orcamento_pct), h('span', { class: 's' }, fnEur0(k.gasto_orcado) + ' / ' + fnEur0(k.orcado))])])
        : fnKpi('Orçamento', '—', 'ainda sem orçamentos'),
      fnKpiLink('Por categorizar', String(k.por_categorizar), k.sugestoes ? 'a IA sugere ' + k.sugestoes + ' →' : 'ver →', function(){ FN.mov.estado = k.sugestoes ? 'sugestoes' : 'categorizar'; FN.mov.sinal = ''; FN.mov.periodo = 'tudo'; fnIr('movimentos'); }),
      fnKpiLink('Por reconciliar', String(k.por_reconciliar), (k.despesas_sem_banco ? k.despesas_sem_banco + ' despesas sem banco · ' : '') + 'ver →', function(){ FN.mov.estado = 'reconciliar'; FN.mov.sinal = ''; FN.mov.periodo = 'tudo'; fnIr('movimentos'); })
    ]);
    corpo.appendChild(kp);

    var l1 = h('div', { class: 'fn-linha' });
    var temSerie = d.serie.some(function(s){ return s.entradas || s.despesas; });
    l1.appendChild(fnCard('Entradas e despesas · 12 meses', h('div', { class: 'fn-leg' }, [h('span', null, [h('i', { style: 'background:var(--fn-in)' }), 'Entradas']), h('span', null, [h('i', { style: 'background:var(--fn-out)' }), 'Despesas'])]),
      [temSerie ? fnGrafPares(d.serie) : fnVazio('Sem movimentos nestes meses.'),
        h('div', { class: 'fn-barra', style: 'gap:24px;margin-top:10px' }, [
          fnMini('Média de despesas', d.ano.media == null ? '—' : fnEur0(d.ano.media) + '/mês'),
          fnMini('Despesas no ano', fnEur0(d.ano.despesas_ytd)),
          fnMini('Projeção do ano', fnEur0(d.ano.projecao)),
          fnMini('Poupança 12 meses', fnEur0(d.ano.poupanca12))])], 'largo'));
    var tl = h('div', { class: 'fn-lista' });
    if (!d.tendencias.length) tl.appendChild(h('p', { class: 'fn-nota' }, 'Nada fora do normal neste mês.'));
    d.tendencias.forEach(function(t){
      var acoes = [];
      if (t.tipo === 'orcado_a_mais') acoes.push(fnBtn('Ajustar para ' + fnEur0(t.sugerido), function(){
        fnApi('/api/financas/orcamentos/' + t.orcamento_id, 'PATCH', { mensal: t.sugerido }).then(function(){ fnAviso('Orçamento ajustado.'); fnMudou(); }, fnErro);
      }, 'small'));
      if (t.categoria_id) acoes.push(fnBtn('Ver', function(){ FN.mov.categoria = String(t.categoria_id); FN.mov.estado = ''; FN.mov.sinal = ''; FN.mov.periodo = 'mes'; fnIr('movimentos'); }, 'small'));
      if (t.representacao) acoes.push(fnBtn('Ver', function(){ FN.mov.estado = 'reembolsar'; FN.mov.categoria = ''; FN.mov.sinal = ''; FN.mov.periodo = 'tudo'; fnIr('movimentos'); }, 'small'));
      tl.appendChild(h('div', { class: 'fn-li' }, [
        h('span', { class: 'fn-pill ' + (t.nivel === 'bad' ? 'bad' : t.nivel === 'warn' ? 'warn' : 'ai') }, t.nivel === 'info' ? '✦' : '!'),
        h('div', { class: 'g' }, [h('b', null, t.titulo), h('small', null, t.texto)]),
        acoes.length ? h('div', { class: 'fn-acoes' }, acoes) : null]));
    });
    l1.appendChild(fnCard('Tendências', d.tendencias.length ? String(d.tendencias.length) : null, [tl]));
    corpo.appendChild(l1);

    var l2 = h('div', { class: 'fn-linha' });
    var max = Math.max.apply(null, d.categorias.map(function(c){ return c.valor; }).concat([1]));
    var lc = h('div', { class: 'fn-lista' });
    if (!d.categorias.length) lc.appendChild(h('p', { class: 'fn-nota' }, 'Sem despesas neste mês.'));
    d.categorias.forEach(function(c){
      var v = fnVar(c.valor, c.media6);
      lc.appendChild(h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, [c.grupo, v != null && Math.abs(v) >= 15 ? h('small', { class: v > 0 ? 'fn-warn' : 'fn-good' }, (v > 0 ? '+' : '') + fnPct(Math.round(v)) + ' vs média 6m') : null]),
        h('div', { style: 'width:120px' }, [fnBarra(c.valor / max * 100, ' ')]), h('span', { class: 'fn-n', style: 'width:96px;text-align:right' }, fnEur(c.valor))]));
    });
    l2.appendChild(fnCard('Despesas por grupo', fnMesCurto(FN.mes), [lc, h('p', { class: 'fn-nota' }, 'Poupanças, PPR e investimentos não contam como despesa: passam para o Património.')]));

    var lo = h('div', { class: 'fn-lista' });
    if (!d.orcamento.length) lo.appendChild(fnVazio('Ainda sem orçamentos.', null, [fnBtn('Criar o primeiro', function(){ fnIr('orcamentos'); }, 'small')]));
    d.orcamento.forEach(function(o){
      lo.appendChild(h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, [o.nome, h('small', null, fnEur(o.gasto) + ' de ' + fnEur(o.mensal))]),
        h('div', { style: 'width:120px' }, [fnBarra(o.pct)]), h('span', { class: 'fn-n ' + (o.pct > 100 ? 'fn-bad' : ''), style: 'width:48px;text-align:right' }, o.pct + '%')]));
    });
    l2.appendChild(fnCard('Orçamento', h('button', { type: 'button', class: 'btn small', onclick: function(){ fnIr('orcamentos'); } }, 'Ver todos'), [lo]));

    l2.appendChild(fnProximos(d.liquidez));
    corpo.appendChild(l2);
  });
}
function fnKpi(rot, v, s, cls){ return h('div', { class: 'fn-kpi' }, [h('span', { class: 'mono' }, rot), h('span', { class: 'v' }, v), h('span', { class: 's ' + (cls || '') }, s)]); }
function fnKpiLink(rot, v, s, fn){ return h('button', { type: 'button', class: 'fn-kpi', onclick: fn }, [h('span', { class: 'mono' }, rot), h('span', { class: 'v' }, v), h('span', { class: 's', style: 'color:var(--accent-ink)' }, s)]); }
function fnMini(rot, v){ return h('div', null, [h('div', { class: 'mono' }, rot), h('div', { class: 'fn-n', style: 'font-size:1rem' }, v)]); }
function fnIr(aba){ FN.aba.financas = aba; fnGuardar(); fnRender('financas'); window.scrollTo({ top: 0, behavior: 'smooth' }); }

/* Os pagamentos por fazer nos próximos 30 dias, das Tarefas. */
function fnProximos(liquidez){
  var hoje = fnHoje(), lim = new Date(); lim.setDate(lim.getDate() + 30);
  var limIso = lim.toISOString().slice(0, 10);
  var ts = ((window.G && G.tasks) || []).filter(function(t){
    return t.tipo === 'pagamento' && t.status !== 'concluida' && t.status !== 'cancelada' && t.due_on && t.due_on.slice(0, 10) <= limIso && !t.paid_on;
  }).sort(function(a, b){ return a.due_on < b.due_on ? -1 : 1; });
  var l = h('div', { class: 'fn-lista' });
  var total = 0;
  if (!ts.length) l.appendChild(h('p', { class: 'fn-nota' }, 'Nenhum pagamento com prazo nos próximos 30 dias.'));
  ts.slice(0, 8).forEach(function(t){
    var v = t.amount != null ? Number(t.amount) : null; if (v) total += v;
    var atraso = t.due_on.slice(0, 10) < hoje;
    l.appendChild(h('div', { class: 'fn-li' }, [h('span', { class: 'fn-n ' + (atraso ? 'fn-bad' : 'fn-muted'), style: 'width:52px;font-size:.75rem' }, fnData(t.due_on.slice(0, 10))),
      h('div', { class: 'g' }, [t.title, t.payee ? h('small', null, t.payee) : null]), h('span', { class: 'fn-n' }, v == null ? '—' : fnEur(-v))]));
  });
  var corpo = [l];
  if (liquidez != null) corpo.push(h('div', { class: 'fn-caixa', style: 'flex-direction:row;justify-content:space-between;flex-wrap:wrap' },
    [h('span', { class: 'fn-muted' }, 'Contas à ordem depois destes pagamentos'), h('b', { class: 'fn-n ' + (liquidez - total < 0 ? 'fn-bad' : '') }, fnEur(liquidez - total))]));
  return fnCard('Próximos 30 dias', 'das Tarefas', corpo);
}

function fnSemContas(){
  return fnCard('Começar', null, [fnVazio('Ainda não há contas.',
    'Cria as tuas contas (à ordem, cartões, poupança, das empresas) e importa o extrato de cada uma — CSV, OFX ou PDF. A partir daí o Farol categoriza, compara com os orçamentos e mostra as tendências.',
    [fnBtn('+ Conta', function(){ fnContaJanela(); }, 'primary')])]);
}

/* ======================= MOVIMENTOS ======================= */
function fnPeriodoMov(){
  var p = FN.mov.periodo;
  if (p === 'mes') return { de: FN.mes + '-01', ate: fnFimMes(FN.mes) };
  if (p === 'm3') return { de: fnSomaMes(FN.mes, -2) + '-01', ate: fnFimMes(FN.mes) };
  if (p === 'm12') return { de: fnSomaMes(FN.mes, -11) + '-01', ate: fnFimMes(FN.mes) };
  /* Entre duas datas à escolha. Com só uma posta, vale como «desde» ou «até». */
  if (p === 'datas') return { de: FN.mov.de || '', ate: FN.mov.ate || '' };
  return { de: '', ate: '' };
}
function fn_financas_movimentos(corpo){
  if (!FN.base.contas.length) { corpo.appendChild(fnSemContas()); return; }

  /* Os filtros mudam só a lista: a barra fica, a lista recarrega por baixo
     (sem «A ler…» a tapar o ecrã e sem saltar para o topo). */
  var zona = h('div', { class: 'fn-movzona' });
  /* A procura vai para a barra de cima, a seguir as areas, e nao se redesenha
     com os filtros: assim nao se perde o cursor a meio de escrever. */
  var qi = h('input', { class: 'fn-sel', type: 'search', placeholder: 'Procurar nome, descrição ou valor', value: FN.mov.q, 'aria-label': 'Procurar',
    style: 'flex:1 1 200px;min-width:160px;max-width:320px' });
  var tmr = null;
  qi.addEventListener('input', function(){ clearTimeout(tmr); tmr = setTimeout(function(){ if (FN.mov.q !== qi.value.trim()) { FN.mov.q = qi.value.trim(); FN.mov.sel = {}; FN.mov.mostrar = 0; fnMovLista(zona); } }, 350); });
  /* As duas linhas de filtros ficam juntas numa caixa só, para poderem ficar
     presas por baixo dos separadores quando a página ainda rola.
     Arrumam-se pela forma: em cima os que são pastilhas (âmbito, contas,
     estado, entradas/saídas), em baixo as caixas quadradas (área, procura,
     categoria, período e as datas). Assim lê-se cada linha de enfiada. */
  var presa = h('div', { class: 'fn-presa' });
  var mudar = function(){ FN.mov.so = ''; FN.mov.sel = {}; FN.mov.mostrar = 0; desenharFiltros(); fnMovLista(zona); };
  var f1 = h('div', { class: 'fn-barra' });
  var f = h('div', { class: 'fn-barra' });
  presa.appendChild(f1); presa.appendChild(f);
  var desenharFiltros = function(){
    clear(f1); clear(f);
    /* Duas linhas no máximo. Em cima os filtros que escolhem (todos caixas
       de escolha, compactas, realçadas quando não estão no «todos»); em baixo
       a procura, o tempo, as sugestões e os botões. */
    var caixa = function(rotulo, opcoes, valor, mudou){
      var s = h('select', { class: 'fn-sel fn-selc' + (valor ? ' on' : ''), 'aria-label': rotulo, title: rotulo });
      opcoes.forEach(function(o){ s.appendChild(h('option', { value: o[0] }, o[1])); });
      s.value = valor || '';
      s.addEventListener('change', function(){ mudou(s.value); });
      return s;
    };
    f1.appendChild(caixa('Âmbito', [['','Pessoal e profissional'],['pessoal','Pessoal'],['profissional','Profissional'],['investimentos','Investimentos']], FN.ambito === 'tudo' ? '' : FN.ambito,
      function(v){ FN.ambito = v || 'tudo'; FN.cache = {};
        FN.mov.conta = String(FN.mov.conta || '').split(',').filter(Boolean).filter(function(id){ var c = fnConta(Number(id)); return c && fnContaNoAmbito(c); }).join(',');
        fnGuardar(); fnRender(); }));
    f1.appendChild(fnSelMeninas());
    /* Credito ou debito: outra pergunta que a do estado, pode-se ver «por
       categorizar» so das saidas. */
    f1.appendChild(caixa('Entradas ou saídas', [['','Entradas e saídas'],['credito','Só entradas'],['debito','Só saídas']], FN.mov.sinal, function(v){ FN.mov.sinal = v; mudar(); }));
    f1.appendChild(caixa('Estado', [['','Todos os estados'],['categorizar','Por categorizar'],['sugestoes','Sugestões da IA'],['reconciliar','Por reconciliar'],['semdespesa','Sem despesa'],['reembolsos','Reembolsos'],['divididos','Divididos'],['reembolsar','Por reembolsar'],['repetidos','Repetidos']],
      FN.mov.estado, function(v){ FN.mov.estado = v; mudar(); }));
    /* As contas: é por onde se começa a estreitar a lista. */
    f1.appendChild(fnFiltroContas(mudar));
    var sa = fnSelArea(); sa.classList.add('fn-selc'); if (FN.area) sa.classList.add('on');
    f1.appendChild(sa);
    var sc = fnSelCategorias(FN.mov.categoria, 'Todas as categorias'); sc.setAttribute('aria-label', 'Categoria'); sc.classList.add('fn-selc'); if (FN.mov.categoria) sc.classList.add('on');
    sc.insertBefore(h('option', { value: 'nenhuma' }, 'Sem categoria'), sc.children[1] || null);
    if (FN.mov.categoria) sc.value = FN.mov.categoria;
    sc.addEventListener('change', function(){ FN.mov.categoria = sc.value; mudar(); });
    f1.appendChild(sc);
    /* Credor ou devedor: tudo o que liga o movimento a uma conta corrente — a
       parte numa conta dividida, o acerto que a saldou, ou a empresa de uma
       despesa de representação. É por aqui que se vê tudo o que é do CA. */
    var scc = h('select', { class: 'fn-sel fn-selc' + (FN.mov.cc ? ' on' : ''), 'aria-label': 'Credor ou devedor', title: 'Credor ou devedor' }, [h('option', { value: '' }, 'Com quem — todos')]);
    scc.value = FN.mov.cc || '';
    scc.addEventListener('change', function(){ FN.mov.cc = scc.value; mudar(); });
    /* ---- em baixo: a procura, com quem, o tempo, as sugestões e os botões ---- */
    f.appendChild(qi);
    f.appendChild(scc);
    fnCcNomes().then(function(ns){
      if (!scc.isConnected) return;
      var emp = ns.filter(function(x){ return x.empresa; }), pes = ns.filter(function(x){ return !x.empresa; });
      var junta = function(rot, lista){
        if (!lista.length) return;
        var g = h('optgroup', { label: rot });
        lista.forEach(function(x){ g.appendChild(h('option', { value: String(x.id) }, x.nome)); });
        scc.appendChild(g);
      };
      junta('Empresas', emp); junta('Pessoas', pes);
      scc.value = FN.mov.cc || '';
    });
    /* O tempo fica todo junto: o mês a que se está, depois o período e, sendo
       «Entre datas», as duas pontas. */
    if (!fnSemMes(FN.mov.periodo)) f.appendChild(fnPassoMes());
    var sp = h('select', { class: 'fn-sel', 'aria-label': 'Período' });
    [['mes','O mês'],['m3','3 meses'],['m12','12 meses'],['datas','Entre datas…'],['tudo','Tudo']].forEach(function(o){ sp.appendChild(h('option', { value: o[0] }, o[1])); });
    /* «Tudo» e «Entre datas» escondem o mês na barra de cima: aí redesenha-se tudo. */
    sp.value = FN.mov.periodo; sp.addEventListener('change', function(){ var antes = FN.mov.periodo; FN.mov.periodo = sp.value; FN.mov.sel = {}; FN.mov.mostrar = 0;
      if (fnSemMes(antes) !== fnSemMes(sp.value)) fnRender('financas'); else mudar(); });
    f.appendChild(sp);
    if (FN.mov.periodo === 'datas'){
      /* Uma data só também serve: a de início vale como «desde», a de fim como «até». */
      var mudouData = null;
      var pordata = function(qual, inp){
        return function(){ clearTimeout(mudouData); mudouData = setTimeout(function(){
          if (FN.mov[qual] === inp.value) return;
          FN.mov[qual] = inp.value; FN.mov.sel = {}; FN.mov.mostrar = 0; fnMovLista(zona); }, 250); };
      };
      var d1 = h('input', { class: 'fn-sel', type: 'date', value: FN.mov.de || '', 'aria-label': 'De', title: 'De' });
      var d2 = h('input', { class: 'fn-sel', type: 'date', value: FN.mov.ate || '', 'aria-label': 'Até', title: 'Até' });
      d1.addEventListener('change', pordata('de', d1));
      d2.addEventListener('change', pordata('ate', d2));
      f.appendChild(h('span', { class: 'fn-datas' }, [h('span', { class: 'fn-muted' }, 'de'), d1, h('span', { class: 'fn-muted' }, 'a'), d2,
        fnBtn('×', function(){ FN.mov.de = ''; FN.mov.ate = ''; mudar(); }, 'small')]));
    }
    /* Acabado de criar: a lista fica só com ele, e esta pastilha é a porta
       de saída — os outros filtros ficam como estavam, à espera. */
    if (FN.mov.so) f.appendChild(h('span', { class: 'fn-pill', style: 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px' }, [
      'Só o movimento que criaste',
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Ver todos outra vez', style: 'padding:0 6px;min-height:0', onclick: function(){ FN.mov.so = ''; mudar(); } }, '×')]));
    if (FN.mov.pessoa) f.appendChild(h('span', { class: 'fn-pill tr', style: 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px' }, [
      'Pessoa: ' + (fnPessoaNome(FN.mov.pessoa) || FN.mov.pessoa),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Tirar o filtro da pessoa', style: 'padding:0 6px;min-height:0', onclick: function(){ FN.mov.pessoa = ''; mudar(); } }, '×')]));
    if (FN.mov.evento) f.appendChild(h('span', { class: 'fn-pill tr', style: 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px' }, [
      'Evento: ' + (FN.mov.eventoNome || FN.mov.evento),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Tirar o filtro do evento', style: 'padding:0 6px;min-height:0', onclick: function(){ FN.mov.evento = ''; FN.mov.eventoNome = ''; mudar(); } }, '×')]));
    if (FN.mov.projeto) f.appendChild(h('span', { class: 'fn-pill tr', style: 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px' }, [
      'Projeto: ' + (fnProjetoNome(FN.mov.projeto) || FN.mov.projeto),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Tirar o filtro do projeto', style: 'padding:0 6px;min-height:0', onclick: function(){ FN.mov.projeto = ''; mudar(); } }, '×')]));
    f.appendChild(h('span', { class: 'fn-esp' }));
    /* Todas as sugestões (IA, reembolsos, entre contas, tarefas) num botão
       só, que abre a janela para aceitar ou recusar uma a uma. */
    FN.sugBtn = h('button', { type: 'button', class: 'btn fn-sugbtn', style: 'display:none', onclick: function(){ fnSugestoesJanela(); } });
    f.appendChild(FN.sugBtn);
    fnSugPintar();
    f.appendChild(fnBtn('Reembolso CA', function(){ fnReembolsoCAJanela(); }));
    f.appendChild(fnBtn('Importar', function(){ fnImportar(); }));
    f.appendChild(fnBtn('+ Movimento', function(){ fnNovoMovimento(); }, 'primary'));
  };
  desenharFiltros();
  corpo.appendChild(presa);
  corpo.appendChild(zona);
  fnMovLista(zona);
}

/* Congelar painéis, como no Excel: em vez de ser a página a rolar (e levar
   consigo o título, os separadores e os filtros), é o quadro que rola por
   dentro, com a linha dos títulos presa ao topo. A altura do quadro é o que
   sobra do ecrã, e volta a acertar-se quando a janela muda de tamanho ou
   quando a barra dos escolhidos aparece e empurra o quadro para baixo.
   Em ecrãs estreitos não se congela nada: lá vale mais rolar a página. */
var FN_CONGELA_MIN = 980;
function fnCongelar(caixa, acima){
  if (FN.congela && FN.congela.obs) FN.congela.obs.disconnect();
  if (FN.congela && FN.congela.janela) window.removeEventListener('resize', FN.congela.janela);
  FN.congela = null;
  if (!caixa) return;

  /* Mede-se sempre por cima e por baixo do quadro, nunca pelo proprio quadro:
     assim o observador nao se dispara a si mesmo e nao ha salto no ecra. */
  var acertar = function(){
    if (!caixa.isConnected) return;
    if (window.innerWidth < FN_CONGELA_MIN) { caixa.style.maxHeight = ''; caixa.classList.remove('fn-congela'); fnTopos(); return; }
    caixa.classList.add('fn-congela');
    var topo = caixa.getBoundingClientRect().top + window.scrollY;
    /* O que fica por baixo do quadro: o «mostrar mais», a linha dos totais, o
       resto do cartao e a margem do fim da pagina. */
    var baixo = 0;
    for (var n = caixa.nextSibling; n; n = n.nextSibling) if (n.nodeType === 1) baixo += n.getBoundingClientRect().height;
    var cartao = caixa.parentNode, principal = document.querySelector('main');
    if (cartao) baixo += parseFloat(getComputedStyle(cartao).paddingBottom) || 0;
    if (principal) baixo += parseFloat(getComputedStyle(principal).paddingBottom) || 0;
    var alt = Math.max(240, Math.round(window.innerHeight - topo - baixo - 4));
    if (caixa.style.maxHeight !== alt + 'px') caixa.style.maxHeight = alt + 'px';
    fnTopos();
  };

  var janela = function(){ acertar(); };
  window.addEventListener('resize', janela);
  var obs = null;
  /* A barra dos escolhidos nasce e morre acima do quadro, e os avisos (pares,
     tarefas, reembolsos) chegam do servidor depois de o quadro ja estar posto:
     em qualquer dos casos o quadro desce ou sobe e a altura tem de acertar. */
  if (window.ResizeObserver){
    obs = new ResizeObserver(acertar);
    var zona = caixa.parentNode && caixa.parentNode.parentNode;
    [acima, zona].forEach(function(x){ if (x) obs.observe(x); });
  }
  FN.congela = { caixa: caixa, obs: obs, janela: janela, acertar: acertar };
  acertar();
  /* Os avisos chegam do servidor logo a seguir e empurram o quadro: mede-se
     outra vez quando o ecrã assentar. */
  if (window.requestAnimationFrame) requestAnimationFrame(acertar);
  setTimeout(acertar, 500);
}

/* Diz aos separadores e aos filtros a que altura se hão-de prender: por baixo
   da barra do título, que já é pegajosa, e uns dos outros. */
function fnTopos(){
  var sec = document.getElementById('view-financas');
  if (!sec) return;
  var largo = window.innerWidth >= FN_CONGELA_MIN;
  sec.classList.toggle('fn-presas', largo);
  if (!largo) return;
  var topbar = document.querySelector('main > .topbar');
  var abas = document.getElementById('fnt-financas');
  var hT = topbar ? Math.round(topbar.getBoundingClientRect().height) : 0;
  var hA = abas ? Math.round(abas.getBoundingClientRect().height) : 0;
  var r = document.documentElement.style;
  r.setProperty('--fn-abas-topo', hT + 'px');
  r.setProperty('--fn-presa-topo', (hT + hA) + 'px');
}

/* A lista de movimentos, aos bocados de 200 pedidos ao servidor. Guarda-se
   por filtro (FN.cache, que se limpa quando algo muda) com as páginas já
   lidas; entretanto mostra-se a última lista com estes filtros, esbatida, e
   troca-se quando chegar a nova. Os totais e os avisos vêm do servidor e
   contam a lista toda, não só o que está à vista. */
var FN_MOV_PAG = 200;
function fnMovQs(){
  var per = fnPeriodoMov();
  return fnQs({ id: FN.mov.so || '', estado: FN.mov.estado, sinal: FN.mov.sinal || '', cc_pessoa: FN.mov.cc || '', conta: FN.mov.conta, categoria: FN.mov.categoria, projeto: FN.mov.projeto || '', evento: FN.mov.evento || '', pessoa: FN.mov.pessoa || '', q: FN.mov.q, de: per.de, ate: per.ate, ambito: FN.ambito, meninas: FN.meninas || 'incluir', area: FN.area });
}
/* A lista dos projetos, para pôr um movimento num (o casamento, a casa nova).
   Os programas ficam de fora: guardam projetos, não movimentos. */
function fnProjetos(){
  return ((window.G && G.projects) || []).filter(function(p){ return p.tipo !== 'programa'; });
}
/* As pessoas do agregado (e o Brownie), para dizer de quem é um movimento. */
function fnPessoas(){ return ((window.G && G.people) || []).filter(function(p){ return p.active !== false; }); }
function fnPessoaNome(id){ var p = fnPessoas().filter(function(x){ return x.id === Number(id); })[0]; return p ? p.name : ''; }
function fnSelPessoas(valor, vazio){
  var s = h('select', { class: 'fn-sel' }, [h('option', { value: '' }, vazio || '— ninguém em especial —')].concat(fnPessoas().map(function(p){ return h('option', { value: p.id }, p.name); })));
  if (valor) s.value = String(valor);
  return s;
}
function fnProjetoNome(id){ var p = fnProjetos().filter(function(x){ return x.id === Number(id); })[0]; return p ? p.name : ''; }
function fnSelProjetos(valor, vazio){
  var s = h('select', { class: 'fn-sel' }, [h('option', { value: '' }, vazio || '— sem projeto —')]);
  var ps = fnProjetos();
  var abertos = ps.filter(function(p){ return p.status !== 'concluido' && p.status !== 'cancelado'; });
  var fechados = ps.filter(function(p){ return abertos.indexOf(p) < 0; });
  abertos.forEach(function(p){ s.appendChild(h('option', { value: p.id }, p.name)); });
  if (fechados.length) s.appendChild(h('optgroup', { label: 'Fechados' }, fechados.map(function(p){ return h('option', { value: p.id }, p.name); })));
  if (valor) s.value = String(valor);
  return s;
}
/* Os eventos da Agenda que juntam despesas e receitas (marcados no evento).
   A lista lê-se uma vez; a caixa enche-se quando chegar. */
function fnSelEventos(valor, vazio){
  var s = h('select', { class: 'fn-sel' }, [h('option', { value: '' }, vazio || '— sem evento —')]);
  var encher = function(evs){
    var hoje = fnHoje();
    var vivos = evs.filter(function(e){ return e.financas || String(e.id) === String(valor); });
    var prox = vivos.filter(function(e){ return (e.ends_on || e.day) >= hoje; }), pass = vivos.filter(function(e){ return (e.ends_on || e.day) < hoje; });
    var op = function(e){ return h('option', { value: e.id }, e.title + ' · ' + fnData(e.day)); };
    if (prox.length) s.appendChild(h('optgroup', { label: 'A chegar' }, prox.map(op)));
    if (pass.length) s.appendChild(h('optgroup', { label: 'Já passaram' }, pass.map(op)));
    if (!vivos.length) s.appendChild(h('option', { value: '', disabled: true }, 'Nenhum evento marcado — na Agenda, abre o evento e marca «Juntar despesas e receitas»'));
    if (valor) s.value = String(valor);
  };
  apiGestao('/api/financas/eventos').then(function(r){ encher(r.eventos || []); }, function(){});
  return s;
}
function fnMovLista(zona){
  var qs = fnMovQs();
  var chave = 'mov:' + qs;
  FN.movPedido = qs;
  var pronto = FN.cache[chave];
  if (pronto) { fnMovDesenhar(zona, pronto, qs); return; }
  var velho = FN.movUlt && FN.movUlt.qs === qs ? FN.movUlt.d : null;
  if (velho) fnMovDesenhar(zona, velho, qs);
  if (zona.firstChild) zona.classList.add('fn-aler');
  else zona.appendChild(h('p', { class: 'fn-nota' }, 'A ler…'));
  /* Pede pelo menos tantas linhas como as que estavam à vista. */
  var quantas = Math.max(FN_MOV_PAG, FN.mov.mostrar || 0);
  apiGestao('/api/financas/movimentos?' + qs + '&desde=0&limite=' + quantas).then(function(d){
    FN.cache[chave] = d;
    if (FN.movPedido !== qs || !zona.isConnected) return;
    FN.movUlt = { qs: qs, d: d };
    zona.classList.remove('fn-aler');
    fnMovDesenhar(zona, d, qs);
  }, function(e){
    if (FN.movPedido !== qs) return;
    zona.classList.remove('fn-aler'); clear(zona);
    zona.appendChild(fnVazio('Não foi possível ler.', e.message, [fnBtn('Tentar outra vez', fnMudou)]));
  });
}
function fnMovDesenhar(zona, d, qs){
  fnLoteFechar();
  clear(zona);
  var ms = d.movimentos;
  var todosIds = d.todos || ms.map(function(m){ return [m.id, m.valor]; });
  var rs = d.resumo || {};
  /* As sugestões já não ocupam a lista: contam-se no botão «✦ Sugestões»
     da barra, que abre a janela delas. */
  var desenharAvisos = function(){
    var velho = FN.sug || {};
    FN.sug = { cat: rs.sugestoes || [], conf: rs.confianca, reemb: rs.reembolsos || 0, qs: qs, pares: velho.pares, tarefas: velho.tarefas };
    fnSugPintar();
  };
  desenharAvisos();
  fnSugContar();
  var cartao = h('div', { class: 'card', style: 'padding:6px 10px' });
  zona.appendChild(cartao);
  if (!ms.length) { fnCongelar(null); cartao.appendChild(fnVazio('Nenhum movimento com estes filtros.', (FN.mov.estado || FN.mov.sinal) ? 'Experimenta «Todos» ou outro período.' : null)); return; }
  /* A barra do lote redesenha-se sozinha quando se marca uma linha. */
  var lote = h('div');
  cartao.appendChild(lote);
  var todos = h('input', { type: 'checkbox', 'aria-label': 'Escolher todos' });
  var tb = h('tbody');
  /* Os escolhidos, com o movimento inteiro quando ele esta a vista (a folha
     da partilha e a da tarefa precisam da descricao e da data, nao so do id). */
  var porId = {};
  var guardarLidos = function(lista){ (lista || []).forEach(function(m){ porId[m.id] = m; }); };
  guardarLidos(ms);
  var escolhidos = function(){
    return todosIds.map(function(x){ return porId[x[0]] || { id: x[0], valor: x[1] }; });
  };
  var limparSel = function(){
    FN.mov.sel = {};
    Array.prototype.forEach.call(tb.querySelectorAll('input[type=checkbox]'), function(c){ c.checked = false; });
    Array.prototype.forEach.call(tb.querySelectorAll('tr'), function(r){ r.classList.remove('fn-sel'); });
    desenharLote();
  };
  var desenharLote = function(){
    clear(lote);
    var selN = Object.keys(FN.mov.sel).filter(function(k){ return FN.mov.sel[k]; });
    todos.checked = selN.length > 0 && selN.length === todosIds.length;
    if (!selN.length) { fnLoteFechar(); return; }
    lote.appendChild(fnBarraLote(selN, escolhidos(), limparSel));
    /* Escolher uma linha abre a folha; escolher mais so lhe muda a conta. */
    fnLoteFolha(selN, escolhidos(), limparSel);
  };
  todos.addEventListener('change', function(){
    FN.mov.sel = {}; if (todos.checked) todosIds.forEach(function(x){ FN.mov.sel[x[0]] = true; });
    Array.prototype.forEach.call(tb.querySelectorAll('input[type=checkbox]'), function(c){ c.checked = todos.checked; });
    Array.prototype.forEach.call(tb.querySelectorAll('tr'), function(r){ r.classList.toggle('fn-sel', todos.checked); });
    desenharLote();
  });
  /* O que está à vista fica registado, para se poder trocar uma linha só. */
  FN.movVista = { d: d, qs: qs, tb: tb, aoMarcar: desenharLote, avisos: desenharAvisos };
  var maisZona = h('div', { class: 'fn-acoes', style: 'justify-content:center;padding:8px' });
  var acrescentar = function(lista){
    var frag = document.createDocumentFragment();
    guardarLidos(lista);
    lista.forEach(function(m){ frag.appendChild(fnLinhaMov(m, desenharLote)); });
    tb.appendChild(frag);
    FN.mov.mostrar = d.movimentos.length;
    desenharMais();
  };
  var desenharMais = function(){
    clear(maisZona);
    var falta = (d.total || ms.length) - d.movimentos.length;
    if (falta <= 0) return;
    maisZona.appendChild(h('span', { class: 'fn-nota' }, 'A mostrar ' + d.movimentos.length + ' de ' + d.total + '.'));
    var pedir = function(n, botao){
      if (botao) botao.disabled = true;
      apiGestao('/api/financas/movimentos?' + qs + '&desde=' + d.movimentos.length + '&limite=' + n).then(function(p){
        d.movimentos = d.movimentos.concat(p.movimentos);
        acrescentar(p.movimentos);
      }, function(e){ if (botao) botao.disabled = false; fnErro(e); });
    };
    var b1 = fnBtn('Mostrar mais ' + Math.min(300, falta), function(){ pedir(300, b1); }, 'small');
    var b2 = fnBtn('Mostrar todos', function(){ pedir(falta, b2); }, 'small');
    maisZona.appendChild(b1); maisZona.appendChild(b2);
  };
  var caixa = h('div', { class: 'fn-scroll' }, [h('table', { class: 'fn-tab fn-movtab', style: 'min-width:1230px' }, [
    h('colgroup', null, [h('col', { style: 'width:30px' }), h('col', { style: 'width:62px' }), h('col', { style: 'width:200px' }), h('col'), h('col', { style: 'width:118px' }), h('col', { style: 'width:104px' }), h('col', { style: 'width:240px' }), h('col', { style: 'width:120px' }), h('col', { style: 'width:140px' }), h('col', { style: 'width:160px' })]),
    h('thead', null, [h('tr', null, [h('th', null, [todos]), h('th', null, 'Data'), h('th', null, 'Conta'), h('th', null, 'Descrição'), h('th', { class: 'r' }, 'Valor'), h('th', { class: 'r' }, 'Saldo'), h('th', null, 'Categoria'), h('th', null, 'Área'), h('th', null, 'De quem'), h('th', null, 'Ligado a')])]),
    tb])]);
  cartao.appendChild(caixa);
  cartao.appendChild(maisZona);
  acrescentar(ms);
  desenharLote();
  var total = d.total != null ? d.total : ms.length;
  cartao.appendChild(h('p', { class: 'fn-nota', style: 'padding:8px' }, total + ' movimentos · entradas ' + fnEur(rs.entradas != null ? rs.entradas : 0) +
    ' · saídas ' + fnEur(rs.saidas != null ? rs.saidas : 0) + ' · saldo ' + fnEur(rs.saldo != null ? rs.saldo : 0, true)));
  /* Só agora, com o «mostrar mais» e a linha dos totais já no sítio: é por
     eles que se mede o que tem de sobrar por baixo do quadro. */
  fnCongelar(caixa, lote);
}

/* Depois de gravar um movimento, troca-se só a linha dele: lê-se esse
   movimento e acerta-se o aviso das sugestões. As outras listas guardadas
   deixam de valer (podiam ter este movimento com a categoria velha). */
/* Repoe o verde em todas as linhas a vista: so as da ultima alteracao ficam
   pintadas, as de antes limpam. */
function fnPintarTocados(tb){
  if (!tb) return;
  var t = FN.tocados || {};
  Array.prototype.forEach.call(tb.querySelectorAll('tr[data-id]'), function(r){
    r.classList.toggle('fn-tocada', Boolean(t[Number(r.getAttribute('data-id'))]));
  });
}
function fnMovAtualizar(id){
  if (FN.movJanela) { FN.movJanela.fechar(); FN.movJanela = null; }
  var v = FN.movVista;
  var tr = v && v.tb && v.tb.isConnected ? v.tb.querySelector('tr[data-id="' + id + '"]') : null;
  if (!tr) { fnMudou(); return Promise.resolve(); }
  tr.classList.add('fn-aler');
  return apiGestao('/api/financas/movimentos/' + id).then(function(r){
    var m = r.movimento;
    /* Os outros ecrãs (resumo, análise, orçamentos) e as outras listas
       voltam a ler-se quando se abrirem. */
    Object.keys(FN.cache).forEach(function(k){ if (k !== 'mov:' + v.qs) delete FN.cache[k]; });
    var i = v.d.movimentos.map(function(x){ return x.id; }).indexOf(id);
    /* Uma transferência que estava numa linha só continua assim. */
    if (i >= 0 && v.d.movimentos[i].par_junto && m.par_id === v.d.movimentos[i].par_id) m.par_junto = true;
    if (i >= 0) v.d.movimentos[i] = m;
    var rs = v.d.resumo || {};
    if (rs.sugestoes && (m.categoria_id || !m.ia_categoria_id)) rs.sugestoes = rs.sugestoes.filter(function(x){ return x !== id; });
    if (rs.reembolsos && m.cc_pessoa_id && !m.reembolso && !m.divisao) rs.reembolsos = Math.max(0, rs.reembolsos - 1);
    var novo = fnLinhaMov(m, v.aoMarcar);
    if (tr.parentNode) tr.parentNode.replaceChild(novo, tr);
    /* Trocar uma linha so nao redesenha as outras: as que estavam pintadas da
       alteracao anterior tem de ser limpas a mao. */
    fnPintarTocados(v.tb);
    v.avisos();
  }, function(e){ tr.classList.remove('fn-aler'); fnErro(e); fnMudou(); });
}

/* ---- Transferências entre contas: a saída numa conta e a entrada na outra ---- */
/* Na janela do movimento: a que está ligado, ou os candidatos para ligar. */
function fnPainelPar(p, m){
  if (m.valor === 0) return;
  if (m.par_id){
    var pc = fnConta(m.par_conta_id);
    var outros = m.par_outros || [];
    var cxl = h('div', { class: 'fn-caixa melhor' }, [
      h('b', null, m.valor < 0 ? 'Saiu desta conta para ' + (pc ? pc.nome : 'outra conta') : 'Entrou nesta conta vindo de ' + (pc ? pc.nome : 'outra conta')),
      h('small', { class: 'fn-muted' }, outros.length > 1
        ? 'Esta transferência são ' + (outros.length + 1) + ' movimentos — chegou repartida. Não conta como despesa nem como receita.'
        : 'O outro lado foi a ' + fnData(m.par_data) + '. Não conta como despesa nem como receita.')]);
    /* Com mais de dois, «o outro lado» nao chega: listam-se todos. */
    if (outros.length > 1) outros.forEach(function(o){
      cxl.appendChild(h('small', { class: 'fn-muted', style: 'display:block' },
        '· ' + fnData(o.data) + ' · ' + ((fnConta(o.conta_id) || {}).nome || 'outra conta') + ' · ' + fnEur(o.valor, true)));
    });
    cxl.appendChild(h('div', { class: 'fn-acoes' }, [fnBtn(outros.length > 1 ? 'Desligar todos' : 'Desligar', function(){
      fnApi('/api/financas/movimentos/' + m.id + '/par', 'DELETE').then(function(){ fnMudou(); }, fnErro); }, 'small')]));
    p.appendChild(cxl);
    return;
  }
  /* A conta do outro lado, quando o movimento de lá não está no Farol (o
     cartão cujo extrato ainda não veio, o cartão da Sofia, as poupanças). */
  var outras = (FN.base.contas || []).filter(function(c){ return c.id !== m.conta_id; });
  var sd = h('select', { class: 'fn-sel' }, [h('option', { value: '' }, '— não é uma transferência entre contas —')].concat(outras.map(function(c){ return h('option', { value: c.id }, c.nome + (c.ativo ? '' : ' (só para identificar)')); })));
  if (m.para_conta_id) sd.value = String(m.para_conta_id);
  p.appendChild(h('div', { class: 'fn-caixa' + (m.para_conta_id ? ' melhor' : '') }, [
    fnCampo(m.valor < 0 ? 'Foi para a conta' : 'Veio da conta', sd),
    h('small', { class: 'fn-muted' }, 'Para quando o outro lado não está no Farol. Liga-se sozinho ao movimento de lá quando esse extrato entrar (e, para ficar automático, põe um identificador na conta: Património › Contas).'),
    h('div', { class: 'fn-acoes' }, [fnBtn('Guardar a conta', function(){
      fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { para_conta_id: sd.value ? Number(sd.value) : null }).then(function(){ fnAviso('Guardado.'); fnMovAtualizar(m.id); }, fnErro);
    }, 'small')])]));
  var cx = h('div', { class: 'fn-lista' }, [h('p', { class: 'fn-nota' }, 'A procurar o outro lado…')]);
  p.appendChild(cx);
  /* Quando o outro lado nao e um movimento so: monta-se a mao. */
  p.appendChild(h('div', { class: 'fn-acoes', style: 'margin-top:4px' }, [
    fnBtn('O outro lado são vários movimentos…', function(){ fnParGrupoJanela(m); }, 'small')]));
  apiGestao('/api/financas/movimentos/' + m.id + '/pares').then(function(r){
    clear(cx);
    if (!r.pares.length){ if (cx.parentNode) cx.parentNode.removeChild(cx); return; }
    r.pares.slice(0, 4).forEach(function(o, i){
      cx.appendChild(h('div', { class: 'fn-caixa' + (i === 0 ? ' melhor' : ''), style: 'margin-bottom:6px' }, [
        h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, (m.valor < 0 ? 'Para ' : 'De ') + o.conta), h('span', { class: 'fn-pill ai' }, '✦ ' + Math.round(o.confianca * 100) + '%')]),
        h('small', { class: 'fn-muted' }, fnData(o.data) + ' · ' + o.descricao + ' · ' + fnEur(o.valor, true)),
        h('div', { class: 'fn-acoes' }, [fnBtn('É este o outro lado', function(){
          var par = m.valor < 0 ? { saida: m.id, entrada: o.id } : { saida: o.id, entrada: m.id };
          fnApi('/api/financas/pares', 'POST', par).then(function(x){ if (x.erros && x.erros.length) return fnAviso(x.erros[0]); fnAviso('Ligado.'); fnMudou(); }, fnErro);
        }, 'primary small')])]));
    });
  }, function(){ clear(cx); });
}
/* Uma transferência que chegou repartida: um pagamento de 250 € que entra em
 * duas parcelas de 125 €, ou duas saídas que do outro lado são uma entrada só.
 *
 * Aqui escolhem-se à mão os movimentos do outro lado. O que tem de bater é a
 * soma — o botão só acende quando as contas fecham, porque meia transferência
 * ligada é pior do que nenhuma. */
function fnParGrupoJanela(m){
  var alvo = Number(m.valor);
  var marc = {}, cands = [];
  var lista = h('div', { style: 'max-height:44vh;overflow:auto;margin-top:6px' });
  var soma = h('p', { class: 'fn-nota' });
  var guardar = null;

  var contar = function(){
    var t = cands.filter(function(c){ return marc[c.id]; }).reduce(function(a, c){ return a + Number(c.valor); }, 0);
    var dif = Math.round((alvo + t) * 100) / 100;
    var fecha = Math.abs(dif) < 0.005 && t !== 0;
    soma.textContent = (alvo < 0 ? 'Saíram ' : 'Entraram ') + fnEur(Math.abs(alvo)) + ' · do outro lado ' + fnEur(Math.abs(t)) +
      (fecha ? ' — as contas fecham.'
       : t === 0 ? ' — escolhe o outro lado.'
       : ' — ' + (dif * (alvo < 0 ? 1 : -1) > 0 ? 'sobram ' : 'faltam ') + fnEur(Math.abs(dif)) + '.');
    if (guardar) guardar.disabled = !fecha;
  };
  var desenhar = function(){
    clear(lista);
    if (!cands.length) { lista.appendChild(h('p', { class: 'fn-nota' }, 'Não há movimentos do outro lado por estes dias.')); contar(); return; }
    cands.forEach(function(c){
      var cx = h('input', { type: 'checkbox' });
      cx.checked = Boolean(marc[c.id]);
      cx.addEventListener('change', function(){ marc[c.id] = cx.checked; contar(); });
      lista.appendChild(h('label', { class: 'fn-check', style: 'display:flex;gap:8px;align-items:baseline;padding:3px 0' }, [cx,
        h('span', null, [h('b', null, fnEur(c.valor, true)), ' · ' + fnData(c.data) + ' · ' + c.conta + ' · ' + (c.titulo || c.descricao || '')])]));
    });
    contar();
  };

  var j = fnJanela('Ligar a mais do que um movimento', [
    h('p', { class: 'fn-nota' }, fnMovNome(m) + ' · ' + fnData(m.data) + ' · ' + fnEur(alvo, true) +
      '. Marca os movimentos das outras contas que, somados, fazem este. Serve para quando o dinheiro vem ou vai repartido.'),
    soma, lista
  ], [{ txt: 'Ligar', pri: true, fn: function(){
    var ids = cands.filter(function(c){ return marc[c.id]; }).map(function(c){ return c.id; });
    if (!ids.length) { fnAviso('Não escolheste nenhum.'); return false; }
    return fnApi('/api/financas/pares', 'POST', { ids: ids.concat([m.id]) }).then(function(r){
      fnAviso((r.ligados || ids.length + 1) + ' movimentos numa transferência só.'); fnMudou();
    }, fnErro);
  } }]);
  /* O botao fica apagado ate as contas fecharem. */
  guardar = j && j.ov ? j.ov.querySelector('.acoes .btn.primary') : null;
  if (guardar) guardar.disabled = true;

  clear(lista); lista.appendChild(h('p', { class: 'fn-nota' }, 'A procurar…'));
  apiGestao('/api/financas/movimentos/' + m.id + '/par-candidatos').then(function(r){
    cands = (r && r.candidatos) || []; desenhar();
  }, function(){ clear(lista); lista.appendChild(h('p', { class: 'fn-nota' }, 'Não deu para procurar.')); });
}

/* Aviso por cima da lista: transferências que parecem ir de uma conta tua
   para outra e ainda não estão ligadas. Lê-se uma vez (fica na cache). */
function fnAvisoPares(zona){
  var aviso = h('div');
  zona.appendChild(aviso);
  fnLer('pares', '/api/financas/pares/sugeridos').then(function(r){
    var ps = r.pares || [];
    if (!ps.length || !aviso.isConnected) return;
    var certos = ps.filter(function(x){ return x.certo; }).length;
    aviso.appendChild(h('div', { class: 'fn-banner' }, [h('span', { class: 'fn-pill ai' }, '✦ Entre contas'),
      h('div', { class: 'g' }, [h('b', null, ps.length + (ps.length === 1 ? ' transferência parece' : ' transferências parecem') + ' ir de uma conta tua para outra'),
        h('span', { class: 'fn-muted' }, ' · o mesmo valor ao contrário, noutra conta, perto da data' + (certos ? '; ' + certos + ' sem dúvidas' : '') + '.')]),
      fnBtn('Ver e ligar', function(){ fnParesJanela(ps); }, 'small')]));
  }, function(){});
}
function fnParesJanela(ps){
  var marc = {};
  ps.forEach(function(x, i){ marc[i] = x.certo; });
  var cont = h('small', { class: 'fn-muted' });
  var contar = function(){ cont.textContent = Object.keys(marc).filter(function(k){ return marc[k]; }).length + ' escolhidas.'; };
  var lista = h('div', { class: 'fn-lista', style: 'max-height:60vh;overflow:auto' });
  var desenhar = function(){
    clear(lista);
    var sobram = 0;
    ps.forEach(function(x, i){
      if (x._fora) return;
      sobram++;
      lista.appendChild(h('div', { class: 'fn-acoes', style: 'align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--line);flex-wrap:nowrap;gap:8px' }, [
        h('label', { class: 'fn-check', style: 'align-items:flex-start;flex:1;min-width:0;padding:0' }, [
          h('input', { type: 'checkbox', checked: !!marc[i], onchange: function(e){ marc[i] = e.target.checked; contar(); } }),
          h('span', { style: 'flex:1;min-width:0' }, [
            h('span', { style: 'display:flex;gap:8px;justify-content:space-between' }, [h('b', { style: 'font-weight:500' }, x.saida.conta + ' → ' + x.entrada.conta), h('b', { class: 'fn-n', style: 'font-weight:500' }, fnEur(-x.saida.valor))]),
            h('small', { class: 'fn-muted', style: 'display:block' }, fnData(x.saida.data) + ' · ' + x.saida.descricao),
            h('small', { class: 'fn-muted', style: 'display:block' }, fnData(x.entrada.data) + ' · ' + x.entrada.descricao),
            h('span', { class: 'fn-pill ' + (x.duvidoso ? 'warn' : 'ai'), style: 'margin-top:2px' }, x.duvidoso ? 'há outro igual: confirma' : '✦ ' + Math.round(x.confianca * 100) + '%')])]),
        /* Dizer que não são tira-as da lista e não voltam a ser sugeridas:
           sem isto, uma sugestão errada ficava ali para sempre. */
        fnBtn('Não são', function(){
          fnApi('/api/financas/pares/nao', 'POST', { pares: [[x.saida.id, x.entrada.id]] }).then(function(){
            x._fora = true; marc[i] = false;
            delete FN.cache['pares'];
            fnAviso('Não voltam a ser sugeridas.');
            desenhar(); contar();
          }, fnErro);
        }, 'small')]));
    });
    if (!sobram) lista.appendChild(h('p', { class: 'fn-nota' }, 'Já não sobra nenhuma. Fecha a janela.'));
  };
  desenhar();
  contar();
  fnJanela('Transferências entre contas', [h('p', { class: 'fn-nota' }, 'Cada linha é uma saída numa conta e a entrada noutra. Ligadas, ficam em «Entre contas» (ou «Pagamento do cartão») e mostram de onde vieram e para onde foram.'), lista, cont],
    [{ txt: 'Ligar as escolhidas', pri: true, fn: function(){
      var pares = ps.filter(function(x, i){ return marc[i]; }).map(function(x){ return [x.saida.id, x.entrada.id]; });
      if (!pares.length) { fnAviso('Nenhuma escolhida.'); return false; }
      return fnApi('/api/financas/pares', 'POST', { pares: pares }).then(function(r){ fnAviso(r.feitos + ' ligadas.'); fnMudou(); }, fnErro);
    } }]);
  var ovs = document.querySelectorAll('.fn-ov'); var mod = ovs.length ? ovs[ovs.length - 1].querySelector('.fn-mod') : null; if (mod) mod.classList.add('largo');
}

/* O detalhe de um movimento abre numa folha a direita, como as tarefas. */
function fnMovJanela(m){
  var corpo = h('div', { class: 'fn-movdet' });
  var j = fnJanela((m.valor > 0 ? 'Entrada' : 'Saída') + ' · ' + fnData(m.data), [corpo], [], { folha: true, largo: true });
  FN.movJanela = j;
  fnPainelMov(corpo, m, true);
  return j;
}

/* O filtro das contas: todas, uma, ou várias. Um botão como os outros
   filtros, que abre a lista com a data do último extrato de cada conta. */
function fnFiltroContas(depois){
  var contas = FN.base.contas.filter(function(c){ return c.ativo && fnContaNoAmbito(c); });
  /* Uma conta escolhida que não é do âmbito (Pessoal, Profissional,
     Investimentos) deixa de contar: a lista e o filtro só têm as do âmbito. */
  var sel = String(FN.mov.conta || '').split(',').filter(Boolean).filter(function(id){ var c = fnConta(Number(id)); return c && fnContaNoAmbito(c); });
  if (sel.join(',') !== String(FN.mov.conta || '')) FN.mov.conta = sel.join(',');
  var rot = !sel.length ? 'Todas as contas' : sel.length === 1 ? ((fnConta(Number(sel[0])) || {}).nome || '1 conta') : sel.length + ' contas';
  var caixa = h('div', { class: 'fn-contas-pop', style: 'display:none;position:absolute;z-index:30;top:calc(100% + 4px);left:0;min-width:280px;max-height:360px;overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:6px' });
  var aplicar = function(lista){ FN.mov.conta = lista.join(','); FN.mov.sel = {}; document.removeEventListener('click', fora); if (depois) depois(); else fnRender('financas'); };
  caixa.appendChild(h('label', { class: 'fn-check', style: 'padding:6px 8px;font-weight:600' }, [
    h('input', { type: 'checkbox', checked: !sel.length, onchange: function(){ aplicar([]); } }), 'Todas as contas']));
  contas.forEach(function(c){
    var on = sel.indexOf(String(c.id)) >= 0;
    caixa.appendChild(h('div', { class: 'fn-acoes', style: 'justify-content:space-between;padding:2px 8px;flex-wrap:nowrap' }, [
      h('label', { class: 'fn-check', style: 'flex:1;min-width:0' }, [h('input', { type: 'checkbox', checked: on, onchange: function(e){
        var l = sel.filter(function(x){ return x !== String(c.id); }); if (e.target.checked) l.push(String(c.id)); aplicar(l); } }),
        h('span', null, [c.nome, h('small', { class: 'fn-muted', style: 'display:block' }, c.movimentos ? 'extrato até ' + fnData(c.atualizado) : 'sem movimentos')])]),
      h('button', { type: 'button', class: 'btn small', title: 'Só esta conta', onclick: function(){ aplicar([String(c.id)]); } }, 'só')]));
  });
  var botao = h('button', { type: 'button', class: 'fn-sel fn-selc' + (sel.length ? ' on' : ''), 'aria-label': 'Contas', 'aria-haspopup': 'true', style: 'text-align:left;min-width:140px;white-space:nowrap;overflow:hidden' }, rot + ' ▾');
  var fora = function(e){ if (!caixa.contains(e.target) && e.target !== botao){ caixa.style.display = 'none'; document.removeEventListener('click', fora); } };
  botao.addEventListener('click', function(e){ e.stopPropagation(); var abre = caixa.style.display === 'none'; caixa.style.display = abre ? 'block' : 'none';
    if (abre) setTimeout(function(){ document.addEventListener('click', fora); }, 0); });
  return h('div', { style: 'position:relative;display:inline-block' }, [botao, caixa]);
}

/* A categoria muda-se na própria linha: carregar na etiqueta (sugerida,
   escolhida ou por categorizar) abre a lista, e escolher grava logo. */
function fnCatNaLinha(m, conteudo){
  var wrap = h('div', { class: 'fn-acoes', style: 'flex-wrap:nowrap' });
  var mostrar = function(){
    clear(wrap);
    var sc = fnSelCategorias(m.categoria_id || m.ia_categoria_id, '— sem categoria —');
    sc.style.maxWidth = '230px';
    sc.addEventListener('click', function(e){ e.stopPropagation(); });
    sc.addEventListener('change', function(){
      var v = sc.value ? Number(sc.value) : null;
      fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { categoria_id: v, aceite: !m.categoria_id && v && v === m.ia_categoria_id })
        .then(function(){ fnMovAtualizar(m.id); }, fnErro);
    });
    sc.addEventListener('keydown', function(e){ if (e.key === 'Escape'){ e.stopPropagation(); pronto(); } });
    sc.addEventListener('blur', function(){ setTimeout(function(){ if (document.activeElement !== sc) pronto(); }, 150); });
    wrap.appendChild(sc);
    setTimeout(function(){ sc.focus(); }, 0);
  };
  var pronto = function(){ clear(wrap); conteudo.forEach(function(c){ wrap.appendChild(c); }); };
  conteudo[0].style.cursor = 'pointer';
  conteudo[0].setAttribute('title', (conteudo[0].getAttribute('title') ? conteudo[0].getAttribute('title') + ' · ' : '') + 'Carrega para mudar a categoria');
  conteudo[0].addEventListener('click', function(e){ e.stopPropagation(); mostrar(); });
  pronto();
  return wrap;
}

function fnLinhaMov(m, aoMarcar){
  var cat;
  if (m.categoria_id) cat = h('span', { class: 'fn-pill' + (m.natureza === 'transferencia' || m.natureza === 'financiamento' || m.natureza === 'acerto' || m.natureza === 'fora' ? ' tr' : m.natureza === 'receita' ? ' good' : ''), title: fnCatNome(m.categoria_id) + (m.natureza === 'fora' ? ' · não conta no mês' : '') }, (m.natureza === 'fora' ? '⊘ ' : '') + fnCatNome(m.categoria_id, true));
  else if (m.ia_categoria_id) cat = h('div', { class: 'fn-acoes' }, [h('span', { class: 'fn-pill ai', title: 'Sugestão: ' + ({ historico: 'histórico', modelo: 'Gemini', transferencia: 'transferência entre contas' }[m.ia_fonte] || m.ia_fonte) },
      '✦ ' + fnCatNome(m.ia_categoria_id, true) + ' · ' + Math.round((m.ia_confianca || 0) * 100) + '%'),
    h('button', { type: 'button', class: 'btn small', onclick: function(e){ e.stopPropagation();
      fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { categoria_id: m.ia_categoria_id, aceite: true }).then(function(){ fnMovAtualizar(m.id); }, fnErro); } }, 'Aceitar')]);
  else cat = h('span', { class: 'fn-pill warn' }, 'por categorizar');
  /* Repartido por várias categorias (parte combustível, parte Via Verde). */
  var minhas = (m.partes || []).filter(function(x){ return !x.pessoa_id && x.categoria_id; });
  if (minhas.length > 1) cat = h('span', { class: 'fn-pill', title: minhas.map(function(x){ return fnCatNome(x.categoria_id) + ' ' + fnEur(Math.abs(x.valor)); }).join(' · ') },
    minhas.map(function(x){ return fnCatNome(x.categoria_id, true); }).join(' + '));
  cat = fnCatNaLinha(m, cat.classList.contains('fn-acoes') ? Array.prototype.slice.call(cat.childNodes) : [cat]);
  var lig = [];
  var tf = m.tarefa;
  /* Pago por este movimento: a despesa é a da tarefa (num pagamento em
     partes, cada movimento fica com a do seu comprovativo). */
  var pagoAqui = tf && tf.tipo === 'pagamento' && (tf.ligada ? Boolean(tf.paid_on) : Boolean(m.expense_id && tf.expense_id === m.expense_id));
  if (pagoAqui)
    lig.push(h('span', { class: 'fn-pill good', title: 'Pagamento: ' + tf.title + ' · despesa: ' + (m.despesa || '') }, 'pago · ' + tf.title.slice(0, 24)));
  else {
    if (m.expense_id) lig.push(h('span', { class: 'fn-pill good', title: m.despesa || '' }, (m.despesa_papel ? 'papel · ' : 'despesa · ') + (m.despesa || '').slice(0, 24)));
    if (tf) lig.push(h('span', { class: 'fn-pill', title: (tf.tipo === 'pagamento' ? 'Pagamento: ' : 'Tarefa: ') + tf.title }, 'tarefa · ' + tf.title.slice(0, 24)));
  }
  if (m.par_id) {
    var pc = fnConta(m.par_conta_id);
    lig.push(h('span', { class: 'fn-pill tr', title: 'Transferência entre contas' + (m.par_data ? ' · ' + fnData(m.par_data) : '') },
      m.par_junto ? '⇄ entre contas' : (m.valor < 0 ? '→ para ' : '← de ') + (pc ? pc.nome : 'outra conta')));
  } else if (m.para_conta_id) {
    var dc = fnConta(m.para_conta_id);
    lig.push(h('span', { class: 'fn-pill tr', title: 'Transferência entre contas · o outro lado ainda não está no Farol' }, (m.valor < 0 ? '→ para ' : '← de ') + (dc ? dc.nome : 'outra conta')));
  }
  if (m.project_id) lig.push(h('span', { class: 'fn-pill', title: 'Projeto: ' + (m.projeto || '') }, 'projeto · ' + (m.projeto || fnProjetoNome(m.project_id))));
  if (m.event_id) lig.push(h('span', { class: 'fn-pill tr', title: 'Evento: ' + (m.evento || '') + (m.evento_dia ? ' · ' + fnData(m.evento_dia) : '') }, 'evento · ' + (m.evento || '').slice(0, 24)));
  if (m.cc_pessoa) lig.push(h('span', { class: 'fn-pill tr' }, (m.cc_origem === 'reembolso' ? 'reembolso · ' : 'c/c · ') + m.cc_pessoa));
  var outros = (m.partes || []).filter(function(p){ return p.pessoa_id; });
  /* Despesa de representação: diz-se em que pé está, que é o que interessa
     saber de relance («já apresentei isto?»). */
  if (m.repres_empresa_id) lig.push(h('span', { class: 'fn-pill ' + fnRepCor(m.repres_estado),
    title: (m.repres_empresa || '') + ' · ' + fnEur(Math.abs(m.valor)) + ' · ' + (m.repres_cartao ? 'cartão da empresa' : 'do teu bolso') },
    fnRepNome(m.repres_estado, m.repres_cartao).toLowerCase() + ' · ' + (m.repres_empresa || '')));
  var pess = outros.filter(function(p){ return !m.repres_empresa_id || p.pessoa_id !== m.repres_empresa_id; });
  if (pess.length) lig.push(h('span', { class: 'fn-pill tr', title: pess.map(function(p){ return p.pessoa + ' ' + fnEur(-p.valor); }).join(' · ') },
    'dividido · ' + pess.map(function(p){ return (p.pessoa || '').split(' ')[0]; }).join(', ')));
  if (m.reembolso) lig.push(h('div', { class: 'fn-acoes' }, [h('span', { class: 'fn-pill ai', title: m.reembolso.motivo }, '✦ de ' + m.reembolso.nome + '?'),
    h('button', { type: 'button', class: 'btn small', onclick: function(e){ e.stopPropagation();
      fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { cc_pessoa_id: m.reembolso.pessoa_id }).then(function(){ fnAviso('Reembolso de ' + m.reembolso.nome + '.'); fnMovAtualizar(m.id); }, fnErro); } }, 'Sim')]));
  else if (m.divisao) lig.push(h('div', { class: 'fn-acoes' }, [h('span', { class: 'fn-pill ai', title: fnTextoDivisao(m.divisao) }, '✦ parte de «' + m.divisao.descricao.slice(0, 18) + '»?'),
    h('button', { type: 'button', class: 'btn small', onclick: function(e){ e.stopPropagation(); fnAceitarDivisao(m.id, m.divisao); } }, 'Sim')]));
  if (!lig.length && m.valor < 0 && m.natureza === 'despesa') lig.push(h('span', { class: 'fn-muted', style: 'font-size:.75rem' }, '—'));
  var conta = fnConta(m.conta_id);
  /* A área: a do movimento, ou (esbatida) a da conta, que é a que vale
     quando o movimento não tem uma sua. */
  var ctx = fnCtx(m.context_id || (conta && conta.context_id));
  var daConta = !m.context_id && ctx;
  /* Transferência entre contas: a conta de origem e, por baixo, a de destino. */
  var outra = m.par_id ? fnConta(m.par_conta_id) : null;
  var origem = outra && m.valor > 0 ? outra : conta, destino = outra ? (m.valor > 0 ? conta : outra) : null;
  var celConta = destino ? h('span', { title: (origem ? origem.nome : '') + ' → ' + destino.nome },
      [h('span', { style: 'display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, origem ? origem.nome : '—'), h('small', { class: 'fn-muted', style: 'display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, '→ ' + destino.nome)])
    : (conta ? conta.nome : h('span', { class: 'fn-muted' }, '—'));
  var tr = h('tr', { class: 'clic' + (FN.tocados && FN.tocados[m.id] ? ' fn-tocada' : '') + (FN.mov.sel[m.id] ? ' fn-sel' : ''), 'data-id': m.id, onclick: function(){ fnMovJanela(m); } }, [
    h('td', { onclick: function(e){ e.stopPropagation(); } }, [h('input', { type: 'checkbox', 'aria-label': 'Escolher', checked: !!FN.mov.sel[m.id], onchange: function(e){
      FN.mov.sel[m.id] = e.target.checked;
      /* O verde claro entra e sai com a caixa, sem redesenhar a lista. */
      tr.classList.toggle('fn-sel', e.target.checked);
      if (aoMarcar) aoMarcar(); else fnRender('financas'); } })]),
    h('td', { class: 'fn-n', style: 'font-size:.75rem;white-space:nowrap' }, fnData(m.data)),
    h('td', { title: conta ? conta.nome : '', style: 'font-size:.75rem;line-height:1.25;white-space:nowrap;text-overflow:ellipsis' }, celConta),
    h('td', { style: 'min-width:0' }, [h('span', { class: 'd', title: fnMovNome(m) }, fnMovNome(m)),
      fnMovOrig(m) ? h('small', { class: 'fn-orig', title: fnMovOrig(m) }, fnMovOrig(m)) : null,
      m.categoria_fonte === 'regra' ? h('small', { class: 'd2' }, 'categoria por regra') : null]),
    m.par_junto ? h('td', { class: 'r fn-muted', title: 'Transferência entre as tuas contas: não entra nem sai dinheiro' }, fnEur(Math.abs(m.valor)))
      : h('td', { class: 'r ' + (m.valor > 0 ? 'fn-good' : '') }, [fnEur(m.valor, true), fnMinhaParte(m)]),
    h('td', { class: 'r fn-saldo' + (m.saldo_calculado ? ' calc' : ''), title: m.saldo == null || m.par_junto ? '' : m.saldo_calculado ? 'Saldo calculado a partir dos saldos conhecidos da conta' : 'Saldo do extrato' }, m.saldo == null || m.par_junto ? '—' : fnEur(m.saldo)),
    h('td', null, [cat]),
    h('td', { class: 'fn-area fn-area-clic' + (daConta ? ' da-conta' : ''), title: (ctx ? fnCtxNome(ctx.id) + (daConta ? ' · da conta ' + (conta ? conta.nome : '') + ' (o movimento não tem área própria)' : '') + ' · ' : '') + 'Mudar a área',
      onclick: function(e){ e.stopPropagation(); fnEscolherArea(m, conta); } }, ctx ? ctx.name : h('span', { class: 'fn-muted' }, '—')),
    h('td', { class: 'fn-dequem', onclick: function(e){ e.stopPropagation(); fnEscolherPessoa([m.id], fnIdsPessoas(m)); } }, fnDeQuem(m)),
    h('td', null, lig)
  ]);
  return tr;
}

/* De quem e o movimento: uma ou varias pessoas do agregado, com a cara de
   cada uma, ou um sinal discreto para as escolher. */
function fnIdsPessoas(m){ return (m.person_ids && m.person_ids.length ? m.person_ids : (m.person_id ? [m.person_id] : [])).map(Number); }
function fnDeQuem(m){
  var ids = fnIdsPessoas(m);
  if (!ids.length) return h('button', { type: 'button', class: 'fn-dq vazio', title: 'De quem é este movimento?' }, '+ pessoa');
  var ps = ids.map(function(id, i){ return fnPessoas().filter(function(x){ return x.id === id; })[0] || { name: (m.pessoas_nomes && m.pessoas_nomes[i]) || m.pessoa_nome || '?' }; });
  var nomes = ps.map(function(p){ return p.name; });
  return h('button', { type: 'button', class: 'fn-dq', title: nomes.join(', ') + ' · mudar' },
    [h('span', { class: 'fn-dq-avs' }, ps.slice(0, 3).map(fnAvatar)), h('span', null, ps.length === 1 ? nomes[0] : ps.length === 2 ? nomes.map(function(n){ return n.split(' ')[0]; }).join(' e ') : nomes[0].split(' ')[0] + ' +' + (ps.length - 1))]);
}
function fnAvatar(p){
  if (typeof ibAvatar === 'function') return ibAvatar(p);
  return h('span', { class: 'ib-av', style: 'background:' + (p.color || 'var(--accent)') }, p.initials || String(p.name || '?').slice(0, 1));
}
/* As caras das pessoas para escolher uma ou varias (carregar liga e desliga). */
function fnEscolhaPessoas(atuais, aoMudar){
  if (typeof ibEstilo === 'function') ibEstilo();
  var marc = {};
  (atuais || []).forEach(function(id){ marc[Number(id)] = true; });
  var caixa = h('div', { class: 'ib-pessoas' });
  fnPessoas().forEach(function(p){
    var b = h('button', { type: 'button', class: 'ib-pessoa' + (marc[p.id] ? ' on' : ''), 'aria-pressed': marc[p.id] ? 'true' : 'false', onclick: function(){
      marc[p.id] = !marc[p.id]; b.classList.toggle('on', marc[p.id]); b.setAttribute('aria-pressed', marc[p.id] ? 'true' : 'false'); if (aoMudar) aoMudar();
    } }, [fnAvatar(p), h('span', null, p.name)]);
    caixa.appendChild(b);
  });
  caixa.valor = function(){ return fnPessoas().filter(function(p){ return marc[p.id]; }).map(function(p){ return p.id; }); };
  caixa.limpar = function(){ marc = {}; [].forEach.call(caixa.children, function(b){ b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); }); };
  return caixa;
}
/* A mesma janela da catalogacao dos documentos, agora com varias pessoas:
   carrega-se em quem for e grava-se (num movimento ou em varios). */
/* Mudar só a área de um movimento, sem abrir o detalhe todo (20 dez 2026),
   como já se faz com a pessoa. «Usar a da conta» tira a área própria. */
function fnEscolherArea(m, conta){
  if (typeof ibEstilo === 'function') ibEstilo();
  var dlg = h('dialog', { class: 'ib-dlg' });
  var fechar = function(){ try { dlg.close(); } catch (e) {} if (dlg.parentNode) dlg.parentNode.removeChild(dlg); };
  var ctxConta = conta && conta.context_id ? fnCtx(conta.context_id) : null;
  var gravar = function(v){
    fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { context_id: v ? Number(v) : null }).then(function(){
      fechar(); fnMovAtualizar(m.id);
    }, fnErro);
  };
  /* A lista fica dentro da janela (uma lista que abre por cima nao passa a
     frente de um <dialog>): procura em cima, um toque escolhe e grava. */
  var cs = ((window.G && G.contextos) || []).filter(function(c){ return c.active !== false; });
  var itens = [];
  cs.filter(function(c){ return !c.parent_id; }).forEach(function(a){
    itens.push({ id: a.id, nome: a.name, sub: false });
    cs.filter(function(c){ return c.parent_id === a.id; }).forEach(function(sub){ itens.push({ id: sub.id, nome: a.name + ' › ' + sub.name, sub: true }); });
  });
  var lista = h('div', { class: 'fn-area-lista' });
  var procura = h('input', { type: 'search', class: 'fn-in', placeholder: 'Procurar área…', 'aria-label': 'Procurar área' });
  var sa = function(t){ return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var desenhar = function(){
    lista.innerHTML = '';
    var q = sa(procura.value).trim();
    var vis = itens.filter(function(it){ return !q || sa(it.nome).indexOf(q) >= 0; });
    if (!q) lista.appendChild(h('button', { type: 'button', class: 'fn-area-op' + (!m.context_id ? ' on' : ''), onclick: function(){ gravar(null); } },
      ctxConta ? 'A da conta: ' + ctxConta.name : '— sem área —'));
    vis.forEach(function(it){
      lista.appendChild(h('button', { type: 'button', class: 'fn-area-op' + (it.sub ? ' sub' : '') + (m.context_id === it.id ? ' on' : ''), onclick: function(){ gravar(it.id); } }, it.nome));
    });
    if (!vis.length) lista.appendChild(h('p', { class: 'fn-muted', style: 'padding:6px 8px' }, 'Nenhuma área com esse nome.'));
  };
  procura.addEventListener('input', desenhar);
  procura.addEventListener('keydown', function(e){ if (e.key === 'Enter') { var b = lista.querySelector('.fn-area-op'); if (b) b.click(); } });
  desenhar();
  if (!document.getElementById('fnAreaCss')) {
    var st = document.createElement('style'); st.id = 'fnAreaCss';
    st.textContent = '.fn-area-lista{max-height:min(50vh,360px);overflow:auto;margin:8px 0 4px;border:1px solid var(--line);border-radius:10px;padding:4px}' +
      '.fn-area-op{display:block;width:100%;text-align:left;background:none;border:0;border-radius:7px;padding:7px 10px;font:inherit;font-size:.875rem;color:var(--ink);cursor:pointer}' +
      '.fn-area-op.sub{padding-left:22px;color:var(--ink-2)}.fn-area-op:hover{background:var(--surface-2)}.fn-area-op.on{background:var(--accent-soft,#e6efe9);font-weight:600}';
    document.head.appendChild(st);
  }
  dlg.appendChild(h('div', { class: 'ib-dlgc', style: 'min-width:min(420px,86vw)' }, [
    h('h3', null, 'Área do movimento'),
    h('p', null, fnMovNome(m) + ' · ' + fnEur(m.valor, true)),
    procura, lista,
    h('div', { class: 'ib-dlga' }, [h('button', { type: 'button', class: 'btn', onclick: fechar }, 'Fechar')])]));
  dlg.addEventListener('cancel', function(){ setTimeout(fechar, 0); });
  dlg.addEventListener('click', function(e){ if (e.target === dlg) fechar(); });
  document.body.appendChild(dlg);
  dlg.showModal();
  setTimeout(function(){ procura.focus(); }, 30);
}

function fnEscolherPessoa(ids, atuais, depois){
  if (typeof ibEstilo === 'function') ibEstilo();
  var dlg = h('dialog', { class: 'ib-dlg' });
  var fechar = function(){ try { dlg.close(); } catch (e) {} if (dlg.parentNode) dlg.parentNode.removeChild(dlg); };
  var gravar = function(pids){
    var q = ids.length === 1 ? fnApi('/api/financas/movimentos/' + ids[0], 'PATCH', { person_ids: pids })
      : fnApi('/api/financas/movimentos/lote', 'POST', { ids: ids, person_ids: pids });
    q.then(function(){
      fechar();
      if (depois) depois(pids);
      else if (ids.length === 1) fnMovAtualizar(ids[0]);
      else { FN.mov.sel = {}; fnAviso(ids.length + (pids.length ? ' movimentos de ' + pids.map(fnPessoaNome).join(', ') + '.' : ' movimentos sem pessoa.')); fnMudou(); }
    }, fnErro);
  };
  var escolha = fnEscolhaPessoas(atuais);
  dlg.appendChild(h('div', { class: 'ib-dlgc' }, [
    h('h3', null, ids.length === 1 ? 'De quem é este movimento?' : 'De quem são estes ' + ids.length + ' movimentos?'),
    h('p', null, 'Escolhe uma ou mais pessoas. Aparece na ficha de cada uma, no cartão «Movimentos do banco».'),
    escolha,
    h('div', { class: 'ib-dlga' }, [h('button', { type: 'button', class: 'btn', onclick: function(){ gravar([]); } }, 'Ninguém'),
      h('button', { type: 'button', class: 'btn', onclick: fechar }, 'Fechar'),
      h('button', { type: 'button', class: 'btn primary', onclick: function(){ gravar(escolha.valor()); } }, 'Guardar')])]));
  dlg.addEventListener('cancel', function(){ setTimeout(fechar, 0); });
  dlg.addEventListener('click', function(e){ if (e.target === dlg) fechar(); });
  document.body.appendChild(dlg);
  dlg.showModal();
}

/* Num movimento dividido, a parte que e mesmo do Marco. */
function fnMinhaParte(m){
  if (!m.partes || !m.partes.some(function(p){ return p.pessoa_id; })) return null;
  var minha = m.partes.filter(function(p){ return !p.pessoa_id; }).reduce(function(s, p){ return s + p.valor; }, 0);
  return h('small', { style: 'display:block', class: 'fn-muted' }, 'tua parte ' + fnEur(minha));
}

/* ------------------------------------------------------------------ *
 * Mexer em vários movimentos de uma vez (4 out)
 *
 * A barra de cima tinha dez controlos espremidos numa linha e metade das
 * escolhas ficava escondida. Agora escolher uma linha abre uma folha à
 * direita com tudo o que se pode mudar nos escolhidos, e a folha fica aberta
 * enquanto se vão escolhendo mais - por isso não tapa nem bloqueia a lista.
 *
 * Em cima da lista fica só a conta («9 escolhidos») e as duas saídas: voltar
 * a abrir a folha, e limpar.
 * ------------------------------------------------------------------ */

function fnBarraLote(ids, ms, limpar){
  var tot = (ms || []).filter(function(m){ return FN.mov.sel[m.id]; }).reduce(function(t, m){ return t + Number(m.valor || 0); }, 0);
  return h('div', { class: 'fn-barra', style: 'padding:8px;border-bottom:1px solid var(--line)' }, [
    h('b', null, ids.length + (ids.length === 1 ? ' escolhido' : ' escolhidos')),
    h('span', { class: 'fn-muted', style: 'font-size:.8125rem' }, fnEur(tot, true)),
    fnBtn('Alterar os escolhidos…', function(){ fnLoteFolha(ids, ms, limpar); }, 'primary small'),
    fnBtn('Limpar', function(){ fnLoteFechar(); if (limpar) limpar(); else { FN.mov.sel = {}; fnRender('financas'); } }, 'small')
  ]);
}

function fnLoteFechar(){
  if (FN.lote && FN.lote.j) { try { FN.lote.j.fechar(); } catch (e) {} }
  FN.lote = null;
}

/* Uma lista com «— não mexer —» à cabeça: o que ficar assim não se envia, e
   cada movimento guarda o que já tinha. A segunda linha é que limpa. */
function fnLoteSel(sel, tirar){
  sel.options[0].textContent = '— não mexer —';
  sel.insertBefore(h('option', { value: '0' }, tirar), sel.options[0].nextSibling);
  sel.value = '';
  return sel;
}
function fnLoteValor(sel){ return sel.value === '' ? undefined : (sel.value === '0' ? null : Number(sel.value)); }

/* A folha dos escolhidos. Construída uma vez e depois só refrescada (a conta,
   os rótulos dos botões), para não se perder o que já se escolheu nos campos
   enquanto se vai marcando mais linhas. */
function fnLoteFolha(ids, ms, limpar){
  /* Fechada pela cruz, pelo Cancelar ou pelo Escape, a folha some do ecra sem
     passar por aqui: confirma-se que ainda esta la antes de a reaproveitar. */
  if (FN.lote && FN.lote.j.ov && document.body.contains(FN.lote.j.ov)) { FN.lote.refrescar(ids, ms); return; }
  FN.lote = null;

  var tit = h('b');
  var resumo = h('small', { class: 'fn-muted', style: 'display:block' });
  /* O nome amigavel. Em branco nao se mexe; a cruzinha e que o limpa, senao
     nao havia como dizer «tirem o nome que estes tem». */
  var snome = h('input', { class: 'fn-in', placeholder: '— não mexer —', 'aria-label': 'Nome' });
  var snomeLimpar = h('input', { type: 'checkbox' });
  snomeLimpar.addEventListener('change', function(){
    snome.disabled = snomeLimpar.checked;
    if (snomeLimpar.checked) snome.value = '';
  });
  /* A entidade, com a mesma regra: em branco nao se mexe, a cruzinha limpa. */
  var sent = fnCampoEntidade('', '— não mexer —');
  var sentLimpar = h('input', { type: 'checkbox' });
  sentLimpar.addEventListener('change', function(){
    sent.disabled = sentLimpar.checked;
    if (sentLimpar.checked) sent.value = '';
  });
  var sc = fnLoteSel(fnSelCategorias(''), '— sem categoria —');
  var sa = fnLoteSel(fnSelAreas(''), '— sem área —');
  var spj = fnLoteSel(fnSelProjetos(''), '— sem projeto —');
  var sev = fnLoteSel(fnSelEventos(''), '— sem evento —');
  var mexeuP = false;
  var spe = fnEscolhaPessoas([], function(){ mexeuP = true; });
  spe.style.gridTemplateColumns = 'repeat(auto-fill,minmax(150px,1fr))';
  /* Estas duas abrem janela propria: a folha sai da frente, mas a escolha
     fica - a barra de cima volta a abri-la. */
  /* Partilhar e ligar a uma tarefa so sabem lidar com saidas; quando nao ha
     nenhuma escolhida, dizem porque e que nao fazem nada — antes ficavam
     caladas e pareciam avariadas. */
  var soSaidas = function(fn){
    return function(){
      var d = FN.lote.debs();
      if (!d.length) { fnAviso('Isto só serve para saídas; o que escolheste são entradas.'); return; }
      fnLoteFechar(); fn(d);
    };
  };
  var bPart = fnBtn('Partilhar…', soSaidas(fnPartilhaJanela), 'small');
  var bTar = fnBtn('Ligar a uma tarefa…', soSaidas(fnTarefaDeVarios), 'small');
  /* A representacao tem dois lados: as saidas sao a despesa, as entradas sao
     o dinheiro a voltar. O botao percebe qual deles e que esta escolhido. */
  var bReemb = fnBtn('Representação…', function(){
    var d = FN.lote.debs(), c = FN.lote.creds();
    if (!d.length && !c.length) { fnAviso('Não há nada escolhido.'); return; }
    fnLoteFechar();
    if (d.length) fnReembolsarJanela(d); else fnReembolsoRecebidoJanela(c);
  }, 'small');
  /* Um pagamento que corresponde a dois movimentos: escolhem-se os dois (ou
     os tres) e liga-se tudo como uma transferencia so. E a mesma pergunta do
     detalhe - «veio de outra conta tua?» - mas para varios de uma vez. */
  var bPar = fnBtn('São a mesma transferência…', function(){
    var ms = FN.lote.escolhidos();
    var sai = ms.filter(function(m){ return Number(m.valor) < 0; });
    var ent = ms.filter(function(m){ return Number(m.valor) > 0; });
    if (!sai.length || !ent.length) { fnAviso('Tem de haver dinheiro a sair e dinheiro a entrar.'); return; }
    var soma = Math.round(ms.reduce(function(t, m){ return t + Number(m.valor); }, 0) * 100) / 100;
    if (Math.abs(soma) > 0.005) {
      fnAviso('As contas não batem: saíram ' + fnEur(-sai.reduce(function(t, m){ return t + Number(m.valor); }, 0)) +
        ' e entraram ' + fnEur(ent.reduce(function(t, m){ return t + Number(m.valor); }, 0)) + '.');
      return;
    }
    fnLoteFechar();
    fnApi('/api/financas/pares', 'POST', { ids: ms.map(function(m){ return m.id; }) }).then(function(r){
      fnAviso((r.ligados || ms.length) + ' movimentos numa transferência só.'); fnMudou();
    }, fnErro);
  }, 'small');
  /* E a outra pergunta do detalhe: alguem a pagar-te. Vale para as entradas. */
  var bAcerto = fnBtn('Alguém pagou-te…', function(){
    var c = FN.lote.creds();
    if (!c.length) { fnAviso('Isto só serve para entradas.'); return; }
    fnLoteFechar(); fnAcertoDeVarios(c);
  }, 'small');
  var avSaidas = h('small', { class: 'fn-nota', style: 'display:none' });
  var bSug = fnBtn('Aceitar as sugestões da IA', function(){ fnLoteApi({ aceitar: true }, 'categorizados'); }, 'small');
  var bApagar = fnBtn('Apagar', function(){
    var n = FN.lote.ids.length;
    fnJanela('Apagar ' + n + ' movimentos?', [h('p', null, 'Saem do Farol. Se voltares a importar o mesmo extrato, voltam a entrar.')],
      [{ txt: 'Apagar', pri: true, fn: function(){ return fnLoteApi({ apagar: true }, 'apagados'); } }]);
  }, 'small danger');

  var j = fnJanela('Escolhidos', [
    h('div', null, [tit, resumo]),
    h('p', { class: 'fn-nota' }, 'Muda-se só o que se mexer aqui; o resto de cada movimento fica como está.'),
    fnCampo('Nome', snome),
    h('small', { class: 'fn-muted', style: 'display:block;margin:-6px 0 2px' },
      'Ficam todos com o mesmo nome, e o texto do extrato de cada um fica por baixo.'),
    h('label', { class: 'fn-check', style: 'margin:0 0 8px' }, [snomeLimpar,
      h('span', null, 'Limpar o nome — ficam só com o texto do extrato')]),
    fnCampo('Entidade', sent),
    h('small', { class: 'fn-muted', style: 'display:block;margin:-6px 0 2px' },
      'De onde são: o restaurante, a empresa, quem prestou o serviço. Ficam todos com a mesma.'),
    h('label', { class: 'fn-check', style: 'margin:0 0 8px' }, [sentLimpar,
      h('span', null, 'Limpar a entidade')]),
    fnCampo('Categoria', sc), fnCampo('Área', sa), fnCampo('Projeto', spj), fnCampo('Evento', sev),
    h('div', { class: 'fn-campo' }, [h('span', null, 'De quem é (agregado) · uma ou mais pessoas'), spe]),
    h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:4px 0' }),
    h('div', { class: 'fn-campo' }, [h('span', null, 'Relacionar todos com uma coisa só'),
      h('div', { class: 'fn-acoes', style: 'flex-wrap:wrap' }, [bPart, bTar, bReemb, bPar, bAcerto]), avSaidas]),
    h('small', { class: 'fn-muted' }, 'A partilha divide estes pagamentos com alguém de uma vez; a tarefa liga-os todos ao mesmo pagamento do Farol; «representação» marca-os todos como despesa de uma empresa. «Mesma transferência» junta saídas e entradas de contas tuas num movimento só de dinheiro — serve para um pagamento que chegou repartido.'),
    h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:4px 0' }),
    h('div', { class: 'fn-acoes', style: 'flex-wrap:wrap' }, [bSug, bApagar])
  ], [{ txt: 'Guardar', pri: true, fn: function(){
    var corpo = {};
    if (snomeLimpar.checked) corpo.titulo = null;
    else if (snome.value.trim()) corpo.titulo = snome.value.trim();
    if (sentLimpar.checked) corpo.entidade = null;
    else if (sent.value.trim()) corpo.entidade = sent.value.trim();
    var c = fnLoteValor(sc); if (c !== undefined) corpo.categoria_id = c;
    var a = fnLoteValor(sa); if (a !== undefined) corpo.context_id = a;
    var p = fnLoteValor(spj); if (p !== undefined) corpo.project_id = p;
    var ev = fnLoteValor(sev); if (ev !== undefined) corpo.event_id = ev;
    if (mexeuP) corpo.person_ids = spe.valor();
    if (!Object.keys(corpo).length) { fnAviso('Não mexeste em nada.'); return false; }
    return fnLoteApi(corpo, 'alterados');
  } }], { folha: true, lado: true });

  FN.lote = {
    j: j, ids: ids, ms: ms || [], limpar: limpar,
    debs: function(){ return FN.lote.ms.filter(function(m){ return FN.mov.sel[m.id] && Number(m.valor) < 0; }); },
    creds: function(){ return FN.lote.ms.filter(function(m){ return FN.mov.sel[m.id] && Number(m.valor) > 0; }); },
    escolhidos: function(){ return FN.lote.ms.filter(function(m){ return FN.mov.sel[m.id]; }); },
    refrescar: function(novosIds, novosMs){
      FN.lote.ids = novosIds; FN.lote.ms = novosMs || FN.lote.ms;
      var n = novosIds.length;
      var tot = FN.lote.ms.filter(function(m){ return FN.mov.sel[m.id]; }).reduce(function(t, m){ return t + Number(m.valor || 0); }, 0);
      tit.textContent = n + (n === 1 ? ' movimento escolhido' : ' movimentos escolhidos');
      resumo.textContent = fnEur(tot, true);
      var d = FN.lote.debs().length;
      bPart.textContent = 'Partilhar…' + (d ? ' (' + d + ')' : '');
      bTar.textContent = 'Ligar a uma tarefa…' + (d ? ' (' + d + ')' : '');
      var c = FN.lote.creds().length;
      bReemb.textContent = (d ? 'Representação… (' + d + ')' : c ? 'Reembolso recebido… (' + c + ')' : 'Representação…');
      bAcerto.textContent = 'Alguém pagou-te…' + (c ? ' (' + c + ')' : '');
      /* A transferencia precisa dos dois lados: sem isso nem vale a pena. */
      var soma = Math.round(FN.lote.escolhidos().reduce(function(t, m){ return t + Number(m.valor || 0); }, 0) * 100) / 100;
      bPar.style.display = (d && c) ? '' : 'none';
      bPar.textContent = 'São a mesma transferência…' + (Math.abs(soma) < 0.005 ? ' (bate certo)' : '');
      avSaidas.style.display = (d && d === n) ? 'none' : 'block';
      avSaidas.textContent = !d && c
        ? 'Só há entradas escolhidas: a representação abre o lado do dinheiro que voltou; partilhar e tarefa só mexem com saídas.'
        : !d
        ? 'Nenhum dos escolhidos é uma saída — estas três só mexem com saídas.'
        : 'Só ' + d + ' dos ' + n + ' escolhidos são saídas; as entradas ficam de fora.';
    }
  };
  FN.lote.refrescar(ids, ms);
  /* Fechar a folha não desfaz a escolha: a barra de cima fica lá com o
     «Alterar os escolhidos…» para se voltar a abrir. */
}

function fnLoteApi(corpo, feito){
  var ids = (FN.lote && FN.lote.ids) || [];
  var limpar = FN.lote && FN.lote.limpar;
  return fnApi('/api/financas/movimentos/lote', 'POST', Object.assign({ ids: ids }, corpo)).then(function(r){
    fnLoteFechar();
    FN.mov.sel = {};
    fnAviso(r.feitos + ' ' + feito + '.');
    if (limpar) limpar();
    fnMudou();
  }, fnErro);
}

/* O painel do movimento: categoria, área, conta corrente, e a reconciliação
   com as despesas do Farol. */
/* Pedir ao CA o reembolso das despesas de representação pagas do bolso:
   escolhem-se as despesas (podem ser de vários meses), o Farol preenche o
   formulário do GAF, cria a tarefa com o formulário e as faturas e prepara
   o email para o email profissional do Marco, que o reencaminha. */
function fnReembolsoCAJanela(){
  var corpo = h('div', null, [h('p', { class: 'fn-muted' }, 'A ler as despesas por apresentar…')]);
  var tot = h('b', null, '0,00 €');
  var ver = h('a', { class: 'btn small', target: '_blank', rel: 'noopener' }, 'Ver formulário');
  var marcas = [];
  var escolhidos = function(){ return marcas.filter(function(x){ return x.cb.checked; }).map(function(x){ return x.m; }); };
  var atualizar = function(){
    var es = escolhidos();
    tot.textContent = fnEur(es.reduce(function(t, m){ return t + m.valor_ca; }, 0));
    ver.href = es.length ? '/api/financas/reembolso-ca/formulario.pdf?ids=' + es.map(function(m){ return m.id; }).join(',') : '#';
    ver.style.pointerEvents = es.length ? '' : 'none'; ver.style.opacity = es.length ? '' : '.5';
  };
  apiGestao('/api/financas/reembolso-ca?pendentes=1').then(function(d){
    corpo.innerHTML = '';
    var ms = d.movimentos || [];
    corpo.appendChild(h('p', { class: 'fn-muted', style: 'margin:0 0 8px' }, 'Despesas de representação do Crédito Agrícola pagas do teu bolso e ainda não apresentadas. Escolhe as que vão neste pedido: podem ser de vários meses.'));
    if (!ms.length) { corpo.appendChild(h('p', null, 'Não há despesas por apresentar.')); return; }
    var lista = h('div', { style: 'display:flex;flex-direction:column;gap:4px;max-height:50vh;overflow:auto' });
    ms.forEach(function(m){
      var cb = h('input', { type: 'checkbox' }); cb.checked = true; cb.addEventListener('change', atualizar);
      marcas.push({ cb: cb, m: m });
      lista.appendChild(h('label', { class: 'fn-check', style: 'display:grid;grid-template-columns:auto 70px 1fr auto;gap:8px;align-items:center;margin:0' }, [cb,
        h('span', { class: 'fn-muted' }, fnData(m.data)),
        h('span', null, [m.nome, h('small', { class: 'fn-muted', style: 'display:block' }, m.tipo + ' · talão de ' + m.mes_talao.split('-').reverse().join('/') + ' · ' + (m.n_docs ? m.n_docs + ' fatura(s)' : '⚠ sem fatura anexada'))]),
        h('b', null, fnEur(m.valor_ca))]));
    });
    corpo.appendChild(lista);
    corpo.appendChild(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:10px' }, [ver, h('span', null, ['Total: ', tot])]));
    atualizar();
  }, function(e){ corpo.innerHTML = ''; corpo.appendChild(h('p', null, (e && e.message) || 'Não foi possível ler as despesas.')); });
  fnJanela('Pedir reembolso ao CA', corpo, [{ txt: 'Criar pedido e preparar email', pri: true, fn: function(){
    var es = escolhidos();
    if (!es.length) { fnErro(new Error('Escolhe pelo menos uma despesa.')); return false; }
    return fnReembolsoCACriar(es).then(function(){ return true; }, function(e){ fnErro(e); return false; });
  } }], { largo: true });
}
function fnReembolsoCACriar(es){
  var ids = es.map(function(m){ return m.id; }).join(',');
  var J = function(u, m, b){ return apiGestao(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); };
  var d, tid, dest;
  return Promise.all([apiGestao('/api/financas/reembolso-ca?ids=' + ids), apiGestao('/api/destinatarios')]).then(function(r){
    d = r[0];
    dest = ((r[1] && (r[1].destinatarios || r[1])) || []).filter(function(x){ return /reembolso/i.test(x.nome || ''); })[0];
    var quando = d.mes_texto ? d.mes_texto + ' ' + d.ano : (d.mes ? String(d.mes).padStart(2, '0') + '/' + d.ano : '');
    var notas = d.movimentos.map(function(m){
      return '- ' + fnData(m.data) + ' · ' + m.nome + ' · ' + m.tipo + ' · ' + fnEur(m.valor_ca); }).join('\n') +
      '\n\nTotal: ' + fnEur(d.total) + '\n[movimentos:' + ids + ']';
    return J('/api/gestao/tarefas', 'POST', { title: 'Reembolso de Despesas CA ' + quando, due_on: new Date().toISOString().slice(0, 10), context_id: 8, notes: notas });
  }).then(function(){
    return apiGestao('/api/gestao').then(function(g){
      var t = (g.tasks || []).filter(function(x){ return /^Reembolso de Despesas CA/.test(x.title) && /\[movimentos:/.test(x.notes || '') && (x.notes || '').indexOf('[movimentos:' + ids + ']') >= 0; }).sort(function(a, b){ return b.id - a.id; })[0];
      if (!t) throw new Error('A tarefa não ficou criada.');
      tid = t.id;
      return dest ? J('/api/gestao/tarefas/' + tid, 'PATCH', { destinatario_id: dest.id }) : null;
    });
  }).then(function(){
    return fetch('/api/financas/reembolso-ca/formulario.pdf?ids=' + ids, { credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error('O formulário não foi gerado.'); return r.blob(); });
  }).then(function(b){
    var fd = new FormData(); fd.append('ficheiro', new File([b], d.ficheiro || 'Reembolso de Despesas - 1158 Marco Bastos.pdf', { type: 'application/pdf' })); fd.append('papel', 'anexo');
    return fetch('/api/tarefas/' + tid + '/anexo', { method: 'POST', body: fd, credentials: 'same-origin' });
  }).then(function(){
    return Promise.all((d.documentos || []).map(function(doc){ return J('/api/documentos/' + doc.id + '/relacionar', 'POST', { tipo: 'tarefa', item_id: tid, papel: 'fatura' }).catch(function(){}); }));
  }).then(function(){
    return J('/api/financas/movimentos/reembolsar', 'POST', { ids: es.map(function(m){ return m.id; }), empresa_id: d.empresa, estado: 'apresentado' });
  }).then(function(){
    FN.cache = {};
    if (typeof toast === 'function') toast('Pedido criado: formulário e ' + (d.documentos || []).length + ' fatura(s) na tarefa.');
    return apiGestao('/api/emails/tarefa/' + tid + '/preparar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function(p){
      if (typeof emJanelaEnvio === 'function' && p && p.destinatario) { if (typeof emEstilo === 'function') emEstilo(); emJanelaEnvio(tid, p, {}); }
      else if (typeof tfAbrir === 'function') tfAbrir(tid);
    }, function(){ if (typeof tfAbrir === 'function') tfAbrir(tid); });
  });
}
/* Presentes pagos por este movimento: ver e acrescentar (para quem, o quê,
   quanto). Entra logo nos Presentes da ocasião escolhida. */
function fnMovPresentes(m){
  var caixa = h('div', { class: 'fn-campo' }, [h('span', null, 'Presentes')]);
  var lista = h('div', { style: 'display:flex;flex-direction:column;gap:4px;margin:2px 0 6px' });
  var form = h('div', { style: 'display:none;flex-direction:column;gap:6px;border:1px solid var(--line);border-radius:10px;padding:8px;margin-bottom:6px' });
  var dados = null;
  var ler = function(){
    lista.innerHTML = '';
    apiGestao('/api/presentes/do-movimento/' + m.id).then(function(r){
      dados = r;
      var ps = r.presentes || [];
      if (!ps.length) lista.appendChild(h('small', { class: 'fn-muted' }, 'Não está ligado a nenhum presente.'));
      ps.forEach(function(x){
        lista.appendChild(h('div', { style: 'display:flex;justify-content:space-between;gap:8px;font-size:.8125rem' }, [
          h('span', null, ['🎁 ', h('b', null, x.destinatario || '—'), ' · ' + x.titulo + (x.ocasiao ? ' · ' + x.ocasiao : '') + (x.de_quem ? ' · de ' + x.de_quem : '')]),
          h('span', null, x.preco != null ? fnEur(x.preco) : '')]));
      });
      var soma = ps.reduce(function(t, x){ return t + (x.preco || 0); }, 0);
      if (ps.length) lista.appendChild(h('small', { class: 'fn-muted' }, 'Somam ' + fnEur(soma) + ' de ' + fnEur(Math.abs(m.valor)) + '.'));
    }, function(){ lista.appendChild(h('small', { class: 'fn-muted' }, 'Não foi possível ler os presentes.')); });
  };
  var abrir = function(){
    if (!dados) return;
    form.innerHTML = ''; form.style.display = 'flex';
    var ps = dados.presentes || [];
    var resto = Math.max(0, Math.round((Math.abs(m.valor) - ps.reduce(function(t, x){ return t + (x.preco || 0); }, 0)) * 100) / 100);
    var sD = h('select', { class: 'fn-in' }, [h('option', { value: '' }, '— para quem —')].concat((dados.destinatarios || []).map(function(d){ return h('option', { value: d.id }, d.nome); })));
    sD.appendChild(h('option', { value: 'novo' }, '+ Pessoa nova…'));
    var iNovo = h('input', { class: 'fn-in', placeholder: 'Nome da pessoa nova', style: 'display:none' });
    sD.addEventListener('change', function(){ iNovo.style.display = sD.value === 'novo' ? '' : 'none'; });
    var iT = h('input', { class: 'fn-in', placeholder: 'O que é (ex.: Bilhetes para o espetáculo Candlelight)', value: (m.titulo || '').replace(/^Presentes? de Natal\s*—\s*/i, '') });
    var iV = h('input', { class: 'fn-in', inputmode: 'decimal', value: String(resto).replace('.', ','), style: 'max-width:120px' });
    var iDe = h('input', { class: 'fn-in', placeholder: 'De quem (ex.: Marco e Lu)', value: 'Marco e Lu' });
    var sO = h('select', { class: 'fn-in' }, [h('option', { value: '' }, '— sem ocasião —')].concat((dados.ocasioes || []).map(function(o){ return h('option', { value: o.id }, o.nome); })));
    var perto = (dados.ocasioes || []).filter(function(o){ return o.data && Math.abs(new Date(o.data) - new Date(m.data)) < 45 * 864e5; })[0];
    if (perto) sO.value = perto.id;
    form.appendChild(h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, [sD, iNovo, sO]));
    form.appendChild(iT);
    form.appendChild(h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, [iV, iDe]));
    form.appendChild(h('div', { style: 'display:flex;gap:6px' }, [
      fnBtn('Juntar ao presente', function(){
        var corpo = { titulo: iT.value.trim(), preco: Number(String(iV.value).replace(/\s/g, '').replace(',', '.')) || null, de_quem: iDe.value.trim(),
          estado: 'entregue', movimento_id: m.id, ocasiao_id: sO.value ? Number(sO.value) : null };
        if (sD.value === 'novo') { if (!iNovo.value.trim()) return fnErro(new Error('Escreve o nome da pessoa.')); corpo.destinatario_nome = iNovo.value.trim(); }
        else if (sD.value) corpo.destinatario_id = Number(sD.value);
        else return fnErro(new Error('Escolhe para quem é.'));
        if (!corpo.titulo) return fnErro(new Error('Escreve o que é o presente.'));
        apiGestao('/api/presentes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
          .then(function(){ form.style.display = 'none'; ler(); if (typeof toast === 'function') toast('Presente guardado.'); }, fnErro);
      }, 'small primary'),
      fnBtn('Cancelar', function(){ form.style.display = 'none'; }, 'small')]));
  };
  caixa.appendChild(lista);
  caixa.appendChild(form);
  caixa.appendChild(h('div', null, [fnBtn('+ Juntar a um presente…', abrir, 'small')]));
  ler();
  return caixa;
}
/* Os papéis do movimento (talão, fatura, comprovativo): ver e anexar. */
function fnMovDocumentos(m){
  var caixa = h('div', { class: 'fn-campo' }, [h('span', null, 'Documentos')]);
  var lista = h('div', { style: 'display:flex;flex-direction:column;gap:4px;margin:2px 0 6px' });
  var inp = h('input', { type: 'file', multiple: true, accept: 'image/*,application/pdf', style: 'display:none' });
  var ler = function(){
    lista.innerHTML = '';
    apiGestao('/api/anexos/movimento/' + m.id).then(function(r){
      var ds = r.documentos || [];
      if (!ds.length) lista.appendChild(h('small', { class: 'fn-muted' }, 'Sem documentos.'));
      ds.forEach(function(d){
        var nome = d.name || ('documento ' + d.id);
        lista.appendChild(d.inbox_id
          ? h('a', { href: '/api/inbox/' + d.inbox_id + '/ficheiro', target: '_blank', rel: 'noopener', style: 'font-size:.8125rem' }, '📎 ' + nome + (d.de === 'despesa' ? ' (da despesa)' : ''))
          : h('small', null, '📎 ' + nome + ' (sem ficheiro)'));
      });
    }, function(){ lista.appendChild(h('small', { class: 'fn-muted' }, 'Não foi possível ler os documentos.')); });
  };
  inp.addEventListener('change', function(){
    var fs = Array.prototype.slice.call(inp.files || []); if (!fs.length) return;
    Promise.all(fs.map(function(f){ var fd = new FormData(); fd.append('ficheiro', f); fd.append('papel', 'anexo');
      return fetch('/api/anexos/movimento/' + m.id + '/ficheiro', { method: 'POST', body: fd, credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error('Falhou o envio de ' + f.name); }); }))
      .then(ler, fnErro).then(function(){ inp.value = ''; });
  });
  caixa.appendChild(lista);
  caixa.appendChild(h('div', null, [inp, fnBtn('Anexar ficheiro…', function(){ inp.click(); }, 'small')]));
  ler();
  return caixa;
}
/* Se o movimento entra ou não nas despesas e receitas do mês, e porquê. */
function fnMovNoMes(m){
  var c = m.categoria_id ? fnCat(m.categoria_id) : null;
  var porque = m.fora_mes ? 'marcado «não conta no mês»'
    : m.ev_fora_mes ? 'o evento «' + (m.evento || '') + '» está fora do mês'
    : m.natureza === 'transferencia' ? 'a categoria' + (c ? ' «' + c.nome + '»' : '') + ' é de transferência'
    : m.natureza === 'financiamento' ? 'a categoria' + (c ? ' «' + c.nome + '»' : '') + ' é de financiamento'
    : m.natureza === 'acerto' ? 'é um acerto de conta corrente' : '';
  var dentro = !porque;
  return h('div', { style: 'margin-top:6px;font-size:.8125rem;display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, [
    h('span', { class: 'fn-pill ' + (dentro ? 'good' : 'tr') }, dentro ? '✓ Conta no mês' : '⊘ Não conta no mês'),
    h('span', { class: 'fn-muted' }, dentro ? 'entra nas ' + (m.valor < 0 ? 'despesas' : 'receitas') + ', orçamentos e resumos mensais' : porque + ' — fica fora dos totais, orçamentos e resumos do mês')]);
}
function fnPainelMov(p, m, emJanela){
  var conta = fnConta(m.conta_id);
  if (!emJanela) p.appendChild(h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('h3', { style: 'font-size:1.05rem' }, 'Movimento'), h('button', { type: 'button', class: 'btn small', onclick: function(){ FN.mov.aberto = null; fnRender('financas'); } }, 'Fechar')]));
  p.appendChild(h('div', { class: 'fn-caixa', style: 'background:var(--surface-2)' }, [
    h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, fnMovNome(m)), h('b', { class: 'fn-n ' + (m.valor > 0 ? 'fn-good' : '') }, fnEur(m.valor, true))]),
    fnMovOrig(m) ? h('small', { class: 'fn-orig' }, fnMovOrig(m)) : null,
    h('div', { class: 'fn-mov-conta', style: 'font-size:.8125rem;margin:2px 0' }, ['Conta: ', h('b', null, conta ? conta.nome : (m.conta || '—')),
      conta && (conta.banco || conta.tipo) ? h('span', { class: 'fn-muted' }, ' · ' + [conta.banco, conta.tipo].filter(Boolean).join(' · ')) : null]),
    h('small', { class: 'fn-muted' }, fnData(m.data) + (m.saldo != null ? ' · saldo ' + fnEur(m.saldo) : '') + (m.categoria_fonte ? ' · categoria: ' + ({ regra: 'regra', tu: 'escolhida por ti', 'tu-corrigiu': 'corrigida por ti', 'ia-aceite': 'sugestão aceite', par: 'transferência ligada' }[m.categoria_fonte] || m.categoria_fonte) : '')),
    m.nota ? h('small', null, 'Nota: ' + m.nota) : null,
    fnMovNoMes(m)]));

  var sc = fnSelCategorias(m.categoria_id || m.ia_categoria_id);
  /* Sem área própria, vale a da conta: diz-se qual é. */
  var ctxConta = conta && conta.context_id ? fnCtx(conta.context_id) : null;
  var sa = fnSelAreas(m.context_id, ctxConta ? '— a da conta: ' + ctxConta.name + ' —' : '— sem área —');
  var spj = fnSelProjetos(m.project_id);
  var sev = fnSelEventos(m.event_id);
  var spe = fnEscolhaPessoas(fnIdsPessoas(m));
  spe.style.gridTemplateColumns = 'repeat(auto-fill,minmax(150px,1fr))';
  /* O nome que se le na lista. Vazio, fica o do extrato - a descricao do banco
     nao se apaga nunca, so passa para baixo. */
  var titulo = h('input', { class: 'fn-in', value: m.titulo || '', placeholder: m.descricao });
  /* De onde e: o restaurante, a empresa, o servico. Completa-se com as que ja
     se usaram, para nao haver tres grafias da mesma casa. */
  var ent = fnCampoEntidade(m.entidade);
  var nota = h('input', { class: 'fn-in', value: m.nota || '', placeholder: 'Nota' });
  var regra = h('input', { type: 'checkbox' });
  var padrao = h('input', { class: 'fn-in', value: fnChaveDesc(m.descricao), 'aria-label': 'Texto da regra' });
  var minhas = (m.partes || []).filter(function(x){ return !x.pessoa_id && x.categoria_id; });
  var catCampo = fnCampo('Categoria' + (!m.categoria_id && m.ia_categoria_id ? ' (sugerida)' : '') + (minhas.length > 1 ? ' (a maior parte)' : ''), sc);
  p.appendChild(fnCampo('Nome', titulo));
  p.appendChild(h('small', { class: 'fn-muted', style: 'display:block;margin:-6px 0 8px' },
    'Em branco fica o texto do extrato. Dando-lhe um nome, é esse que se lê e o do extrato fica por baixo — procura-se pelos dois.'));
  p.appendChild(fnCampo('Entidade', ent));
  p.appendChild(h('small', { class: 'fn-muted', style: 'display:block;margin:-6px 0 8px' },
    'De onde é o movimento: o restaurante, a empresa, quem prestou o serviço. Também se procura por aqui.'));
  p.appendChild(h('div', { class: 'fn-campos' }, [catCampo, fnCampo('Área', sa)]));
  if (m.valor !== 0) p.appendChild(h('div', { class: 'fn-acoes', style: 'margin-top:-4px' }, [
    minhas.length > 1 ? h('small', { class: 'fn-muted' }, 'Repartido: ' + minhas.map(function(x){ return fnCatNome(x.categoria_id, true) + ' ' + fnEur(Math.abs(x.valor)); }).join(' · ')) : null,
    fnBtn(minhas.length > 1 ? 'Alterar as categorias…' : 'Repartir por categorias…', function(){ fnCategoriasJanela(m); }, 'small')]));
  p.appendChild(h('div', { class: 'fn-campos' }, [fnCampo('Projeto', spj), fnCampo('Evento', sev)]));
  /* Fora do mês: grava logo, sem esperar pelo Guardar. */
  var fora = h('input', { type: 'checkbox' }); fora.checked = !!m.fora_mes;
  fora.addEventListener('change', function(){
    fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { fora_mes: fora.checked }).then(function(){ m.fora_mes = fora.checked; fnMovAtualizar(m.id); }, function(e){ fora.checked = !fora.checked; fnErro(e); });
  });
  p.appendChild(h('label', { class: 'fn-check', style: 'margin:0 0 4px' }, [fora, h('span', null, 'Não conta nas despesas e receitas do mês')]));
  p.appendChild(h('small', { class: 'fn-muted', style: 'display:block;margin:-2px 0 10px' }, m.ev_fora_mes
    ? 'Já fica fora do mês pelo evento «' + (m.evento || '') + '».'
    : 'Para gastos ou entradas pontuais (uma compra de casa, um casamento) que estragam a leitura do mês. Continua a ver-se aqui e nos eventos.'));
  /* O mês a que se refere: grava logo. */
  var mref = h('input', { type: 'month', class: 'fn-in', value: m.mes_ref || '', style: 'max-width:180px' });
  mref.addEventListener('change', function(){
    fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { mes_ref: mref.value || null }).then(function(){ m.mes_ref = mref.value || null; FN.cache = {}; }, fnErro);
  });
  p.appendChild(h('div', { class: 'fn-campo' }, [h('span', null, 'Mês a que se refere'), h('div', { class: 'fn-acoes' }, [mref,
    h('small', { class: 'fn-muted' }, 'Em branco conta no mês em que saiu do banco. Útil para contas pagas com atraso ou dois meses de uma vez.')])]));
  p.appendChild(h('div', { class: 'fn-campo' }, [h('span', null, 'De quem é (agregado) · uma ou mais pessoas'), spe]));
  p.appendChild(fnCampo('Nota', nota));
  p.appendChild(fnMovDocumentos(m));
  if (m.valor < 0) p.appendChild(fnMovPresentes(m));
  /* A regra só aparece quando se pede. */
  padrao.style.display = 'none';
  regra.addEventListener('change', function(){ padrao.style.display = regra.checked ? '' : 'none'; if (regra.checked) padrao.focus(); });
  p.appendChild(h('label', { class: 'fn-check' }, [regra, 'Criar regra: quando a descrição tiver']));
  p.appendChild(padrao);
  p.appendChild(h('div', { class: 'fn-acoes' }, [fnBtn('Guardar', function(){
    var corpo = { categoria_id: sc.value ? Number(sc.value) : null, context_id: sa.value ? Number(sa.value) : null, nota: nota.value,
      titulo: titulo.value.trim(), entidade: ent.value.trim(), project_id: spj.value ? Number(spj.value) : null, event_id: sev.value ? Number(sev.value) : null, person_ids: spe.valor(),
      aceite: !m.categoria_id && m.ia_categoria_id && String(m.ia_categoria_id) === sc.value };
    if (regra.checked) { corpo.criar_regra = true; corpo.regra_padrao = padrao.value; }
    var mudouCat = corpo.categoria_id && corpo.categoria_id !== m.categoria_id && !corpo.aceite;
    fnApi('/api/financas/movimentos/' + m.id, 'PATCH', corpo).then(function(){
      fnAviso('Guardado.');
      var depois = corpo.criar_regra ? fnMudou() : fnMovAtualizar(m.id);
      if (mudouCat) Promise.resolve(depois).then(function(){ fnSemelhantes(m, corpo.categoria_id); });
    }, fnErro);
  }, 'primary small')]));

  if (m.valor !== 0) fnPerguntasMov(p, m);
  p.appendChild(h('div', { class: 'fn-acoes', style: 'justify-content:flex-end;margin-top:6px' }, [fnBtn('Apagar movimento', function(){
    fnJanela('Apagar este movimento?', [h('p', null, fnMovNome(m) + ' · ' + fnEur(m.valor))], [{ txt: 'Apagar', pri: true, fn: function(){
      return fnApi('/api/financas/movimentos/' + m.id, 'DELETE').then(function(){ FN.mov.aberto = null; fnMudou(); }, fnErro); } }]);
  }, 'small')]));
}

/* Uma pergunta do movimento: fechada (Não) até se responder Sim. Abre
   sozinha quando já há alguma coisa ligada; fechada, pode mostrar uma dica
   (uma sugestão forte, com o botão para a aceitar). */
function fnPergunta(p, o){
  var corpo = h('div', { class: 'fn-perg-c' });
  var dica = h('div', { class: 'fn-perg-d' });
  var bNao = h('button', { type: 'button', class: 'fn-sn' }, 'Não');
  var bSim = h('button', { type: 'button', class: 'fn-sn' }, 'Sim');
  var desenhado = false;
  var sec = h('div', { class: 'fn-perg' }, [
    h('div', { class: 'fn-perg-l' }, [h('div', { class: 'g' }, [h('b', null, o.titulo), o.resumo ? h('small', { class: 'fn-muted' }, o.resumo) : null]), h('div', { class: 'fn-sn-g' }, [bNao, bSim])]),
    dica, corpo]);
  var por = function(v){
    bSim.classList.toggle('on', v); bNao.classList.toggle('on', !v);
    sec.classList.toggle('sim', v);
    corpo.style.display = v ? '' : 'none';
    dica.style.display = v ? 'none' : '';
    if (v && !desenhado) { desenhado = true; o.desenhar(corpo); }
  };
  bNao.onclick = function(){ por(false); };
  bSim.onclick = function(){ por(true); };
  p.appendChild(sec);
  por(Boolean(o.sim));
  return { dica: dica, abrir: function(){ por(true); }, aberta: function(){ return bSim.classList.contains('on'); } };
}
/* A dica de uma pergunta fechada: «✦ Parece …» com os botões. */
function fnDica(q, texto, pct, botoes){
  clear(q.dica);
  q.dica.appendChild(h('div', { class: 'fn-acoes', style: 'justify-content:space-between;flex-wrap:nowrap;align-items:flex-start' }, [
    h('small', null, [h('span', { class: 'fn-pill ai', style: 'margin-right:6px' }, '✦' + (pct != null ? ' ' + Math.round(pct * 100) + '%' : '')), texto]),
    h('div', { class: 'fn-acoes', style: 'flex:0 0 auto' }, botoes)]));
}

/* As três perguntas do movimento. Uma transferência entre contas tuas não se
   partilha nem é despesa: respondida essa, as outras não aparecem. */
function fnPerguntasMov(p, m){
  var transf = Boolean(m.par_id || m.para_conta_id);
  /* Para uma conta que só serve para identificar (as poupanças das meninas)
     o dinheiro sai de casa e pode ser dividido: as outras perguntas ficam. */
  var contaOutra = fnConta(m.par_id ? m.par_conta_id : m.para_conta_id) || {};
  /* Também as contas das meninas: o dinheiro que lhes vai pode ser de outra
     pessoa pagar (ex.: a roupa do Davi, a pagar pela Ana Lúcia). */
  var paraFora = Boolean((!m.par_id && m.para_conta_id && contaOutra.ativo === false) || (transf && contaOutra.das_meninas));
  var pc = m.par_id ? fnConta(m.par_conta_id) : m.para_conta_id ? fnConta(m.para_conta_id) : null;
  var q1 = fnPergunta(p, { titulo: m.valor < 0 ? 'Foi para outra conta tua?' : 'Veio de outra conta tua?', sim: transf,
    resumo: transf ? (m.valor < 0 ? 'Para ' : 'De ') + (pc ? pc.nome : 'outra conta') + ' · não conta como despesa nem receita' : null,
    desenhar: function(c){ fnPainelPar(c, m); } });
  if (transf && !paraFora) return;
  if (!transf) apiGestao('/api/financas/movimentos/' + m.id + '/pares').then(function(r){
    var o = (r.pares || [])[0];
    if (!o || o.confianca < 0.6 || q1.aberta()) return;
    fnDica(q1, 'Parece ' + (m.valor < 0 ? 'ir para ' : 'vir de ') + o.conta + ' (' + fnData(o.data) + ').', o.confianca, [
      fnBtn('Ligar', function(){
        var par = m.valor < 0 ? { saida: m.id, entrada: o.id } : { saida: o.id, entrada: m.id };
        fnApi('/api/financas/pares', 'POST', par).then(function(x){ if (x.erros && x.erros.length) return fnAviso(x.erros[0]); fnAviso('Ligado.'); fnMudou(); }, fnErro);
      }, 'primary small'), fnBtn('Ver', function(){ q1.abrir(); }, 'small')]);
  }, function(){});

  /* Pagamento: a tarefa (cadeia única tarefa → despesa → movimento) e, se não
     for de nenhuma tarefa, a despesa do Farol. */
  var t = m.tarefa;
  var resumo2 = t ? (t.tipo === 'pagamento' ? 'Pagamento: ' : 'Tarefa: ') + t.title : m.expense_id ? 'Despesa: ' + (m.despesa || 'do Farol') : null;
  var q2 = fnPergunta(p, { titulo: m.valor < 0 ? 'Pagou uma tarefa ou despesa?' : 'É de uma tarefa?', sim: Boolean(t || m.expense_id), resumo: resumo2,
    desenhar: function(c){ fnPainelTarefa(c, m); if (m.valor < 0 && !(t && t.tipo === 'pagamento' && (t.ligada ? t.paid_on : t.expense_id && t.expense_id === m.expense_id))) fnPainelDespesa(c, m); } });
  if (!t && !m.expense_id) apiGestao('/api/financas/movimentos/' + m.id + '/tarefas').then(function(r){
    var x = (r.sugestoes || [])[0];
    if (!x || x.score < 0.8 || q2.aberta()) return;
    var pag = x.tipo === 'pagamento', paga = Boolean(x.paid_on) || x.status === 'concluida';
    fnDica(q2, (m.valor < 0 ? 'Parece pagar «' : 'Parece ser de «') + x.title + '» (' + (x.porque || []).join(' · ') + ').', x.score, [
      fnBtn(pag && !paga ? 'Ligar e marcar paga' : 'Ligar', function(){ fnLigarTarefa(m, x.id); }, 'primary small'), fnBtn('Ver', function(){ q2.abrir(); }, 'small')]);
  }, function(){});

  /* Partilhas e acertos. */
  var outros = (m.partes || []).filter(function(x){ return x.pessoa_id; });
  var tem3 = Boolean(outros.length || m.repres_empresa_id || m.cc_pessoa_id || (m.valor < 0 && m.despesa_splitwise));
  var resumo3 = m.repres_empresa_id ? 'A divisão é da despesa de representação'
    : outros.length ? 'Dividido com ' + outros.map(function(x){ return (x.pessoa || '').split(' ')[0]; }).join(', ')
    : m.cc_pessoa_id ? (m.valor > 0 ? 'Acerto · ' : 'Empréstimo devolvido · ') + m.cc_pessoa
    : m.valor < 0 && m.despesa_splitwise ? 'Dividida no Splitwise' : null;
  /* A representação tem pergunta sua: estava escondida dentro da das
     partilhas e ninguém lá ia dar. Só faz sentido no que sai da conta. */
  if (m.valor < 0) fnPergunta(p, {
    titulo: 'É uma despesa de representação?',
    sim: Boolean(m.repres_empresa_id),
    resumo: m.repres_empresa_id ? fnRepNome(m.repres_estado, m.repres_cartao) + ' · ' + (m.repres_empresa || '') : null,
    desenhar: function(c){ fnPainelRepres(c, m); } });
  /* O outro lado: uma entrada pode ser o dinheiro da empresa a voltar. */
  if (m.valor > 0) fnPergunta(p, {
    titulo: 'É um reembolso de despesas de representação?',
    sim: false,
    desenhar: function(c){
      c.appendChild(h('p', { class: 'fn-nota' },
        'Se este dinheiro é a empresa a devolver-te o que adiantaste, diz quais são as despesas: elas passam a «Reembolsado» e a conta corrente dela desce.'));
      c.appendChild(h('div', { class: 'fn-acoes' }, [
        fnBtn('Dizer que despesas paga…', function(){ fnReembolsoRecebidoJanela([m]); }, 'primary small')]));
    } });

  var q3 = fnPergunta(p, { titulo: m.valor < 0 ? 'É partilhado ou um acerto com alguém?' : 'É alguém a pagar-te (acerto ou reembolso)?', sim: tem3, resumo: resumo3,
    desenhar: function(c){ fnPainelPartilhas(c, m); } });
  if (!tem3 && m.reembolso) fnDica(q3, 'Parece um reembolso de ' + m.reembolso.nome + '.', null, [
    fnBtn('Sim, é', function(){ fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { cc_pessoa_id: m.reembolso.pessoa_id }).then(function(){ fnAviso('Reembolso de ' + m.reembolso.nome + '.'); fnMudou(); }, fnErro); }, 'primary small'),
    fnBtn('Ver', function(){ q3.abrir(); }, 'small')]);
  else if (!tem3 && m.divisao) fnDica(q3, 'Parece a parte de «' + m.divisao.descricao + '».', m.divisao.confianca, [
    fnBtn('Dividir e ligar', function(){ fnAceitarDivisao(m.id, m.divisao); }, 'primary small'), fnBtn('Ver', function(){ q3.abrir(); }, 'small')]);
}

/* Sem tarefa: a despesa do Farol que este movimento pagou (ligar a uma que
   já existe, ou criá-la). */
function fnPainelDespesa(p, m){
  p.appendChild(h('div', { class: 'mono', style: 'margin-top:4px' }, m.tarefa ? 'Despesa do Farol' : 'Se não é de nenhuma tarefa · despesa do Farol'));
  if (m.expense_id){
    p.appendChild(h('div', { class: 'fn-caixa melhor' }, [h('b', null, m.despesa || 'Despesa'),
      h('small', { class: 'fn-muted' }, (m.despesa_papel ? 'Com papel na caixa. ' : '') + (m.despesa_splitwise ? 'Dividida no Splitwise.' : '')),
      h('div', { class: 'fn-acoes' }, [fnBtn('Desligar', function(){ fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { expense_id: null }).then(function(){ fnMudou(); }, fnErro); }, 'small')])]));
    return;
  }
  var cx = h('div', { class: 'fn-lista' }, [h('p', { class: 'fn-nota' }, 'A procurar…')]);
  p.appendChild(cx);
  apiGestao('/api/financas/movimentos/' + m.id + '/candidatos').then(function(r){
    clear(cx);
    if (!r.candidatos.length) cx.appendChild(h('p', { class: 'fn-nota' }, 'Nenhuma despesa do Farol com este valor perto desta data.'));
    r.candidatos.forEach(function(e, i){
      cx.appendChild(h('div', { class: 'fn-caixa' + (i === 0 ? ' melhor' : ''), style: 'margin-bottom:6px' }, [
        h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, e.description), h('span', { class: 'fn-pill ai' }, '✦ ' + Math.round(e.confianca * 100) + '%')]),
        h('small', { class: 'fn-muted' }, fnData(e.spent_on) + ' · ' + fnEur(e.amount) + (e.de_pagamento ? ' · de um pagamento' : '') + (e.tem_papel ? ' · com papel' : '')),
        h('div', { class: 'fn-acoes' }, [fnBtn('Ligar', function(){ fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { expense_id: e.id }).then(function(){ fnAviso('Ligado.'); fnMudou(); }, fnErro); }, 'primary small'),
          h('span', { class: 'fn-nota' }, Math.abs(e.dias) === 0 ? 'mesmo dia' : Math.abs(e.dias) + (Math.abs(e.dias) === 1 ? ' dia' : ' dias'))])]));
    });
    cx.appendChild(fnBtn('Não é nenhuma · criar a despesa', function(){
      fnApi('/api/financas/movimentos/' + m.id + '/despesa', 'POST', {}).then(function(){ fnAviso('Despesa criada e ligada.'); fnMudou(); }, fnErro);
    }, 'small'));
    cx.appendChild(h('p', { class: 'fn-nota', style: 'margin-top:6px' }, 'Ligar não cria nada novo: o movimento do banco passa a ser a prova de que a despesa foi paga, e a despesa deixa de contar duas vezes.'));
  }, function(e){ clear(cx); cx.appendChild(h('p', { class: 'fn-nota' }, e.message)); });
}
/* Tarefa do movimento: o pagamento que ele pagou (tarefa → despesa →
   movimento) ou uma tarefa a que diz respeito. Ligar a um pagamento por
   pagar marca-o pago com a data e o valor do banco. */
function fnPainelTarefa(p, m){
  var t = m.tarefa;
  if (t) {
    var pag = t.tipo === 'pagamento';
    var est = pag ? (t.paid_on ? 'paga a ' + fnData(t.paid_on) + (t.paid_amount != null ? ' · ' + fnEur(Number(t.paid_amount)) : '') : 'por pagar')
      : ({ aberta: 'aberta', em_curso: 'em curso', a_espera: 'à espera', concluida: 'concluída' }[t.status] || t.status);
    p.appendChild(h('div', { class: 'fn-caixa melhor' }, [
      h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, t.title), h('span', { class: 'fn-pill ' + (pag ? 'good' : 'tr') }, pag ? 'pagamento' : 'tarefa')]),
      h('small', { class: 'fn-muted' }, [est, t.docs ? t.docs + (t.docs === 1 ? ' papel' : ' papéis') : null,
        pag && m.expense_id && (t.expense_id === m.expense_id || t.ligada) ? 'com a despesa da tarefa' + (m.despesa ? ' («' + m.despesa + '»)' : '') : null,
        t.ligada ? null : 'ligada pela despesa'].filter(Boolean).join(' · ')),
      h('div', { class: 'fn-acoes' }, [
        fnBtn('Abrir a tarefa', function(){ fnAbrirTarefa(t.id); }, 'small'),
        t.ligada ? null : fnBtn('Confirmar', function(){ fnLigarTarefa(m, t.id); }, 'primary small'),
        fnBtn(t.ligada ? 'Desligar' : 'Não é esta', function(){
          fnApi('/api/financas/movimentos/' + m.id + '/tarefa', 'DELETE').then(function(){ fnAviso('Desligada.'); fnMudou(); }, fnErro);
        }, 'small')])]));
    return;
  }
  var cx = h('div', { class: 'fn-lista' }, [h('p', { class: 'fn-nota' }, 'A procurar tarefas…')]);
  p.appendChild(cx);
  apiGestao('/api/financas/movimentos/' + m.id + '/tarefas').then(function(r){
    clear(cx);
    if (r.sugestoes.length) r.sugestoes.forEach(function(x, i){ cx.appendChild(fnCartaoTarefa(m, x, i === 0)); });
    else cx.appendChild(h('p', { class: 'fn-nota' }, 'Nenhuma tarefa parece ser deste movimento (valor, nome de quem recebeu, data, área).'));
    var iaBox = h('div');
    cx.appendChild(h('div', { class: 'fn-acoes' }, [
      fnBtn('Escolher da lista' + (r.area && r.area.nome ? ' · ' + r.area.nome : '') + '…', function(){ fnTarefasJanela(m, r); }, 'small'),
      r.ia ? fnBtn('✦ Perguntar à IA', function(){
        clear(iaBox); iaBox.appendChild(h('p', { class: 'fn-nota' }, 'A IA está a ver as tarefas…'));
        apiGestao('/api/financas/movimentos/' + m.id + '/tarefas/ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function(x){
          clear(iaBox);
          if (x.tarefa) iaBox.appendChild(fnCartaoTarefa(m, x.tarefa, true));
          else iaBox.appendChild(h('p', { class: 'fn-nota' }, 'A IA não encontrou nenhuma tarefa deste movimento. Escolhe da lista.'));
        }, function(e){ clear(iaBox); iaBox.appendChild(h('p', { class: 'fn-nota' }, e.message)); });
      }, 'small') : null]));
    cx.appendChild(iaBox);
  }, function(e){ clear(cx); cx.appendChild(h('p', { class: 'fn-nota' }, e.message)); });
}
function fnCartaoTarefa(m, t, melhor, antes, grupo){
  var pag = t.tipo === 'pagamento';
  var paga = Boolean(t.paid_on) || t.status === 'concluida';
  var valor = t.paid_amount != null ? t.paid_amount : t.amount;
  var quando = t.paid_on ? 'paga a ' + fnData(t.paid_on) : t.status === 'concluida' ? 'concluída' : t.due_on ? 'vence a ' + fnData(t.due_on) : 'sem data';
  var porque = t.ia ? t.ia.porque : (t.porque || []).join(' · ');
  var pct = t.ia ? '✦ IA ' + Math.round(t.ia.confianca * 100) + '%' : (t.score ? '✦ ' + Math.round(t.score * 100) + '%' : null);
  return h('div', { class: 'fn-caixa' + (melhor ? ' melhor' : ''), style: 'margin-bottom:6px' }, [
    h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, t.title), pct ? h('span', { class: 'fn-pill ai' }, pct) : null]),
    h('small', { class: 'fn-muted' }, [pag ? 'pagamento' : 'tarefa', t.area, quando, valor != null ? fnEur(valor) : null, t.falta != null ? 'já tem ' + fnEur(t.ja_pago) + ' de outro movimento, falta ' + fnEur(t.falta) : null, t.payee, t.repete ? 'repete' : null,
      t.docs ? t.docs + (t.docs === 1 ? ' papel' : ' papéis') : null].filter(Boolean).join(' · ')),
    porque ? h('small', { class: 'fn-nota', style: 'display:block' }, porque) : null,
    t.outro_mov ? h('small', { class: 'fn-muted' }, 'Já está ligada a outro movimento.') :
      h('div', { class: 'fn-acoes' }, [
        fnBtn((pag && !paga ? 'Ligar e marcar paga' : 'Ligar') + (grupo && grupo.length > 1 ? ' (' + grupo.length + ' movimentos)' : t.falta != null ? ' (parte)' : ''), function(){ if (antes) antes(); fnLigarTarefa(m, t.id, null, grupo); }, (melhor ? 'primary ' : '') + 'small'),
        fnBtn('Abrir', function(){ fnAbrirTarefa(t.id); }, 'small')])]);
}
/* Ligar; se a tarefa e o movimento têm cada um a sua despesa, pergunta-se
   qual fica (não se conta duas vezes). */
function fnLigarTarefa(m, tid, escolha, grupo){
  var outrosG = (grupo || []).map(function(x){ return x.id; }).filter(function(id){ return id !== m.id; });
  return fetch('/api/financas/movimentos/' + m.id + '/tarefa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task_id: tid, despesa: escolha || null, movimentos: outrosG.length ? outrosG : undefined }) })
    .then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(j){
        if (r.status === 409 && j.conflito) { fnConflitoDespesas(m, tid, j.conflito); return; }
        if (outrosG.length) outrosG.forEach(function(id){ fnTocou('/api/financas/movimentos/' + id); });
        if (!r.ok) throw new Error(j.error || 'Não foi possível ligar.');
        fnTocou('/api/financas/movimentos/' + m.id);
        fnAviso(j.movimentos > 1 ? j.movimentos + ' movimentos ligados à tarefa' + (j.pago ? ' (marcada paga com a soma).' : '.') :
          j.parte ? 'Ligada como parte do pagamento.' :
          j.pago ? 'Ligada e marcada paga a ' + fnData(m.data) + ' (' + fnEur(Math.abs(m.valor)) + ').' : 'Ligada.' + (j.apagadas ? ' A despesa a mais saiu.' : ''));
        /* As tarefas do ecrã das Tarefas ficam a par (uma paga mudou). */
        apiGestao('/api/gestao').then(function(d){ window.G = d; }, function(){});
        fnMudou();
      });
    }).catch(fnErro);
}
function fnConflitoDespesas(m, tid, c){
  var caixa = function(titulo, ds){
    var tot = ds.reduce(function(s, d){ return s + Number(d.amount || 0); }, 0);
    return h('div', { class: 'fn-caixa', style: 'margin-bottom:8px' }, [h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, titulo), h('b', { class: 'fn-n' }, fnEur(tot))])]
      .concat(ds.map(function(d){ return h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, [d.description, h('small', null, [fnData(d.spent_on), d.merchant, d.papel ? 'com papel' : null, d.splitwise ? 'no Splitwise' : null].filter(Boolean).join(' · '))]), h('span', { class: 'fn-n' }, fnEur(d.amount))]); })));
  };
  fnJanela('Duas despesas para o mesmo pagamento', [
    h('p', { class: 'fn-nota' }, 'A tarefa já foi paga e tem a sua despesa; o movimento também tem uma. Ficando as duas, o mesmo dinheiro conta duas vezes. Escolhe a que fica: a outra sai (se nada mais precisar dela).'),
    caixa('Da tarefa', c.tarefa || []), caixa('Do movimento', c.movimento ? [c.movimento] : [])], [
    { txt: 'Fica a da tarefa', pri: true, fn: function(){ fnLigarTarefa(m, tid, 'tarefa'); } },
    { txt: 'Fica a do movimento', fn: function(){ fnLigarTarefa(m, tid, 'movimento'); } },
    { txt: 'Ficam as duas', fn: function(){ fnLigarTarefa(m, tid, 'ambas'); } }]);
}
/* Escolher entre as tarefas de uma área (por omissão, a do movimento). */
function fnTarefasJanela(m, r0, grupo){
  var q = h('input', { class: 'fn-in', placeholder: 'Procurar pelo nome ou a quem se paga' });
  var sa = fnSelAreas(r0.area ? r0.area.id : '', '— todas as áreas —');
  var st = h('select', { class: 'fn-sel' }, [h('option', { value: 'pagamentos' }, 'Pagamentos'), h('option', { value: 'todas' }, 'Pagamentos e tarefas')]);
  var se = h('select', { class: 'fn-sel' }, [h('option', { value: 'todas' }, 'Abertas e recentes'), h('option', { value: 'abertas' }, 'Só abertas')]);
  var lista = h('div', { class: 'fn-lista', style: 'max-height:55vh;overflow:auto' });
  var j;
  var desenhar = function(ts){
    clear(lista);
    if (!ts.length) { lista.appendChild(h('p', { class: 'fn-nota' }, 'Nenhuma tarefa com estes filtros.')); return; }
    ts.forEach(function(t, i){ lista.appendChild(fnCartaoTarefa(m, t, Boolean(grupo) && i === 0, function(){ j.fechar(); }, grupo)); });
  };
  var vez = 0;
  var ler = function(){
    var n = ++vez;
    lista.style.opacity = '.5';
    apiGestao('/api/financas/movimentos/' + m.id + '/tarefas?' + fnQs({ q: q.value.trim(), area: sa.value || 'todas', tipo: st.value, estado: se.value })).then(function(r){
      if (n !== vez) return;
      lista.style.opacity = '';
      desenhar(r.tarefas);
    }, function(e){ lista.style.opacity = ''; fnErro(e); });
  };
  var espera;
  q.addEventListener('input', function(){ clearTimeout(espera); espera = setTimeout(ler, 300); });
  [sa, st, se].forEach(function(s){ s.addEventListener('change', ler); });
  var somaG = grupo ? grupo.reduce(function(t, x){ return t + x.valor; }, 0) : m.valor;
  j = fnJanela(grupo && grupo.length > 1 ? 'Tarefa de ' + grupo.length + ' movimentos' : 'Tarefas · ' + fnMovNome(m).slice(0, 40), [
    h('p', { class: 'fn-nota' }, (grupo && grupo.length > 1 ? grupo.map(function(x){ return fnData(x.data) + ' ' + fnEur(x.valor, true); }).join(' + ') + ' = ' + fnEur(somaG, true) + '. Ficam todos ligados à mesma tarefa (paga em partes).'
      : fnData(m.data) + ' · ' + fnEur(m.valor, true) + '.') + ' Primeiro as que mais se parecem com o movimento.'),
    q, h('div', { class: 'fn-campos' }, [fnCampo('Área', sa), fnCampo('Tipo', st), fnCampo('Estado', se)]), lista], []);
  desenhar(r0.tarefas || []);
  var ovs = document.querySelectorAll('.fn-ov'); var mod = ovs.length ? ovs[ovs.length - 1].querySelector('.fn-mod') : null; if (mod) mod.classList.add('largo');
}
/* Vários movimentos para a mesma tarefa (ex.: as duas transferências das
   poupanças das meninas, um pagamento de 100 € feito em 50 + 50). */
function fnTarefaDeVarios(movs){
  var m = movs.slice().sort(function(a, b){ return a.data < b.data ? 1 : -1; })[0];
  apiGestao('/api/financas/movimentos/' + m.id + '/tarefas?tipo=todas&area=todas').then(function(r){ fnTarefasJanela(m, r, movs); }, fnErro);
}
/* Abre o detalhe da tarefa numa folha por cima (aviso.js), fechando antes as
   janelas das Finanças. Sem folha, salta-se para o ecrã das Tarefas. */
function fnAbrirTarefa(id){
  [].slice.call(document.querySelectorAll('.fn-ov')).forEach(function(o){ if (o.parentNode) o.parentNode.removeChild(o); });
  FN.movJanela = null;
  var ir = function(){
    if (typeof avTarefaId === 'function' && avTarefaId(id)) return true;
    return typeof tfIrPara === 'function' && tfIrPara(id);
  };
  if (ir()) return;
  apiGestao('/api/gestao').then(function(d){ window.G = d; if (!ir()) fnAviso('Não encontrei a tarefa.'); }, fnErro);
}
/* Aviso da lista: pagamentos que quase de certeza foram pagos por estes
   movimentos (mesmo valor, nome no banco ou data). */
function fnAvisoTarefas(zona){
  var aviso = h('div');
  zona.appendChild(aviso);
  fnLer('tarefasSug', '/api/financas/tarefas/sugeridas').then(function(r){
    var ps = r.pares || [];
    if (!ps.length || !aviso.isConnected) return;
    aviso.appendChild(h('div', { class: 'fn-banner' }, [h('span', { class: 'fn-pill ai' }, '✦ Tarefas'),
      h('div', { class: 'g' }, [h('b', null, ps.length + (ps.length === 1 ? ' movimento parece' : ' movimentos parecem') + ' pagar uma tarefa de pagamento'),
        h('span', { class: 'fn-muted' }, ' · o mesmo valor, o nome de quem recebeu ou a data.')]),
      fnBtn('Ver e ligar', function(){ fnTarefasLoteJanela(ps); }, 'small')]));
  }, function(){});
}
function fnTarefasLoteJanela(ps){
  var marc = {};
  ps.forEach(function(x, i){ marc[i] = !x.conflito; });
  var cont = h('small', { class: 'fn-muted' });
  var contar = function(){ cont.textContent = Object.keys(marc).filter(function(k){ return marc[k]; }).length + ' escolhidos.'; };
  var lista = h('div', { class: 'fn-lista', style: 'max-height:60vh;overflow:auto' }, ps.map(function(x, i){
    var t = x.tarefa, mv = x.movimento;
    return h('label', { class: 'fn-check', style: 'align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--line)' + (x.conflito ? ';opacity:.7' : '') }, [
      h('input', { type: 'checkbox', checked: !!marc[i], disabled: x.conflito, onchange: function(e){ marc[i] = e.target.checked; contar(); } }),
      h('span', { style: 'flex:1;min-width:0' }, [
        h('span', { style: 'display:flex;gap:8px;justify-content:space-between' }, [h('b', { style: 'font-weight:500' }, t.title), h('b', { class: 'fn-n', style: 'font-weight:500' }, fnEur(-mv.valor))]),
        h('small', { class: 'fn-muted', style: 'display:block' }, fnData(mv.data) + ' · ' + mv.conta + ' · ' + mv.descricao),
        h('small', { class: 'fn-muted', style: 'display:block' }, [t.area, t.paid_on ? 'paga a ' + fnData(t.paid_on) : 'por pagar' + (t.due_on ? ', vence a ' + fnData(t.due_on) : '')].filter(Boolean).join(' · ') + ' · ' + x.porque.join(' · ')),
        x.conflito ? h('span', { class: 'fn-pill warn', style: 'margin-top:2px' }, 'cada um tem a sua despesa: abre o movimento para escolher a que fica')
          : h('span', { class: 'fn-pill ai', style: 'margin-top:2px' }, '✦ ' + Math.round(x.score * 100) + '%' + (t.paid_on ? '' : ' · fica paga'))])]);
  }));
  contar();
  fnJanela('Movimentos e tarefas de pagamento', [h('p', { class: 'fn-nota' }, 'Ligado, o movimento fica com a tarefa e a despesa dela; um pagamento ainda por pagar fica pago com a data e o valor do banco.'), lista, cont],
    [{ txt: 'Ligar os escolhidos', pri: true, fn: function(){
      var pares = ps.filter(function(x, i){ return marc[i]; }).map(function(x){ return { movimento_id: x.movimento.id, task_id: x.tarefa.id }; });
      if (!pares.length) { fnAviso('Nenhum escolhido.'); return false; }
      return fnApi('/api/financas/tarefas/ligar', 'POST', { pares: pares, ids: pares.map(function(x){ return x.movimento_id; }) }).then(function(r){
        fnAviso(r.ligados + ' ligados' + (r.saltados.length ? '; ' + r.saltados.length + ' ficaram por ligar (' + r.saltados[0].motivo + ')' : '') + '.');
        apiGestao('/api/gestao').then(function(d){ window.G = d; }, function(){});
        fnMudou();
      }, fnErro);
    } }]);
  var ovs = document.querySelectorAll('.fn-ov'); var mod = ovs.length ? ovs[ovs.length - 1].querySelector('.fn-mod') : null; if (mod) mod.classList.add('largo');
}
/* Um movimento em várias categorias (parte combustível, parte Via Verde). */
function fnCategoriasJanela(m){
  var outros = (m.partes || []).filter(function(x){ return x.pessoa_id; }).reduce(function(t, x){ return t + Math.abs(x.valor); }, 0);
  var total = Math.round((Math.abs(m.valor) - outros) * 100) / 100;
  var num = function(v){ var n = Number(String(v || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? Math.round(n * 100) / 100 : 0; };
  var txt = function(v){ return v.toFixed(2).replace('.', ','); };
  var nat = m.valor < 0 ? 'despesa' : 'receita';
  var linhas = h('div');
  var resumo = h('p', { class: 'fn-nota' });
  function rows(){ return [].slice.call(linhas.querySelectorAll('.fn-ct-l')); }
  function atualizar(){
    var soma = rows().reduce(function(t, r){ return t + num(r.querySelector('input').value); }, 0);
    var falta = Math.round((total - soma) * 100) / 100;
    resumo.textContent = (outros ? 'A tua parte: ' : 'Total: ') + fnEur(total) + ' · repartido ' + fnEur(soma) + (Math.abs(falta) >= 0.01 ? (falta > 0 ? ' · faltam ' + fnEur(falta) : ' · passa ' + fnEur(-falta)) : ' · certo.');
    resumo.style.color = Math.abs(falta) >= 0.01 ? 'var(--bad)' : '';
  }
  function linha(cat, valor){
    var sc = fnSelCategorias(cat || '', '— categoria —', nat);
    var vi = h('input', { class: 'fn-in', inputmode: 'decimal', value: valor != null ? txt(valor) : '', placeholder: '0,00', style: 'max-width:110px' });
    vi.addEventListener('input', atualizar);
    var row = h('div', { class: 'fn-acoes fn-ct-l', style: 'margin-bottom:6px;flex-wrap:nowrap' }, [sc, vi,
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Tirar', onclick: function(){ row.parentNode.removeChild(row); atualizar(); } }, '×')]);
    linhas.appendChild(row);
  }
  var minhas = (m.partes || []).filter(function(x){ return !x.pessoa_id && x.categoria_id; });
  if (minhas.length > 1) minhas.forEach(function(x){ linha(x.categoria_id, Math.abs(x.valor)); });
  else { linha(m.categoria_id || m.ia_categoria_id, null); linha('', null); }
  fnJanela('Repartir por categorias', [
    h('p', { class: 'fn-nota' }, fnMovNome(m) + ' · ' + fnData(m.data) + ' · ' + fnEur(Math.abs(m.valor)) + (outros ? ' (a parte dos outros, ' + fnEur(outros) + ', fica de fora)' : '') + '.'),
    linhas,
    h('div', { class: 'fn-acoes' }, [fnBtn('+ Categoria', function(){ linha('', null); atualizar(); }, 'small'),
      fnBtn('A última fica com o resto', function(){ var rs = rows(); if (!rs.length) return; var antes = rs.slice(0, -1).reduce(function(t, r){ return t + num(r.querySelector('input').value); }, 0);
        rs[rs.length - 1].querySelector('input').value = txt(Math.max(0, Math.round((total - antes) * 100) / 100)); atualizar(); }, 'small')]),
    resumo,
    h('p', { class: 'fn-nota' }, 'Cada parte conta na sua categoria (nos resumos, na análise e nos orçamentos). Com uma só categoria, o movimento volta a ser normal.')
  ], [{ txt: 'Guardar', pri: true, fn: function(){
    var partes = rows().map(function(r){ return { categoria_id: r.querySelector('select').value ? Number(r.querySelector('select').value) : null, valor: num(r.querySelector('input').value) }; }).filter(function(x){ return x.valor > 0 || x.categoria_id; });
    if (partes.some(function(x){ return !x.categoria_id || !(x.valor > 0); })) { fnAviso('Cada parte precisa de categoria e valor.'); return false; }
    return fnApi('/api/financas/movimentos/' + m.id + '/categorias', 'PUT', { partes: partes }).then(function(r){
      fnAviso(r.partes > 1 ? 'Repartido por ' + r.partes + ' categorias.' : 'Uma só categoria.'); fnMovAtualizar(m.id);
    }, fnErro);
  } }]);
  atualizar();
}

/* Depois de corrigir a categoria: há outros movimentos com o mesmo texto?
   Pergunta-se se vão também (e se fica uma regra para os próximos). */
function fnSemelhantes(m, catId){
  apiGestao('/api/financas/movimentos/' + m.id + '/semelhantes').then(function(r){
    var ms = (r.movimentos || []).filter(function(x){ return x.categoria_id !== catId; });
    if (!ms.length) return;
    var marc = {};
    ms.forEach(function(x){ marc[x.id] = true; });
    var regra = h('input', { type: 'checkbox', checked: true });
    var porCat = {};
    ms.forEach(function(x){ var k = x.categoria_id ? fnCatNome(x.categoria_id, true) : 'sem categoria'; porCat[k] = (porCat[k] || 0) + 1; });
    var lista = h('div', { class: 'fn-lista', style: 'max-height:45vh;overflow:auto' }, ms.map(function(x){
      return h('label', { class: 'fn-check', style: 'padding:4px 0' }, [h('input', { type: 'checkbox', checked: true, onchange: function(e){ marc[x.id] = e.target.checked; } }),
        h('span', { style: 'flex:1;min-width:0' }, [fnData(x.data) + ' · ' + x.descricao, h('small', { class: 'fn-muted', style: 'display:block' }, ((fnConta(x.conta_id) || {}).nome || '') + ' · ' + (x.categoria_id ? fnCatNome(x.categoria_id) : 'sem categoria'))]),
        h('span', { class: 'fn-n' }, fnEur(x.valor, true))]);
    }));
    fnJanela('Mudar também os outros?', [
      h('p', null, 'Há ' + ms.length + (ms.length === 1 ? ' movimento' : ' movimentos') + ' com o mesmo texto («' + r.chave + '») noutra categoria (' + Object.keys(porCat).map(function(k){ return porCat[k] + ' em ' + k; }).join(', ') + '). Passam para «' + fnCatNome(catId) + '»?'),
      lista,
      h('label', { class: 'fn-check' }, [regra, 'E os próximos com este texto também (cria uma regra)'])
    ], [{ txt: 'Mudar os escolhidos', pri: true, fn: function(){
      var ids = Object.keys(marc).filter(function(k){ return marc[k]; }).map(Number);
      if (!ids.length) return true;
      return fnApi('/api/financas/movimentos/lote', 'POST', { ids: ids, categoria_id: catId }).then(function(x){
        var q = regra.checked ? fnApi('/api/financas/regras', 'POST', { padrao: r.chave, categoria_id: catId }).catch(function(){}) : Promise.resolve();
        return q.then(function(){ fnAviso(x.feitos + ' movimentos mudados' + (regra.checked ? ' e regra criada.' : '.')); fnMudou(); });
      }, fnErro);
    } }]);
  }, function(){});
}

/* A representação de um movimento: já marcada, diz em que pé está e deixa
   fazê-la andar; por marcar, pergunta de que empresa é e em que pé — sem
   abrir janela nenhuma, que era o que fazia ninguém dar com isto. */
function fnPainelRepres(p, m){
  if (m.repres_empresa_id){
    var pes = fnRepPes(m.repres_cartao);
    var o = pes.filter(function(y){ return y[0] === (m.repres_estado || pes[0][0]); })[0] || pes[0];
    var cx = h('div', { class: 'fn-caixa melhor' }, [
      h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [
        h('b', null, 'Representação · ' + (m.repres_empresa || '')),
        h('span', { class: 'fn-pill ' + fnRepCor(m.repres_estado) }, o[1])]),
      h('small', { class: 'fn-muted' }, o[2] + ' ' + fnEur(Math.abs(m.valor)) +
        (m.repres_cartao ? ' no cartão de ' + m.repres_empresa + ' — o dinheiro nunca saiu do teu bolso.'
                         : ' adiantados por ti — ficam na conta corrente de ' + m.repres_empresa + ' e não contam como gasto teu.'))]);
    var acoes = h('div', { class: 'fn-acoes', style: 'flex-wrap:wrap' });
    pes.forEach(function(y){
      if (y[0] === o[0]) return;
      acoes.appendChild(fnBtn(y[1], function(){
        /* Como em todo o resto, mudar fecha a folha e refresca a linha. */
        fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { repres_estado: y[0] }).then(function(){
          fnAviso(m.repres_empresa + ': ' + y[1].toLowerCase() + '.');
          fnMovAtualizar(m.id);
        }, fnErro);
      }, 'small'));
    });
    acoes.appendChild(fnBtn('Já não é', function(){
      fnApi('/api/financas/movimentos/representacao/desfazer', 'POST', { ids: [m.id] })
        .then(function(){ fnAviso('Deixou de ser despesa de representação.'); fnMudou(); }, fnErro);
    }, 'small'));
    cx.appendChild(acoes);
    p.appendChild(cx);
    return;
  }
  var cx = h('div', { class: 'fn-caixa' }, [h('small', { class: 'fn-muted' }, 'A ler as empresas…')]);
  p.appendChild(cx);
  apiGestao('/api/financas/cc').then(function(cc){
    clear(cx);
    var empresas = (cc.pessoas || []).filter(function(x){ return x.empresa && x.ativo; });
    var se = h('select', { class: 'fn-sel' });
    empresas.forEach(function(e){ se.appendChild(h('option', { value: String(e.id) }, e.nome)); });
    se.appendChild(h('option', { value: 'nova' }, '+ Nova empresa…'));
    var nova = h('input', { class: 'fn-in', placeholder: 'Nome da empresa', style: 'display:none;margin-top:6px' });
    if (!empresas.length) { se.value = 'nova'; nova.style.display = ''; }
    var st = h('select', { class: 'fn-sel' });
    var dica = h('small', { class: 'fn-muted', style: 'display:block;margin-top:4px' });
    /* Quem pagou lê-se da conta: sendo dela, foi o cartão da empresa. */
    var doCartao = function(){ var c = fnConta(m.conta_id); return Boolean(c && se.value !== 'nova' && Number(c.empresa_id) === Number(se.value)); };
    var acertar = function(){
      nova.style.display = se.value === 'nova' ? '' : 'none';
      var pes = fnRepPes(doCartao());
      clear(st);
      pes.forEach(function(o){ st.appendChild(h('option', { value: o[0] }, o[1])); });
      dica.textContent = pes[0][2] + (doCartao()
        ? ' Não há nada a receber: o dinheiro nunca saiu do teu bolso.'
        : ' Saiu do teu bolso: fica na conta corrente da empresa e deixa de contar como gasto teu.');
    };
    se.addEventListener('change', function(){ acertar(); if (se.value === 'nova') nova.focus(); });
    st.addEventListener('change', function(){
      var d = fnRepPes(doCartao()).filter(function(y){ return y[0] === st.value; })[0];
      if (d) dica.textContent = d[2];
    });
    acertar();
    var marcar = function(empresaId){
      return fnApi('/api/financas/movimentos/reembolsar', 'POST', { ids: [m.id], empresa_id: empresaId, estado: st.value })
        .then(function(){ fnAviso('Despesa de representação.'); fnMudou(); }, fnErro);
    };
    cx.appendChild(h('div', { class: 'fn-campos' }, [fnCampo('Empresa', se), fnCampo('Em que pé está', st)]));
    cx.appendChild(nova);
    cx.appendChild(dica);
    cx.appendChild(h('div', { class: 'fn-acoes', style: 'margin-top:8px' }, [fnBtn('Marcar', function(){
      if (se.value !== 'nova') return marcar(Number(se.value));
      var n = nova.value.trim();
      if (!n) { fnAviso('Falta o nome da empresa.'); return; }
      fnApi('/api/financas/cc/pessoas', 'POST', { nome: n, tipo: 'empresa' })
        .then(function(r){ return marcar(Number(r.id)); }, fnErro);
    }, 'primary small')]));
  }, function(e){ clear(cx); cx.appendChild(h('small', { class: 'fn-muted' }, 'Não foi possível ler as empresas: ' + e.message)); });
}

/* Partilhas e acertos: o que este movimento é entre ti e os outros.
   Saída: despesa partilhada, paguei por alguém, ou empréstimo que devolvo.
   Entrada: acerto de contas (alguém a pagar-te o que devia). */
function fnPainelPartilhas(p, m){
  var outros = (m.partes || []).filter(function(x){ return x.pessoa_id; });
  /* Marcado como representação: a divisão (quando a há) é dela, por isso
     aqui só se diz isso — o resto trata-se na pergunta da representação. */
  if (m.repres_empresa_id){
    p.appendChild(h('div', { class: 'fn-caixa' }, [
      h('small', { class: 'fn-muted' }, 'Este pagamento está marcado como despesa de representação de ' + (m.repres_empresa || 'uma empresa') +
        '. A divisão é dela — trata-se na pergunta «É uma despesa de representação?», aqui em cima.')]));
    return;
  }
  if (outros.length){
    var minha = (m.partes || []).filter(function(x){ return !x.pessoa_id; });
    var minhaV = minha.reduce(function(t, x){ return t - x.valor; }, 0);
    var pid = (m.partes || []).filter(function(x){ return x.partilha_id; }).map(function(x){ return x.partilha_id; })[0];
    var amigo = !minha.length && outros.length === 1;
    p.appendChild(h('div', { class: 'fn-caixa melhor' }, [
      h('b', null, amigo ? 'Paguei por ' + outros[0].pessoa : 'Despesa partilhada'),
      amigo ? null : h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, ['Eu', h('small', null, minha.length > 1 ? 'em ' + minha.length + ' categorias' : minha[0] && minha[0].categoria_id ? fnCatNome(minha[0].categoria_id) : 'sem categoria')]), h('span', { class: 'fn-n' }, fnEur(minhaV))])
    ].concat(outros.map(function(x){ return h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, [x.pessoa, h('small', null, 'deve-te · ' + (x.conta || 'conta corrente'))]), h('span', { class: 'fn-n fn-good' }, fnEur(-x.valor))]); })).concat([
      h('div', { class: 'fn-acoes' }, [fnBtn('Alterar', function(){ if (pid) fnAbrirPartilha(pid); else fnPartilhaJanela([m]); }, 'small'),
        fnBtn('Desfazer', function(){ fnApi('/api/financas/movimentos/' + m.id + '/partes', 'DELETE').then(function(){ fnAviso('Desfeito.'); fnMudou(); }, fnErro); }, 'small')])])));
    return;
  }
  if (m.cc_pessoa_id){
    var sw = m.cc_sw_pagamento;
    p.appendChild(h('div', { class: 'fn-caixa melhor' }, [
      h('b', null, (m.valor > 0 ? 'Acerto de contas · ' : 'Empréstimo devolvido a ') + m.cc_pessoa),
      h('small', { class: 'fn-muted' }, 'Conta: ' + (m.cc_conta_direta ? (sw ? 'Splitwise, sem grupo' : 'só no Farol') : (m.cc_conta || 'conta corrente')) +
        (sw ? ' · pagamento no Splitwise ' + (m.cc_sw_criado ? '(criado pelo Farol)' : '(já lá estava)') : '') +
        '. Não conta como ' + (m.valor > 0 ? 'receita.' : 'despesa.')),
      h('div', { class: 'fn-acoes' }, [fnBtn('Mudar', function(){ fnAcertoJanela(m, m.cc_pessoa_id); }, 'small'),
        fnBtn('Desligar', function(){ fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { cc_pessoa_id: null }).then(function(){ fnAviso('Desligado' + (m.cc_sw_criado ? ' (e o pagamento saiu do Splitwise).' : '.')); fnMudou(); }, fnErro); }, 'small')])]));
    return;
  }
  var opcao = function(titulo, texto, fn, pri){
    return h('button', { type: 'button', class: 'fn-opcao' + (pri ? ' pri' : ''), onclick: fn }, [h('b', null, titulo), h('small', null, texto)]);
  };
  /* A despesa do Farol a que está ligado já foi dividida no Splitwise:
     mostra-se essa divisão (quem pagou, quanto é de cada um), não as
     opções em branco. */
  if (m.valor < 0 && m.despesa_splitwise) {
    var cx = h('div', { class: 'fn-caixa melhor' }, [h('small', { class: 'fn-muted' }, 'A ler a despesa no Splitwise…')]);
    p.appendChild(cx);
    var outras = h('details', { style: 'margin-top:6px' }, [h('summary', { class: 'fn-muted', style: 'cursor:pointer;font-size:.8125rem' }, 'Tratar de outra forma'),
      h('div', { class: 'fn-opcoes', style: 'margin-top:6px' }, [
        opcao('Despesa partilhada', 'Dividir de outra maneira.', function(){ fnPartilhaJanela([m]); }),
        opcao('Paguei por alguém', 'É tudo de outra pessoa.', function(){ fnAmigoJanela(m); }),
        opcao('Empréstimo', 'Alguém pagou por ti e estás a devolver.', function(){ fnAcertoJanela(m); })])]);
    p.appendChild(outras);
    apiGestao('/api/financas/splitwise/despesas/' + m.despesa_splitwise).then(function(r){
      var d = r.despesa;
      clear(cx);
      var eu = d.pessoas.filter(function(x){ return x.eu; })[0] || { deve: 0, pagou: 0 };
      var bate = Math.abs(d.total + m.valor) < 0.006;
      cx.appendChild(h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, 'Dividida no Splitwise'), h('span', { class: 'fn-pill tr' }, d.grupo_nome)]));
      cx.appendChild(h('small', { class: 'fn-muted' }, '«' + d.descricao + '» · ' + fnData(d.data) + ' · total ' + fnEur(d.total) + (d.apagada ? ' · APAGADA no Splitwise' : '') + (bate ? '' : ' · o movimento é de ' + fnEur(-m.valor))));
      d.pessoas.slice().sort(function(a, b){ return (b.eu ? 1 : 0) - (a.eu ? 1 : 0); }).forEach(function(x){
        cx.appendChild(h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, [x.nome, h('small', null, (x.pagou > 0.005 ? 'pagou ' + fnEur(x.pagou) + ' · ' : '') + 'a parte é ' + fnEur(x.deve))]),
          h('span', { class: 'fn-n' + (!x.eu && x.deve > 0.005 ? ' fn-good' : '') }, x.eu ? fnEur(x.deve) : (x.deve > 0.005 ? 'deve-te ' + fnEur(x.deve) : '—'))]));
      });
      cx.appendChild(h('small', { class: 'fn-muted' }, 'Por agora conta como despesa tua o movimento inteiro (' + fnEur(-m.valor) + '). Com o botão, conta só a tua parte (' + fnEur(eu.deve) + ') e a dos outros fica nas contas correntes do Splitwise; no Splitwise não se cria nada de novo.'));
      if (!d.apagada && bate) cx.appendChild(h('div', { class: 'fn-acoes' }, [fnBtn('Contar só a minha parte', function(){
        fnApi('/api/financas/movimentos/' + m.id + '/partilha-splitwise', 'POST', { expense_id: Number(m.despesa_splitwise), categoria_id: m.categoria_id || null })
          .then(function(x){ fnAviso('Feito: eu pago ' + fnEur(x.minha) + ', os outros ' + fnEur(x.outros) + ' (ligado à despesa do Splitwise).'); fnMudou(); }, fnErro);
      }, 'primary small')]));
    }, function(e){ clear(cx); cx.appendChild(h('small', { class: 'fn-muted' }, 'Ligada a uma despesa do Splitwise, mas não foi possível lê-la: ' + e.message)); });
    return;
  }
  if (m.valor < 0) {
    p.appendChild(h('div', { class: 'fn-opcoes' }, [
      opcao('Despesa partilhada', 'Pagaste e divides: tudo teu, 50/50, partes, percentagens… (conta corrente aqui ou no Splitwise).', function(){ fnPartilhaJanela([m]); }),
      opcao('Paguei por alguém', 'É tudo dessa pessoa: fica a dever-to e entra nas contas partilhadas.', function(){ fnAmigoJanela(m); }),
      opcao('Empréstimo', 'Alguém pagou por ti e estás a devolver.', function(){ fnAcertoJanela(m); })]));
    return;
  }
  p.appendChild(h('div', { class: 'fn-opcoes' }, [
    opcao('Acerto de contas', 'Alguém a pagar-te o que devia: diz quem é e em que conta corrente (aqui ou no Splitwise).', function(){ fnAcertoJanela(m); })]));
  fnPainelReembolso(p, m);
}

/* A explicação de uma sugestão de conta dividida. */
function fnTextoDivisao(d){
  var nomes = d.pagos.map(function(x){ return x.nome; });
  var quem = nomes.length === 1 ? nomes[0] + ' mandou ' : nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] + ' mandaram ';
  return quem + fnEur(d.parte) + (nomes.length > 1 ? ' cada' : '') + '. «' + d.descricao + '» (' + fnData(d.data) + ', ' + fnEur(d.total) + ') dá ' + fnEur(d.parte) + ' a dividir por ' + d.pessoas +
    (d.juntar ? '; já estava dividido e junta-se ' + (nomes.length > 1 ? 'quem falta' : nomes[0]) + '.' : '.') +
    (d.pessoas > nomes.length + 1 ? ' Falta(m) ' + (d.pessoas - nomes.length - 1) + ' por devolver: entram quando mandarem.' : '');
}
function fnAceitarDivisao(creditoId, d){
  return fnApi('/api/financas/movimentos/' + creditoId + '/devolucao', 'POST', { debito_id: d.movimento_id, creditos: d.pagos.map(function(x){ return { id: x.id }; }) })
    .then(function(r){ fnAviso('Dividido: a tua parte ' + fnEur(r.minha) + ' · ' + r.ligados + (r.ligados === 1 ? ' reembolso ligado.' : ' reembolsos ligados.')); fnMudou(); }, fnErro);
}

/* Uma entrada pode ser alguém a devolver a parte de uma conta dividida. */
function fnPainelReembolso(p, m){
  if (m.cc_pessoa_id) {
    p.appendChild(h('div', { class: 'fn-caixa melhor', style: 'margin-top:6px' }, [h('b', null, (m.cc_origem === 'reembolso' ? 'Reembolso de ' : 'Acerto com ') + m.cc_pessoa),
      h('small', { class: 'fn-muted' }, 'Abate no que a pessoa te devia. Não conta como receita.'),
      h('div', { class: 'fn-acoes' }, [fnBtn('Desligar', function(){ fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { cc_pessoa_id: null }).then(function(){ fnMudou(); }, fnErro); }, 'small')])]));
    return;
  }
  var lbl = h('div', { class: 'mono', style: 'margin-top:6px' }, 'Sugestões: quem pode ser');
  p.appendChild(lbl);
  var cx = h('div', { class: 'fn-lista' }, [h('p', { class: 'fn-nota' }, 'A procurar…')]);
  p.appendChild(cx);
  apiGestao('/api/financas/movimentos/' + m.id + '/candidatos').then(function(r){
    clear(cx);
    if (r.empresa) { if (lbl.parentNode) lbl.parentNode.removeChild(lbl); if (cx.parentNode) cx.parentNode.removeChild(cx); return; }
    /* Escolhida a pessoa, falta a conta corrente (aqui ou no Splitwise). */
    var ligar = function(pid){ fnAcertoJanela(m, pid); };
    /* O que a IA acha, quando acha alguma coisa. */
    if (r.divisao) {
      cx.appendChild(h('div', { class: 'fn-caixa melhor', style: 'margin-bottom:6px' }, [
        h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, 'Parte de «' + r.divisao.descricao + '»'), h('span', { class: 'fn-pill ai' }, '✦ ' + Math.round(r.divisao.confianca * 100) + '%')]),
        h('small', { class: 'fn-muted' }, fnTextoDivisao(r.divisao)),
        h('div', { class: 'fn-acoes' }, [fnBtn('Dividir e ligar', function(){ fnAceitarDivisao(m.id, r.divisao); }, 'primary small')])]));
    }
    (r.pessoas || []).slice(0, 1).forEach(function(x){
      cx.appendChild(h('div', { class: 'fn-caixa melhor', style: 'margin-bottom:6px' }, [
        h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, x.nome), h('span', { class: 'fn-pill ai' }, '✦ ' + Math.round(x.confianca * 100) + '%')]),
        h('small', { class: 'fn-muted' }, 'Deve ' + fnEur(x.aberto) + ' · ' + x.motivo + '.'),
        h('div', { class: 'fn-acoes' }, [fnBtn('É reembolso de ' + x.nome.split(' ')[0], function(){ ligar(x.pessoa_id, x.nome); }, 'primary small')])]));
    });
    /* Três maneiras: uma conta corrente que já existe, uma nova a partir
       desta entrada, ou os pagamentos que fizeste e de que é a parte. */
    var abas = [['existe', 'Conta que já existe'], ['nova', 'Conta nova'], ['pagamentos', 'Pagamentos que fiz']];
    var aba = FN.reembAba || ((r.contas && r.contas.length) || (r.devedores && r.devedores.length) ? 'existe' : 'pagamentos');
    var seg = h('div', { class: 'fn-seg', role: 'group', 'aria-label': 'Como ligar', style: 'margin:4px 0 6px' });
    var zona = h('div');
    var mostrar = function(){
      clear(seg); clear(zona);
      abas.forEach(function(o){ seg.appendChild(h('button', { type: 'button', class: aba === o[0] ? 'on' : '', onclick: function(){ aba = o[0]; FN.reembAba = aba; mostrar(); } }, o[1])); });
      if (aba === 'existe') fnReembExiste(zona, m, r, ligar);
      else if (aba === 'nova') fnReembNova(zona, m, r);
      else fnReembPagamentos(zona, m, r);
    };
    cx.appendChild(seg); cx.appendChild(zona);
    mostrar();
  }, function(e){ clear(cx); cx.appendChild(h('p', { class: 'fn-nota' }, e.message)); });
}
/* 1. Ligar a uma conta corrente que já existe: as contas divididas com alguém
   por pagar (com a parte de cada um) e as pessoas que te devem. */
function fnReembExiste(z, m, r, ligar){
  /* Primeiro as contas em que a parte de alguém é igual a esta entrada,
     depois as mais perto da data dela. */
  var perto = function(c){ return Math.abs(new Date(c.data) - new Date(m.data)); };
  var bate = function(c){ return c.pessoas.some(function(x){ return x.deve > 0.005 && Math.abs(x.valor - m.valor) < 0.006; }) ? 1 : 0; };
  var contas = (r.contas || []).slice().sort(function(a, b){ return bate(b) - bate(a) || perto(a) - perto(b); });
  var nasContas = {};
  if (contas.length) z.appendChild(h('small', { class: 'fn-muted', style: 'display:block;margin-bottom:4px' }, 'Contas divididas por pagar. Carrega na pessoa que te mandou este dinheiro.'));
  contas.forEach(function(c){
    var linhas = c.pessoas.map(function(x){
      nasContas[x.pessoa_id] = true;
      var bate = Math.abs(x.valor - m.valor) < 0.006;
      return h('div', { class: 'fn-acoes', style: 'justify-content:space-between;gap:6px;padding:2px 0' }, [
        h('span', { style: 'flex:1;min-width:0' }, [x.nome, h('small', { class: 'fn-muted', style: 'display:block' }, 'parte ' + fnEur(x.valor) + (x.deve > 0.005 ? ' · deve ' + fnEur(x.deve) : ' · já pagou'))]),
        x.deve > 0.005 ? fnBtn(bate ? 'É esta pessoa ✓' : 'É esta pessoa', function(){ ligar(x.pessoa_id, x.nome); }, bate ? 'primary small' : 'small') : null]);
    });
    z.appendChild(h('div', { class: 'fn-caixa', style: 'margin-bottom:6px' }, [
      h('b', null, c.descricao), h('small', { class: 'fn-muted', style: 'display:block' }, fnData(c.data) + ' · total ' + fnEur(c.total))].concat(linhas)));
  });
  var outros = (r.devedores || []).filter(function(x){ return !nasContas[x.pessoa_id]; });
  if (outros.length) {
    z.appendChild(h('small', { class: 'fn-muted', style: 'display:block;margin:6px 0 4px' }, 'Outras contas correntes em aberto'));
    outros.forEach(function(x){
      z.appendChild(h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, [x.nome, h('small', null, (x.tipo === 'splitwise' ? 'Splitwise' : 'no Farol') + ' · deve ' + fnEur(x.saldo))]),
        fnBtn('Ligar', function(){ ligar(x.pessoa_id, x.nome); }, 'small')]));
    });
  }
  if (!contas.length && !outros.length) z.appendChild(h('p', { class: 'fn-nota' }, 'Não há contas correntes em aberto.'));
  /* Qualquer outra pessoa, mesmo com a conta saldada. */
  var sel = h('select', { class: 'fn-sel' }, [h('option', { value: '' }, '— outra pessoa —')].concat((r.todas || []).map(function(x){
    return h('option', { value: x.pessoa_id }, x.nome + (Math.abs(x.saldo) >= 0.01 ? ' (' + fnEur(x.saldo, true) + ')' : ' (saldada)'));
  })));
  z.appendChild(h('div', { class: 'fn-acoes', style: 'margin-top:6px' }, [sel, fnBtn('Ligar', function(){
    if (!sel.value) return fnAviso('Escolhe a pessoa.');
    ligar(Number(sel.value), sel.options[sel.selectedIndex].text.replace(/ \(.*\)$/, ''));
  }, 'small')]));
}
/* 2. Uma conta corrente nova a partir desta entrada. */
function fnReembNova(z, m, r){
  var nm = h('input', { class: 'fn-in', value: r.pagador || '', placeholder: 'Quem mandou' });
  var ds = h('input', { class: 'fn-in', placeholder: 'De quê (opcional): jantar, bilhetes…' });
  var t1 = h('input', { type: 'radio', name: 'fn-nova-tipo-' + m.id, checked: true });
  var t2 = h('input', { type: 'radio', name: 'fn-nova-tipo-' + m.id });
  z.appendChild(h('div', { class: 'fn-caixa' }, [
    h('small', { class: 'fn-muted' }, 'Abre uma conta corrente para esta pessoa a partir desta entrada. Se o pagamento está no Farol, usa antes «Pagamentos que fiz».'),
    fnCampo('Nome', nm),
    h('label', { class: 'fn-check', style: 'align-items:flex-start' }, [t1, h('span', null, ['É a parte dela numa conta que paguei fora do Farol', h('small', { class: 'fn-muted', style: 'display:block' }, 'Em dinheiro ou noutra conta: fica registado e acertado.')])]),
    h('label', { class: 'fn-check', style: 'align-items:flex-start' }, [t2, h('span', null, ['Adiantou-me ou emprestou-me', h('small', { class: 'fn-muted', style: 'display:block' }, 'Fico eu a dever ' + fnEur(m.valor) + '.')])]),
    ds,
    h('div', { class: 'fn-acoes' }, [fnBtn('Criar e ligar', function(){
      if (!nm.value.trim()) return fnAviso('Falta o nome.');
      fnApi('/api/financas/movimentos/' + m.id + '/nova-cc', 'POST', { nome: nm.value.trim(), tipo: t2.checked ? 'adiantou' : 'parte', descricao: ds.value.trim() })
        .then(function(x){ fnAviso('Conta corrente de ' + x.nome + (x.tipo === 'adiantou' ? ': ficas a dever ' + fnEur(m.valor) + '.' : ': registado e acertado.')); FN.cache = {}; fnMudou(); }, fnErro);
    }, 'primary small')])]));
}
/* 3. Os pagamentos de que esta entrada é a parte: procura por texto e por
   período; primeiro os que dão conta certa (o total é 2, 3, 4… vezes esta
   entrada), depois os mais perto da data. */
function fnReembPagamentos(z, m, r){
  var q = h('input', { class: 'fn-in', type: 'search', placeholder: 'Procurar: uber, restaurante…', style: 'flex:1 1 140px' });
  var per = h('select', { class: 'fn-sel' }, [[15, '15 dias'], [45, '45 dias'], [90, '3 meses'], [180, '6 meses'], [365, '1 ano']].map(function(o){ return h('option', { value: o[0] }, o[1]); }));
  per.value = '45';
  var certos = h('input', { type: 'checkbox' });
  var esc = {}, vistos = {};
  var tot = h('small', { class: 'fn-muted' }, 'Nenhum pagamento escolhido.');
  var contar = function(){
    var ids = Object.keys(esc).filter(function(k){ return esc[k]; });
    var soma = ids.reduce(function(s, k){ return s - vistos[k].valor; }, 0);
    tot.textContent = !ids.length ? 'Nenhum pagamento escolhido.' : ids.length + (ids.length === 1 ? ' pagamento' : ' pagamentos') + ' · ' + fnEur(soma) + ' · esta entrada: ' + fnEur(m.valor) + (m.valor > soma + 0.005 ? ' (é mais do que os pagamentos)' : '');
  };
  var ld = h('div', { class: 'fn-lista', style: 'max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:2px 6px' });
  var info = h('small', { class: 'fn-muted', style: 'display:block' });
  var tmr = null;
  var ler = function(){
    clear(ld); ld.appendChild(h('p', { class: 'fn-nota' }, 'A procurar…'));
    var url = '/api/financas/movimentos/' + m.id + '/pagamentos?dias=' + per.value + (q.value.trim() ? '&q=' + encodeURIComponent(q.value.trim()) : '') + (certos.checked ? '&so=certos' : '');
    apiGestao(url).then(function(x){
      clear(ld);
      info.textContent = 'Das contas pessoais, de ' + per.options[per.selectedIndex].text + ' antes a 10 dias depois (o cartão lança mais tarde). Primeiro os que dão conta certa com ' + fnEur(m.valor) + '.';
      if (!x.pagamentos.length) { ld.appendChild(h('p', { class: 'fn-nota' }, 'Nenhum pagamento' + (q.value.trim() ? ' com «' + q.value.trim() + '»' : '') + ' neste período.')); return; }
      x.pagamentos.forEach(function(d){
        vistos[d.id] = d;
        ld.appendChild(h('label', { class: 'fn-check', style: 'padding:4px 0;align-items:flex-start;border-bottom:1px solid var(--line)' }, [
          h('input', { type: 'checkbox', checked: !!esc[d.id], onchange: function(e){ esc[d.id] = e.target.checked; contar(); } }),
          h('span', { style: 'flex:1;min-width:0' }, [h('span', { style: 'display:flex;gap:6px;justify-content:space-between' }, [h('span', { style: 'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, d.descricao), h('b', { class: 'fn-n', style: 'font-weight:500' }, fnEur(d.valor))]),
            h('small', { class: 'fn-muted', style: 'display:block' }, [fnData(d.data), d.conta, d.categoria].filter(Boolean).join(' · ')),
            d.vezes ? h('span', { class: 'fn-pill good', style: 'margin:2px 4px 0 0' }, d.vezes + ' × ' + fnEur(m.valor)) : null,
            d.dividido ? h('span', { class: 'fn-pill', style: 'margin-top:2px' }, 'já dividido') : null])]));
      });
      if (x.total > x.pagamentos.length) ld.appendChild(h('p', { class: 'fn-nota' }, 'Mostram-se ' + x.pagamentos.length + ' de ' + x.total + '. Procura por texto para afinar.'));
    }, function(e){ clear(ld); ld.appendChild(h('p', { class: 'fn-nota' }, e.message)); });
  };
  q.addEventListener('input', function(){ clearTimeout(tmr); tmr = setTimeout(ler, 300); });
  per.addEventListener('change', ler);
  certos.addEventListener('change', ler);
  var nm = h('input', { class: 'fn-in', value: r.pagador || '', placeholder: 'Quem mandou' });
  z.appendChild(h('div', { class: 'fn-caixa' }, [
    h('small', { class: 'fn-muted' }, 'Escolhe um ou mais pagamentos: ficam divididos e esta entrada liga-se como reembolso.'),
    h('div', { class: 'fn-acoes', style: 'flex-wrap:wrap;gap:6px' }, [q, per]),
    h('label', { class: 'fn-check' }, [certos, 'Só os que dão conta certa']),
    info, ld, tot, nm,
    h('div', { class: 'fn-acoes' }, [fnBtn('Dividir e ligar', function(){
      var ids = Object.keys(esc).filter(function(k){ return esc[k]; }).map(Number);
      if (!ids.length) return fnAviso('Escolhe um ou mais pagamentos.');
      if (!nm.value.trim()) return fnAviso('Falta quem mandou.');
      fnApi('/api/financas/movimentos/' + m.id + '/devolucao', 'POST', { debito_ids: ids, creditos: [{ id: m.id, nome: nm.value.trim() }] })
        .then(function(x){ fnAviso('Dividido em ' + x.pagamentos + (x.pagamentos === 1 ? ' pagamento' : ' pagamentos') + ': a tua parte ' + fnEur(x.minha) + '.'); FN.cache = {}; fnMudou(); }, fnErro);
    }, 'primary small')])]));
  ler();
}

function fnChaveDesc(s){
  return String(s || '').replace(/\d{3,}/g, ' ').replace(/\b(COMPRA|PAGAMENTO|TRF|DD|MB WAY|IMEDIATA)\b/gi, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
}

/* Importar um extrato: escolher a conta e o ficheiro; da primeira vez num
   CSV, confirmar o que é cada coluna. */
function fnImportar(contaId){
  var sc = fnSelContas(contaId || String(FN.mov.conta || '').split(',')[0] || '', false);
  var fi = h('input', { type: 'file', class: 'fn-in', accept: '.csv,.txt,.ofx,.qfx,.pdf' });
  var aviso = h('p', { class: 'fn-nota' }, 'CSV de qualquer banco, OFX, ou PDF do extrato (lido pela IA). O mesmo extrato importado duas vezes não duplica nada.');
  var j = fnJanela('Importar extrato', [
    FN.base.contas.length ? fnCampo('Conta', sc) : h('p', null, 'Primeiro cria uma conta.'),
    fnCampo('Ficheiro', fi), aviso,
    h('div', { class: 'fn-acoes' }, [fnBtn('+ Conta nova', function(){ j.fechar(); fnContaJanela(); }, 'small')])
  ], [{ txt: 'Importar', pri: true, fn: function(){
    if (!fi.files[0] || !sc.value) { fnAviso('Escolhe a conta e o ficheiro.'); return false; }
    aviso.textContent = 'A ler o ficheiro…';
    return fnEnviarExtrato(sc.value, fi.files[0], null);
  } }]);
}
function fnEnviarExtrato(contaId, ficheiro, mapa){
  var fd = new FormData(); fd.append('ficheiro', ficheiro);
  if (mapa) fd.append('mapa', JSON.stringify(mapa));
  return apiGestao('/api/financas/contas/' + contaId + '/importar', { method: 'POST', body: fd }).then(function(r){
    if (r.precisa_mapa) { fnMapaJanela(contaId, ficheiro, r); return true; }
    fnJanela('Extrato importado', [h('p', null, r.lidos + ' movimentos lidos, de ' + fnData(r.de) + ' a ' + fnData(r.ate) + '.'),
      h('p', null, [h('b', null, r.novos + ' novos'), r.repetidos ? ' · ' + r.repetidos + ' já estavam no Farol' : '']),
      h('p', { class: 'fn-nota' }, r.novos ? 'As regras já foram aplicadas. A IA está a sugerir categorias para o resto — aparecem em Movimentos › Sugestões da IA dentro de um minuto.' : '')], []);
    fnMudou();
    return true;
  }, fnErro);
}
function fnMapaJanela(contaId, ficheiro, r){
  var mapa = Object.assign({}, r.mapa || {});
  var campos = [['data','Data'],['descricao','Descrição'],['valor','Valor (uma coluna, com sinal)'],['debito','Débito'],['credito','Crédito'],['saldo','Saldo']];
  var sels = {};
  var grade = h('div', { class: 'fn-campos' });
  campos.forEach(function(c){
    var s = h('select', { class: 'fn-sel' }, [h('option', { value: '' }, '—')]);
    r.colunas.forEach(function(nome, i){ s.appendChild(h('option', { value: i }, nome)); });
    if (mapa[c[0]] != null) s.value = String(mapa[c[0]]);
    sels[c[0]] = s;
    grade.appendChild(fnCampo(c[1], s));
  });
  var inv = h('input', { type: 'checkbox', checked: !!mapa.inverter });
  var tb = h('tbody');
  r.amostra.forEach(function(l){ tb.appendChild(h('tr', null, r.colunas.map(function(_, i){ return h('td', { style: 'white-space:nowrap' }, l[i] || ''); }))); });
  fnJanela('O que é cada coluna?', [
    h('p', { class: 'fn-nota' }, 'É a primeira vez que este formato entra nesta conta. Confirma as colunas — a próxima vez já não pergunta.'),
    grade, h('label', { class: 'fn-check' }, [inv, 'Os débitos vêm positivos (inverter o sinal)']),
    h('div', { class: 'fn-scroll' }, [h('table', { class: 'fn-tab' }, [h('thead', null, [h('tr', null, r.colunas.map(function(c){ return h('th', null, c); }))]), tb])])
  ], [{ txt: 'Importar', pri: true, fn: function(){
    var m = { cabecalho: mapa.cabecalho, primeira: mapa.primeira, inverter: inv.checked };
    campos.forEach(function(c){ m[c[0]] = sels[c[0]].value === '' ? null : Number(sels[c[0]].value); });
    if (m.data == null || (m.valor == null && m.debito == null && m.credito == null)) { fnAviso('Faltam a data e o valor (ou débito/crédito).'); return false; }
    return fnEnviarExtrato(contaId, ficheiro, m);
  } }]);
}

function fnNovoMovimento(){
  var sc = fnSelContas(String(FN.mov.conta || '').split(',')[0] || '', false);
  var dt = h('input', { class: 'fn-in', type: 'date', value: fnHoje() });
  var ds = h('input', { class: 'fn-in', placeholder: 'Descrição' });
  var vl = h('input', { class: 'fn-in', inputmode: 'decimal', placeholder: '0,00' });
  var sen = h('select', { class: 'fn-sel' }, [h('option', { value: '-1' }, 'Saiu'), h('option', { value: '1' }, 'Entrou')]);
  var cat = fnSelCategorias('');
  var ar = fnSelAreas('');
  fnJanela('Novo movimento', [h('div', { class: 'fn-campos' }, [fnCampo('Conta', sc), fnCampo('Data', dt)]), fnCampo('Descrição', ds),
    h('div', { class: 'fn-campos' }, [fnCampo('Valor', vl), fnCampo('Sentido', sen)]), h('div', { class: 'fn-campos' }, [fnCampo('Categoria', cat), fnCampo('Área', ar)]),
    h('p', { class: 'fn-nota' }, 'Para o dinheiro vivo e o que não aparece em extrato nenhum.')],
  [{ txt: 'Criar', pri: true, fn: function(){
    var v = Number(String(vl.value).replace(/\s/g, '').replace(',', '.'));
    if (!sc.value || !v) { fnAviso('Faltam a conta e o valor.'); return false; }
    return fnApi('/api/financas/movimentos', 'POST', { conta_id: Number(sc.value), data: dt.value, descricao: ds.value || 'Movimento', valor: Math.abs(v) * Number(sen.value),
      categoria_id: cat.value ? Number(cat.value) : null, context_id: ar.value ? Number(ar.value) : null }).then(function(r){
      /* A lista fica só com ele: criado numa data ou conta que os filtros não
         apanhavam, dava a sensação de que não tinha sido criado. */
      if (r && r.id) { FN.mov.so = String(r.id); FN.aba.financas = 'movimentos'; FN.tocados = {}; FN.tocados[r.id] = true; }
      fnMudou();
    }, fnErro);
  } }]);
}

/* ======================= ORÇAMENTOS ======================= */
/* A estrela de cada orcamento (11 nov): os favoritos aparecem sempre no
   cartao do Orcamento do Hoje. Muda logo no ecra e grava por tras. */
/* A estrela de uma categoria inteira: o grupo aparece no Hoje com o total
   de todas as suas subcategorias. */
function fnOrcEstrelaGrupo(g, favs){
  var on = favs.indexOf(g) >= 0;
  var b = h('button', { type: 'button', class: 'fn-estrela' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false',
    title: on ? 'Tirar a categoria toda dos favoritos do Hoje' : 'Mostrar a categoria toda no Hoje', 'aria-label': (on ? 'Tirar ' : 'Pôr ') + g + ' nos favoritos' }, on ? '\u2605' : '\u2606');
  b.addEventListener('click', function(e){
    e.stopPropagation();
    var novo = !on; on = novo;
    b.textContent = novo ? '\u2605' : '\u2606'; b.classList.toggle('on', novo); b.setAttribute('aria-pressed', novo ? 'true' : 'false');
    if (novo) favs.push(g); else favs.splice(favs.indexOf(g), 1);
    fnApi('/api/financas/orcamentos/grupo-favorito', 'POST', { grupo: g, favorito: novo }).then(function(){
      Object.keys(FN.cache).forEach(function(k){ if (k.indexOf('orc|') === 0) delete FN.cache[k]; });
      if (window.HO) HO.lido = 0;
      toast(novo ? g + ' (a categoria toda) aparece agora no Hoje.' : g + ' saiu dos favoritos do Hoje.');
    }, function(err){ on = !novo; b.textContent = on ? '\u2605' : '\u2606'; b.classList.toggle('on', on); fnErro(err); });
  });
  return b;
}
function fnOrcEstrela(l){
  var b = h('button', { type: 'button', class: 'fn-estrela' + (l.favorito ? ' on' : ''), 'aria-pressed': l.favorito ? 'true' : 'false',
    title: l.favorito ? 'Tirar dos favoritos do Hoje' : 'Mostrar sempre no Hoje', 'aria-label': (l.favorito ? 'Tirar ' : 'Pôr ') + l.nome + ' nos favoritos' }, l.favorito ? '\u2605' : '\u2606');
  b.addEventListener('click', function(e){
    e.stopPropagation();
    var novo = !l.favorito;
    l.favorito = novo;
    b.textContent = novo ? '\u2605' : '\u2606';
    b.classList.toggle('on', novo);
    b.setAttribute('aria-pressed', novo ? 'true' : 'false');
    b.title = novo ? 'Tirar dos favoritos do Hoje' : 'Mostrar sempre no Hoje';
    fnApi('/api/financas/orcamentos/' + l.id, 'PATCH', { favorito: novo }).then(function(){
      /* As outras vistas (pessoal, profissional, outro mes) leem de novo. */
      Object.keys(FN.cache).forEach(function(k){ if (k.indexOf('orc|') === 0) delete FN.cache[k]; });
      if (window.HO) HO.lido = 0;
      toast(novo ? l.nome + ' aparece agora no Hoje.' : l.nome + ' saiu dos favoritos do Hoje.');
    }, function(e){
      l.favorito = !novo;
      b.textContent = l.favorito ? '\u2605' : '\u2606';
      b.classList.toggle('on', l.favorito);
      fnErro(e);
    });
  });
  return b;
}
(function(){
  if (document.getElementById('fnEstrelaCss')) return;
  var st = document.createElement('style'); st.id = 'fnEstrelaCss';
  st.textContent = '.fn-estrela{border:0;background:none;padding:0 6px 0 0;margin:0;font-size:1rem;line-height:1;cursor:pointer;color:var(--faint);vertical-align:-1px}' +
    '.fn-estrela:hover{color:var(--warn)}.fn-estrela.on{color:#D99A1E}' +
    '.fn-estrela:focus-visible{outline:2px solid var(--ink);outline-offset:2px;border-radius:4px}';
  document.head.appendChild(st);
})();
function fn_financas_orcamentos(corpo){
  var seg = h('div', { class: 'fn-seg', role: 'group', 'aria-label': 'Vista' }, [['mes','Mês'],['ano','Ano']].map(function(o){
    return h('button', { type: 'button', class: FN.orcVista === o[0] ? 'on' : '', onclick: function(){ FN.orcVista = o[0]; fnRender('financas'); } }, o[1]);
  }));
  fnBarraFiltros(corpo, true, [seg, fnBtn('Gerir categorias', function(){ FN.catNatureza = 'despesa'; fnIr('categorias'); }), fnBtn('✦ Sugerir valores', function(){ fnOrcSugerirJanela(); }), fnBtn('+ Orçamento', function(){ fnOrcJanela(); }, 'primary')]);
  /* O orcamento corre de 25 a 24 (o dia do ordenado): no mes de hoje, a
     partir do dia 25 ja se mostra o ciclo seguinte. */
  var fo = fnFiltro();
  var hj = fnHoje();
  if (fo.mes === hj.slice(0, 7) && Number(hj.slice(8, 10)) >= 25) fo.mes = fnSomaMes(fo.mes, 1);
  fnCarregar(corpo, fnLer('orc|' + fnQs(fo), '/api/financas/orcamentos?' + fnQs(fo)), function(d){
    if (d.periodo) corpo.appendChild(h('div', { class: 'fn-muted', style: 'font-size:.78rem;margin:-4px 2px 8px' },
      'Orçamento de ' + fnMesLongo(d.mes).toLowerCase() + ': de ' + fnData(d.periodo.de) + ' a ' + fnData(d.periodo.ate) + ' (começa no dia ' + d.periodo.dia_inicio + ', o dia do ordenado)'));
    var desp = d.linhas.filter(function(l){ return l.natureza === 'despesa'; });
    var metas = d.linhas.filter(function(l){ return l.natureza !== 'despesa'; });
    var orc = desp.reduce(function(s, l){ return s + l.mensal; }, 0), gasto = desp.reduce(function(s, l){ return s + Math.max(0, l.gasto); }, 0);
    var acum = desp.reduce(function(s, l){ return s + l.acumulado; }, 0);
    var semT = d.sem.reduce(function(s, x){ return s + x.gasto; }, 0);
    corpo.appendChild(h('div', { class: 'fn-kpis' }, [
      fnKpi('Orçado · despesa', fnEur(orc), desp.length + ' linhas'),
      fnKpi('Gasto', fnEur(gasto), orc ? Math.round(gasto / orc * 100) + '% do orçado' : '', orc && gasto > orc ? 'fn-bad' : ''),
      fnKpi('Disponível', fnEur(orc - gasto), acum ? (acum > 0 ? '+ ' : '') + fnEur(acum) + ' acumulado' : 'sem acumulado', orc - gasto < 0 ? 'fn-bad' : 'fn-good'),
      fnKpi('Metas de poupança', metas.length ? fnEur0(metas.reduce(function(s, l){ return s + Math.max(0, l.gasto); }, 0)) + ' / ' + fnEur0(metas.reduce(function(s, l){ return s + l.mensal; }, 0)) : '—', metas.length ? 'vão para o Património' : 'orçamenta PPR, poupança…'),
      fnKpi('Gasto sem orçamento', fnEur(semT), d.sem.length ? d.sem.slice(0, 2).map(function(x){ return x.nome.split(' › ').pop(); }).join(', ') + (d.sem.length > 2 ? '…' : '') : 'nada', semT ? 'fn-warn' : '')
    ]));
    if (!d.linhas.length){ corpo.appendChild(fnCard('Orçamentos', null, [fnVazio('Ainda sem orçamentos.', 'Um orçamento é quanto se pode gastar por mês numa categoria. Pode acumular: o que sobra passa para o mês seguinte.', [fnBtn('+ Orçamento', function(){ fnOrcJanela(); }, 'primary')])])); }
    else {
      var ano = FN.orcVista === 'ano';
      var favG = d.grupos_fav || [];
      /* Cabeçalho que ordena: a seta mostra a coluna e o sentido. */
      var cab = function(k, txt, cls){
        var ord = FN.orcOrd || { k: 'cat', dir: 1 }, on = ord.k === k;
        return h('th', { class: (cls || '') + ' fn-ord' + (on ? ' on' : ''), 'aria-sort': on ? (ord.dir > 0 ? 'ascending' : 'descending') : 'none' }, [
          h('button', { type: 'button', title: 'Ordenar por ' + txt.toLowerCase(), onclick: function(){
            /* Números começam do maior; a categoria e o tipo, de A a Z. */
            FN.orcOrd = on ? { k: k, dir: -ord.dir } : { k: k, dir: (k === 'cat' || k === 'tipo') ? 1 : -1 };
            fnGuardar(); fnRender('financas');
          } }, [txt, h('span', { class: 'fn-ordseta', 'aria-hidden': 'true' }, on ? (ord.dir > 0 ? ' ▲' : ' ▼') : ' ↕')])]);
      };
      var tabela = function(linhas){
      var tb = h('tbody');
      var porGrupo = {};
      linhas.forEach(function(l){ var g = l.natureza === 'despesa' ? l.grupo : 'Metas de poupança'; (porGrupo[g] = porGrupo[g] || []).push(l); });
      /* Ordenar: por omissão pela categoria (A–Z), e por qualquer coluna ao
         carregar no cabeçalho (outra vez inverte). Os grupos ordenam-se pelo
         total da coluna; as subcategorias dentro de cada grupo pelo seu valor. */
      var ord = FN.orcOrd || { k: 'cat', dir: 1 };
      var val = function(l){
        var o = ano ? l.ano_orcado : l.mensal, gg = ano ? l.ano_gasto : l.gasto;
        switch (ord.k) {
          case 'tipo': return l.natureza !== 'despesa' ? 2 : l.fixa ? 0 : 1;
          case 'orc': return o;
          case 'gasto': return gg;
          case 'usado': return o ? gg / o : (gg > 0 ? 99 : 0);
          case 'disp': return ano ? o - gg : l.disponivel;
          case 'acum': return l.acumula ? l.acumulado : -Infinity;
          case 'media': return l.media6 || 0;
          default: return 0;
        }
      };
      var somaG = function(ls){
        if (ord.k === 'usado') { var o = 0, gg = 0; ls.forEach(function(l){ o += ano ? l.ano_orcado : l.mensal; gg += ano ? l.ano_gasto : l.gasto; }); return o ? gg / o : 0; }
        if (ord.k === 'tipo') return Math.min.apply(null, ls.map(val));
        return ls.reduce(function(s, l){ var v = val(l); return s + (isFinite(v) ? v : 0); }, 0);
      };
      var cmp = function(a, b, va, vb){
        if (ord.k === 'cat' || va === vb) return String(a).localeCompare(String(b), 'pt') * (ord.k === 'cat' ? ord.dir : 1);
        return (va - vb) * ord.dir;
      };
      Object.keys(porGrupo).forEach(function(g){ porGrupo[g].sort(function(a, b){ return cmp(a.nome, b.nome, val(a), val(b)); }); });
      Object.keys(porGrupo).sort(function(a, b){
        if (a === 'Metas de poupança') return 1; if (b === 'Metas de poupança') return -1;
        return cmp(a, b, somaG(porGrupo[a]), somaG(porGrupo[b]));
      }).forEach(function(g){
        var ls = porGrupo[g];
        var so = ls.reduce(function(s, l){ return s + (ano ? l.ano_orcado : l.mensal); }, 0), sg = ls.reduce(function(s, l){ return s + (ano ? l.ano_gasto : l.gasto); }, 0);
        tb.appendChild(h('tr', { class: 'grp' }, [h('td', { colspan: 2 }, [g === 'Metas de poupança' ? null : fnOrcEstrelaGrupo(g, favG), g]), h('td', { class: 'r' }, fnEur(so)), h('td', { class: 'r' }, fnEur(sg)), h('td'), h('td', { class: 'r' }, fnEur(so - sg)), h('td'), h('td'), h('td')]));
        ls.forEach(function(l){
          var o = ano ? l.ano_orcado : l.mensal, gg = ano ? l.ano_gasto : l.gasto, pct = o ? Math.round(gg / o * 100) : 0;
          var meta = l.natureza !== 'despesa';
          tb.appendChild(h('tr', null, [
            h('td', null, [fnOrcEstrela(l), h('b', { style: 'font-weight:500' }, l.nome)]),
            h('td', null, [h('span', { class: 'fn-pill' + (meta ? ' tr' : '') }, meta ? '→ Património' : l.fixa ? 'fixa' : 'variável')]),
            h('td', { class: 'r' }, fnEur(o)), h('td', { class: 'r ' + (!meta && gg > o + 0.005 ? 'fn-bad' : '') }, fnEur(gg)),
            h('td', { style: 'min-width:120px' }, [fnBarra(pct, meta ? 'tr' : null)]),
            h('td', { class: 'r ' + (o - gg < 0 && !meta ? 'fn-bad' : '') }, ano ? fnEur(o - gg) : fnEur(l.disponivel)),
            h('td', { class: 'r' }, l.acumula ? fnEur(l.acumulado) : h('span', { class: 'fn-muted' }, '—')),
            h('td', null, [fnSpark(l.serie, l.media6 && l.gasto > l.media6 * 1.25)]),
            h('td', null, [h('div', { class: 'fn-acoes', style: 'flex-wrap:nowrap' }, [fnBtn('Editar', function(){ fnOrcJanela(l); }, 'small'), fnOrcApagarBtn(l)])])
          ]));
        });
      });
      return h('div', { class: 'fn-scroll' }, [h('table', { class: 'fn-tab', style: 'min-width:860px' }, [
        h('thead', null, [h('tr', null, [cab('cat', 'Categoria'), cab('tipo', 'Tipo'), cab('orc', ano ? 'Orçado no ano' : 'Orçado', 'r'), cab('gasto', ano ? 'Gasto no ano' : 'Gasto', 'r'),
          cab('usado', 'Usado'), cab('disp', 'Disponível', 'r'), cab('acum', 'Acumulado', 'r'), cab('media', '12 meses'), h('th')])]), tb])]);
      };
      /* Familiar e profissional em quadros separados, cada um com o seu total. */
      var fam = d.linhas.filter(function(l){ return l.ambito !== 'profissional'; }), prof = d.linhas.filter(function(l){ return l.ambito === 'profissional'; });
      [['Orçamento familiar', fam], ['Orçamento profissional', prof]].forEach(function(sx){
        if (!sx[1].length) return;
        var dsp = sx[1].filter(function(l){ return l.natureza === 'despesa'; });
        var o2 = dsp.reduce(function(s, l){ return s + (ano ? l.ano_orcado : l.mensal); }, 0), g2 = dsp.reduce(function(s, l){ return s + Math.max(0, ano ? l.ano_gasto : l.gasto); }, 0);
        corpo.appendChild(h('div', { class: 'card', style: 'padding:6px 10px;margin-bottom:12px' }, [
          h('header', null, [h('h3', null, sx[0]), h('span', { class: 'mono' }, 'orçado ' + fnEur0(o2) + ' · gasto ' + fnEur0(g2) + (o2 ? ' · ' + Math.round(g2 / o2 * 100) + '%' : ''))]),
          tabela(sx[1])]));
      });
    }
    if (d.sem.length){
      var l = h('div', { class: 'fn-lista' });
      d.sem.forEach(function(x){
        var sug = Math.ceil(Math.max(x.media6, x.gasto) * 1.05 / 5) * 5;
        l.appendChild(h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, [x.nome, x.media6 ? h('small', null, 'média 6 meses ' + fnEur(x.media6)) : null]), h('span', { class: 'fn-n' }, fnEur(x.gasto)),
          x.categoria_id ? fnBtn('Orçamentar ' + fnEur0(sug), function(){ fnApi('/api/financas/orcamentos', 'POST', { categoria_id: x.categoria_id, mensal: sug, acumula: false, desde: FN.mes }).then(function(){ fnMudou(); }, fnErro); }, 'small') : null]));
      });
      corpo.appendChild(fnCard('Gasto sem orçamento', fnMesCurto(FN.mes), [l]));
    }
  });
}
/* Apagar uma linha do orçamento ali mesmo: o primeiro toque pede
   confirmação no próprio botão, o segundo apaga. Os movimentos ficam. */
function fnOrcApagarBtn(l){
  var armado = false, t = null;
  var b = h('button', { type: 'button', class: 'btn small fn-orc-apagar', title: 'Apagar esta linha do orçamento', 'aria-label': 'Apagar ' + l.nome }, '✕');
  b.addEventListener('click', function(){
    if (!armado) {
      armado = true; b.textContent = 'Apagar?'; b.classList.add('armado');
      t = setTimeout(function(){ armado = false; b.textContent = '✕'; b.classList.remove('armado'); }, 4000);
      return;
    }
    clearTimeout(t); b.disabled = true;
    fnApi('/api/financas/orcamentos/' + l.id, 'DELETE').then(function(){ fnAviso('«' + l.nome + '» saiu do orçamento.'); fnMudou(); }, function(e){ b.disabled = false; fnErro(e); });
  });
  return b;
}
function fnOrcJanela(l){
  var cat = fnSelCategorias(l ? l.categoria_id : '', '— escolhe —');
  if (l) cat.disabled = true;
  var v = h('input', { class: 'fn-in', inputmode: 'decimal', value: l ? String(l.mensal).replace('.', ',') : '', placeholder: '0,00' });
  var ac = h('input', { type: 'checkbox', checked: l ? l.acumula : false });
  var de = h('input', { class: 'fn-in', type: 'month', value: FN.mes });
  var bts = [{ txt: l ? 'Guardar' : 'Criar', pri: true, fn: function(){
    var n = Number(String(v.value).replace(/\s/g, '').replace(',', '.'));
    if (!(n > 0) || !cat.value) { fnAviso('Faltam a categoria e o valor.'); return false; }
    var p = l ? fnApi('/api/financas/orcamentos/' + l.id, 'PATCH', { mensal: n, acumula: ac.checked })
      : fnApi('/api/financas/orcamentos', 'POST', { categoria_id: Number(cat.value), mensal: n, acumula: ac.checked, desde: de.value });
    return p.then(function(){ fnMudou(); }, fnErro);
  } }];
  if (l) bts.push({ txt: 'Apagar linha', fn: function(){ return fnApi('/api/financas/orcamentos/' + l.id, 'DELETE').then(function(){ fnAviso('«' + l.nome + '» saiu do orçamento.'); fnMudou(); }, fnErro); } });
  fnJanela(l ? 'Orçamento · ' + l.nome : 'Novo orçamento', [fnCampo('Categoria', cat), h('div', { class: 'fn-campos' }, [fnCampo('Por mês', v), l ? null : fnCampo('Desde', de)]),
    h('label', { class: 'fn-check' }, [ac, 'Acumula: o que sobra (ou falta) passa para o mês seguinte']),
    h('p', { class: 'fn-nota' }, 'Uma categoria de transferência (PPR, poupança) vira meta de poupança: conta o que lá se pôs.')], bts, { folha: true });
}

/* ======================= ANÁLISE ======================= */
/* O apanhado de cada evento (o casamento, as férias): o que se gastou e o
   que entrou, por categoria, e o atalho para os movimentos. */
function fnEventosCard(corpo){
  var card = h('div', { class: 'card largo', style: 'margin-bottom:14px' }, [h('header', null, [h('h3', null, 'Eventos'), h('span', { class: 'mono' }, 'despesas e receitas por evento da Agenda')])]);
  corpo.appendChild(card);
  apiGestao('/api/financas/eventos').then(function(r){
    var evs = r.eventos || [];
    if (!evs.length) { card.appendChild(h('p', { class: 'fn-nota' }, 'Na Agenda, abre um evento (o casamento, umas férias) e marca «Juntar despesas e receitas nas Finanças». Depois liga os movimentos a ele — na janela do movimento ou, a vários de uma vez, em «Alterar escolhidos».')); return; }
    var tb = h('tbody');
    evs.forEach(function(e){
      var top = e.categorias.filter(function(c){ return c.valor < 0; }).slice(0, 3).map(function(c){ return c.nome.split(' › ').pop() + ' ' + fnEur0(-c.valor); }).join(' · ');
      tb.appendChild(h('tr', { class: 'clic', onclick: function(){ FN.mov.evento = String(e.id); FN.mov.eventoNome = e.title; FN.mov.periodo = 'tudo'; FN.mov.estado = ''; fnIr('movimentos'); } }, [
        h('td', null, [h('b', { style: 'font-weight:500' }, e.title), h('small', { class: 'fn-muted', style: 'display:block' }, fnData(e.day) + (e.ends_on ? ' a ' + fnData(e.ends_on) : '') + ' · ' + e.n + ' movimentos' + (top ? ' · ' + top : ''))]),
        h('td', { class: 'r fn-bad' }, e.despesas ? fnEur(-e.despesas) : '—'), h('td', { class: 'r fn-good' }, e.receitas ? fnEur(e.receitas) : '—'),
        h('td', { class: 'r', style: 'font-weight:600' }, fnEur(e.saldo)),
        h('td', { class: 'c', onclick: function(ev){ ev.stopPropagation(); } }, [(function(){
          var cb = h('input', { type: 'checkbox', title: 'Se marcado, os movimentos deste evento não entram nas despesas e receitas do mês' }); cb.checked = !!e.fora_mes;
          cb.addEventListener('change', function(){ fnApi('/api/financas/eventos/' + e.id, 'PATCH', { fora_mes: cb.checked }).then(function(){ e.fora_mes = cb.checked; FN.cache = {}; }, function(x){ cb.checked = !cb.checked; fnErro(x); }); });
          return h('label', { class: 'fn-check', style: 'justify-content:center;margin:0' }, [cb, h('span', { class: 'fn-muted', style: 'font-size:.75rem' }, 'fora do mês')]);
        })()]),
        h('td', { class: 'r' }, [fnBtn('Ver movimentos', function(){}, 'small')])]));
    });
    card.appendChild(h('div', { class: 'fn-scroll' }, [h('table', { class: 'fn-tab' }, [h('thead', null, [h('tr', null, [h('th', null, 'Evento'), h('th', { class: 'r' }, 'Despesas'), h('th', { class: 'r' }, 'Receitas'), h('th', { class: 'r' }, 'Saldo'), h('th', { title: 'Os movimentos do evento não entram nas despesas e receitas do mês' }, 'Mês'), h('th')])]), tb])]));
  }, function(e){ card.appendChild(h('p', { class: 'fn-nota' }, e.message)); });
}
function fn_financas_analise(corpo){
  fnBarraFiltros(corpo, true);
  fnCarregar(corpo, fnLer('an|' + fnQs(fnFiltro()), '/api/financas/analise?' + fnQs(fnFiltro())), function(d){
    var k = d.kpi;
    corpo.appendChild(h('div', { class: 'fn-kpis' }, [
      fnKpi('Custo fixo / mês', fnEur0(k.custo_fixo), k.fixo_pct == null ? '' : k.fixo_pct + '% da despesa'),
      fnKpi('Custo variável / mês', fnEur0(k.custo_variavel), 'média 12 meses'),
      fnKpi('Taxa de poupança', fnPct(k.taxa_poupanca), '12 meses', k.taxa_poupanca != null && k.taxa_poupanca < 10 ? 'fn-warn' : 'fn-good'),
      fnKpi('Reserva de emergência', k.reserva_meses == null ? '—' : String(k.reserva_meses).replace('.', ',') + ' meses', 'liquidez ÷ despesa média', k.reserva_meses != null && k.reserva_meses < 3 ? 'fn-warn' : ''),
      fnKpi('Dívida / rendimento', fnPct(k.divida_rendimento), 'prestações ÷ entradas', k.divida_rendimento > 35 ? 'fn-bad' : ''),
      fnKpi('Despesa por dia', fnEur(k.despesa_dia), 'média 12 meses')
    ]));
    var l1 = h('div', { class: 'fn-linha' });
    var leg = h('div', { class: 'fn-leg' }, d.grupos.map(function(g, i){ return h('span', null, [h('i', { style: 'background:' + FN_CORES[i % 5] }), g]); }));
    l1.appendChild(fnCard('Despesa mensal por grupo', leg, [d.mensal.some(function(m){ return Object.keys(m.grupos).length; }) ? fnGrafEmpilhado(d.mensal, d.grupos) : fnVazio('Sem despesas nestes meses.')], 'largo'));
    var ant = d.anual.anterior, at = d.anual.atual;
    var temAnt = ant.some(function(v){ return v > 0; });
    var mesesR = FN_MESES.slice();
    l1.appendChild(fnCard(d.anual.ano + ' contra ' + (d.anual.ano - 1), 'despesa acumulada', [
      fnGrafLinhas([temAnt ? { pontos: ant, cor: 'var(--fn-c5)', tracejado: true } : null, { pontos: at, cor: 'var(--accent)', ponto: true }].filter(Boolean), mesesR, 'Despesa acumulada deste ano e do anterior'),
      h('div', { class: 'fn-leg' }, [h('span', null, [h('i', { style: 'background:var(--accent)' }), d.anual.ano + ' · ' + fnEur0(at[at.length - 1] || 0)]),
        temAnt ? h('span', null, [h('i', { style: 'background:var(--fn-c5)' }), (d.anual.ano - 1) + ' no mesmo ponto · ' + fnEur0(ant[at.length - 1] || 0)]) : h('span', { class: 'fn-muted' }, 'sem dados do ano anterior')])
    ]));
    corpo.appendChild(l1);

    var tb = h('tbody');
    d.tabela.forEach(function(r){
      var vm = fnVar(r.mes, r.media12), va = r.ytd_anterior ? fnVar(r.ytd, r.ytd_anterior) : null;
      tb.appendChild(h('tr', null, [h('td', null, r.grupo), h('td', { class: 'r' }, fnEur0(r.media12)), h('td', { class: 'r' }, fnEur0(r.mes)),
        h('td', { class: 'r ' + (vm > 10 ? 'fn-warn' : vm < -10 ? 'fn-good' : '') }, vm == null ? '—' : (vm > 0 ? '+' : '') + Math.round(vm) + '%'),
        h('td', { class: 'r' }, fnEur0(r.ytd)), h('td', { class: 'r' }, r.ytd_anterior ? fnEur0(r.ytd_anterior) : '—'),
        h('td', { class: 'r ' + (va > 10 ? 'fn-warn' : va < -10 ? 'fn-good' : '') }, va == null ? '—' : (va > 0 ? '+' : '') + Math.round(va) + '%'),
        h('td', { class: 'r' }, fnEur0(r.projecao)), h('td', null, [fnSpark(r.serie)]),
        h('td', null, [h('span', { class: 'fn-pill ' + (r.tendencia === 'sobe' ? 'warn' : r.tendencia === 'desce' ? 'good' : '') }, r.tendencia === 'sobe' ? '↑ a subir' : r.tendencia === 'desce' ? '↓ a descer' : 'estável')])]));
    });
    corpo.appendChild(fnCard('Custo por grupo', 'tendência pela recta dos últimos 12 meses', [h('div', { class: 'fn-scroll' }, [h('table', { class: 'fn-tab', style: 'min-width:860px' }, [
      h('thead', null, [h('tr', null, [h('th', null, 'Grupo'), h('th', { class: 'r' }, 'Média/mês'), h('th', { class: 'r' }, fnMesCurto(FN.mes)), h('th', { class: 'r' }, 'vs média'),
        h('th', { class: 'r' }, d.anual.ano + ' até ' + fnMesCurto(FN.mes)), h('th', { class: 'r' }, d.anual.ano - 1), h('th', { class: 'r' }, 'vs ' + (d.anual.ano - 1)), h('th', { class: 'r' }, 'Projeção'), h('th', null, '12 meses'), h('th', null, 'Tendência')])]), tb])])]));

    var l2 = h('div', { class: 'fn-linha' });
    var la = h('div', { class: 'fn-lista' });
    var maxA = Math.max.apply(null, d.areas.map(function(a){ return Math.max(a.entradas, a.saidas); }).concat([1]));
    if (!d.areas.length) la.appendChild(h('p', { class: 'fn-nota' }, 'Sem movimentos neste ano.'));
    d.areas.forEach(function(a){
      la.appendChild(h('div', { class: 'fn-li', style: 'flex-direction:column;align-items:stretch;gap:4px' }, [
        h('div', { class: 'fn-acoes', style: 'justify-content:space-between' }, [h('b', null, a.area), h('span', { class: 'fn-n ' + (a.resultado < 0 ? 'fn-bad' : 'fn-good') }, 'resultado ' + fnEur0(a.resultado))]),
        h('div', { class: 'fn-bar', style: 'height:10px' }, [h('i', { style: 'width:' + (a.entradas / maxA * 100) + '%;background:var(--fn-in)' })]),
        h('div', { class: 'fn-bar', style: 'height:10px' }, [h('i', { style: 'width:' + (a.saidas / maxA * 100) + '%;background:var(--fn-out)' })]),
        h('small', { class: 'fn-muted' }, 'entradas ' + fnEur0(a.entradas) + ' · saídas ' + fnEur0(a.saidas) + (a.financiamento ? ' · financiamento ' + fnEur0(a.financiamento) + ' (não conta)' : ''))]));
    });
    l2.appendChild(fnCard('Pessoal e profissional', d.anual.ano + ' até ' + fnMesCurto(FN.mes), [la]));
    var lr = h('div', { class: 'fn-lista' });
    if (!d.recorrentes.length) lr.appendChild(h('p', { class: 'fn-nota' }, 'Nenhum débito que se repita todos os meses com o mesmo valor (precisa de três meses de extrato).'));
    d.recorrentes.forEach(function(r){
      lr.appendChild(h('div', { class: 'fn-li' }, [h('div', { class: 'g' }, [r.descricao, h('small', null, (r.categoria_id ? fnCatNome(r.categoria_id) + ' · ' : '') + 'desde ' + fnData(r.desde))]),
        r.nova ? h('span', { class: 'fn-pill warn' }, 'nova') : null, h('span', { class: 'fn-n' }, fnEur(r.mensal) + '/mês')]));
    });
    if (d.recorrentes.length) lr.appendChild(h('div', { class: 'fn-caixa', style: 'flex-direction:row;justify-content:space-between' }, [h('span', { class: 'fn-muted' }, 'Por ano'), h('b', { class: 'fn-n' }, fnEur(d.recorrentes_ano))]));
    l2.appendChild(fnCard('Subscrições e débitos fixos', 'detetados no extrato', [lr]));
    corpo.appendChild(l2);
  });
}


/* ======================= SUGESTÕES ======================= */
/* Conta tudo o que o Farol sugere para a lista à vista: categorias da IA,
   entradas que parecem reembolsos, transferências entre contas e tarefas de
   pagamento. As duas últimas leem-se à parte (ficam na cache). */
function fnSugContar(){
  var s = FN.sug || {};
  fnSugPintar();
  fnLer('pares', '/api/financas/pares/sugeridos').then(function(r){ s.pares = (r && r.pares) || []; fnSugPintar(); }, function(){});
  fnLer('tarefasSug', '/api/financas/tarefas/sugeridas').then(function(r){ s.tarefas = (r && r.pares) || []; fnSugPintar(); }, function(){});
}
function fnSugTotais(){
  var s = FN.sug || {};
  return { cat: (s.cat || []).length, reemb: s.reemb || 0, pares: (s.pares || []).length, tarefas: (s.tarefas || []).length };
}
function fnSugPintar(){
  var b = FN.sugBtn;
  if (!b || !b.isConnected) return;
  var t = fnSugTotais(), n = t.cat + t.reemb + t.pares + t.tarefas;
  b.style.display = n ? '' : 'none';
  clear(b);
  b.appendChild(h('span', { class: 'fn-sugst' }, '✦'));
  b.appendChild(document.createTextNode(' Sugestões '));
  b.appendChild(h('span', { class: 'fn-sugn' }, String(n)));
  b.title = [t.cat ? t.cat + ' categorias' : '', t.reemb ? t.reemb + ' reembolsos' : '', t.pares ? t.pares + ' entre contas' : '', t.tarefas ? t.tarefas + ' tarefas' : ''].filter(Boolean).join(' · ');
}

/* A janela das sugestões: um separador por tipo, e em cada linha aceitar
   ou recusar. O que se recusa não volta a ser sugerido. */
function fnSugestoesJanela(aba){
  var t = fnSugTotais();
  var abas = [['cat', 'Categorias', t.cat], ['reemb', 'Reembolsos', t.reemb], ['pares', 'Entre contas', t.pares], ['tarefas', 'Tarefas', t.tarefas]];
  aba = aba || (abas.filter(function(a){ return a[2]; })[0] || abas[0])[0];
  var mexeu = false;
  var seg = h('div', { class: 'fn-seg', role: 'tablist', style: 'margin-bottom:10px' });
  var area = h('div', { class: 'fn-sugarea' });
  var pintarAbas = function(){
    clear(seg);
    abas.forEach(function(a){
      seg.appendChild(h('button', { type: 'button', role: 'tab', class: a[0] === aba ? 'on' : '', onclick: function(){ aba = a[0]; pintarAbas(); desenhar(); } },
        [a[1] + ' ', h('span', { class: 'fn-muted' }, String(a[2]))]));
    });
  };
  var baixa = function(qual, n){ abas.forEach(function(a){ if (a[0] === qual) a[2] = Math.max(0, a[2] - (n === undefined ? 1 : n)); }); pintarAbas(); mexeu = true; };
  var desenhar = function(){
    clear(area);
    if (aba === 'cat') fnSugCategorias(area, baixa);
    else if (aba === 'reemb') fnSugReembolsos(area, baixa);
    else if (aba === 'pares') fnSugPares(area, baixa);
    else fnSugTarefas(area, baixa);
  };
  pintarAbas(); desenhar();
  var j = fnJanela('✦ Sugestões', [h('p', { class: 'fn-nota', style: 'margin-top:0' }, 'O que o Farol acha destes movimentos. Aceita ou recusa uma a uma, ou escolhe várias e decide de uma vez. O que recusares não volta a aparecer.'), seg, area], [], { largo: true });
  /* Ao fechar (seja como for), a lista por baixo volta a ler-se se alguma
     coisa mudou. */
  j.mod.classList.add('fn-sugmod');
  var obs = new MutationObserver(function(){ if (j.ov.isConnected) return; obs.disconnect(); if (mexeu) fnMudou(); });
  obs.observe(document.body, { childList: true });
}

/* Uma lista com caixas de escolher, e por baixo os botões para as escolhidas. */
function fnSugLista(area, itens, linha, acoes){
  var marc = {};
  var lista = h('div', { class: 'fn-lista fn-suglista' });
  var rodape = h('div', { class: 'fn-acoes', style: 'justify-content:space-between;margin-top:10px' });
  var todos = h('input', { type: 'checkbox', 'aria-label': 'Escolher todas' });
  var cont = h('small', { class: 'fn-muted' });
  var escolhidos = function(){ return itens.filter(function(x){ return marc[x._k] && !x._fora; }); };
  var contar = function(){
    var n = escolhidos().length, vivos = itens.filter(function(x){ return !x._fora; }).length;
    cont.textContent = n ? n + ' escolhida' + (n > 1 ? 's' : '') : 'Nenhuma escolhida';
    todos.checked = n && n === vivos;
  };
  var tirar = function(x){ x._fora = true; delete marc[x._k]; if (x._el && x._el.parentNode) x._el.parentNode.removeChild(x._el); contar();
    if (!itens.some(function(y){ return !y._fora; })) { clear(area); area.appendChild(fnVazio('Já não há sugestões aqui.', null)); } };
  itens.forEach(function(x, i){
    x._k = 'k' + i;
    var cb = h('input', { type: 'checkbox', 'aria-label': 'Escolher', onchange: function(e){ marc[x._k] = e.target.checked; contar(); } });
    x._cb = cb;
    x._el = h('div', { class: 'fn-sugli' }, [cb].concat(linha(x, function(){ tirar(x); })));
    lista.appendChild(x._el);
  });
  todos.addEventListener('change', function(){ itens.forEach(function(x){ if (!x._fora) { marc[x._k] = todos.checked; x._cb.checked = todos.checked; } }); contar(); });
  rodape.appendChild(h('label', { class: 'fn-check' }, [todos, cont]));
  rodape.appendChild(h('div', { class: 'fn-acoes' }, acoes.map(function(a){
    return fnBtn(a[0], function(){
      var es = escolhidos();
      if (!es.length) { fnAviso('Não escolheste nenhuma.'); return; }
      Promise.resolve(a[1](es)).then(function(ok){ if (ok !== false) es.forEach(tirar); }, fnErro);
    }, a[2] || 'small');
  })));
  area.appendChild(lista);
  area.appendChild(rodape);
  contar();
}
function fnSugCab(titulo, valor, sub){
  return h('div', { style: 'flex:1;min-width:0' }, [
    h('div', { style: 'display:flex;gap:8px;justify-content:space-between' }, [h('b', { style: 'font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, titulo),
      h('b', { class: 'fn-n' + (valor < 0 ? '' : ' fn-good'), style: 'font-weight:500;white-space:nowrap' }, fnEur(valor))]),
    h('small', { class: 'fn-muted', style: 'display:block' }, sub)]);
}
function fnSugQs(estado){
  var p = new URLSearchParams((FN.sug && FN.sug.qs) || fnMovQs());
  p.set('estado', estado); p.delete('id');
  return '/api/financas/movimentos?' + p.toString() + '&desde=0&limite=500';
}
function fnSugRecusar(tipo, itens){
  return fnApi('/api/financas/sugestoes/recusar', 'POST', { tipo: tipo, itens: itens }).then(function(r){
    delete FN.cache['pares']; delete FN.cache['tarefasSug'];
    fnAviso(r.feitos === 1 ? 'Recusada. Não volta a ser sugerida.' : r.feitos + ' recusadas. Não voltam a ser sugeridas.'); return r;
  });
}

/* Categorias da IA: a sugerida já escolhida numa caixa — aceitar fica com a
   que estiver na caixa (a da IA ou outra que se escolha). */
function fnSugCategorias(area, baixa){
  area.appendChild(h('p', { class: 'fn-nota' }, 'A ler…'));
  apiGestao(fnSugQs('sugestoes')).then(function(d){
    clear(area);
    var ms = (d.movimentos || []).filter(function(m){ return !m.categoria_id && m.ia_categoria_id; });
    if (!ms.length) { area.appendChild(fnVazio('Não há categorias sugeridas.', null)); return; }
    var aceitar = function(lista){
      var iguais = lista.filter(function(m){ return Number(m._sel.value) === m.ia_categoria_id; }).map(function(m){ return m.id; });
      var outras = lista.filter(function(m){ return m._sel.value && Number(m._sel.value) !== m.ia_categoria_id; });
      var semNada = lista.filter(function(m){ return !m._sel.value; });
      if (semNada.length) { fnAviso('Escolhe uma categoria em todas as que vais aceitar.'); return Promise.resolve(false); }
      var ps = [];
      if (iguais.length) ps.push(fnApi('/api/financas/movimentos/lote', 'POST', { ids: iguais, aceitar: true }));
      outras.forEach(function(m){ ps.push(fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { categoria_id: Number(m._sel.value) })); });
      return Promise.all(ps).then(function(){ baixa('cat', lista.length); fnAviso(lista.length === 1 ? 'Categorizado.' : lista.length + ' categorizados.'); });
    };
    var recusar = function(lista){
      return fnSugRecusar('categoria', lista.map(function(m){ return { movimento_id: m.id }; })).then(function(){ baixa('cat', lista.length); });
    };
    fnSugLista(area, ms, function(m, tirar){
      var c = fnConta(m.conta_id);
      m._sel = fnSelCategorias(m.ia_categoria_id, '— escolhe —');
      m._sel.value = String(m.ia_categoria_id);
      m._sel.style.maxWidth = '210px';
      /* De quem do agregado é a despesa: ajuda a escolher a categoria
         (a semanada da Maria, o ginásio da Sofia). Grava logo. */
      var dq = h('span', { class: 'fn-sugdq' });
      var pintarDq = function(){
        clear(dq);
        var b = fnDeQuem(m);
        b.addEventListener('click', function(){ fnEscolherPessoa([m.id], fnIdsPessoas(m), function(pids){
          m.person_ids = pids; m.pessoas_nomes = pids.map(fnPessoaNome); pintarDq(); baixa('cat', 0);
          fnAviso(pids.length ? 'De ' + pids.map(fnPessoaNome).join(', ') + '.' : 'Sem pessoa.'); }); });
        dq.appendChild(b);
      };
      pintarDq();
      return [fnSugCab(m.titulo || m.descricao, m.valor, fnData(m.data) + ' · ' + (c ? c.nome : '') + (m.titulo && m.titulo !== m.descricao ? ' · ' + m.descricao : '')),
        h('div', { class: 'fn-sugdir' }, [dq,
          h('span', { class: 'fn-pill ai', title: 'Confiança da sugestão' }, '✦ ' + Math.round((m.ia_confianca || 0) * 100) + '%'), m._sel,
          fnBtn('Aceitar', function(){ aceitar([m]).then(function(ok){ if (ok !== false) tirar(); }, fnErro); }, 'primary small'),
          fnBtn('Recusar', function(){ recusar([m]).then(tirar, fnErro); }, 'small')])];
    }, [['Recusar escolhidas', recusar], ['Aceitar escolhidas', aceitar, 'primary small']]);
  }, function(e){ clear(area); area.appendChild(fnVazio('Não foi possível ler.', e.message)); });
}

/* Entradas que parecem alguém a devolver uma parte, ou a parte de uma conta. */
function fnSugReembolsos(area, baixa){
  area.appendChild(h('p', { class: 'fn-nota' }, 'A ler…'));
  apiGestao(fnSugQs('reembolsos')).then(function(d){
    clear(area);
    var ms = (d.movimentos || []).filter(function(m){ return (m.reembolso || m.divisao) && !m.cc_pessoa_id; });
    if (!ms.length) { area.appendChild(fnVazio('Não há reembolsos sugeridos.', null)); return; }
    var um = function(m){
      if (m.reembolso) return fnApi('/api/financas/movimentos/' + m.id, 'PATCH', { cc_pessoa_id: m.reembolso.pessoa_id });
      return fnApi('/api/financas/movimentos/' + m.id + '/devolucao', 'POST', { debito_id: m.divisao.movimento_id, creditos: m.divisao.pagos.map(function(x){ return { id: x.id }; }) });
    };
    var aceitar = function(lista){
      return lista.reduce(function(p, m){ return p.then(function(){ return um(m); }); }, Promise.resolve()).then(function(){
        baixa('reemb', lista.length); fnAviso(lista.length === 1 ? 'Ligado.' : lista.length + ' ligados.'); });
    };
    var recusar = function(lista){
      var its = lista.map(function(m){ return m.reembolso ? { movimento_id: m.id, alvo_id: m.reembolso.pessoa_id } : { movimento_id: m.id, alvo_id: 0 }; });
      var reemb = its.filter(function(x, i){ return lista[i].reembolso; }), div = its.filter(function(x, i){ return !lista[i].reembolso; });
      var ps = [];
      if (reemb.length) ps.push(fnSugRecusar('reembolso', reemb));
      if (div.length) ps.push(fnSugRecusar('divisao', div));
      return Promise.all(ps).then(function(){ baixa('reemb', lista.length); });
    };
    fnSugLista(area, ms, function(m, tirar){
      var c = fnConta(m.conta_id);
      var o = m.reembolso ? 'Reembolso de ' + m.reembolso.nome + (m.reembolso.motivo ? ' — ' + m.reembolso.motivo : '')
        : 'A parte de «' + m.divisao.descricao + '»';
      var conf = (m.reembolso || m.divisao).confianca;
      return [fnSugCab(m.titulo || m.descricao, m.valor, fnData(m.data) + ' · ' + (c ? c.nome : '')),
        h('div', { class: 'fn-sugdir' }, [
          h('span', { class: 'fn-pill ai', style: 'max-width:260px;white-space:normal;text-align:left' }, '✦ ' + o + (conf ? ' · ' + Math.round(conf * 100) + '%' : '')),
          fnBtn('Aceitar', function(){ aceitar([m]).then(tirar, fnErro); }, 'primary small'),
          fnBtn('Recusar', function(){ recusar([m]).then(tirar, fnErro); }, 'small')])];
    }, [['Recusar escolhidas', recusar], ['Aceitar escolhidas', aceitar, 'primary small']]);
  }, function(e){ clear(area); area.appendChild(fnVazio('Não foi possível ler.', e.message)); });
}

/* Transferências que parecem ir de uma conta para outra. */
function fnSugPares(area, baixa){
  var ps = (FN.sug && FN.sug.pares) || [];
  if (!ps.length) { area.appendChild(fnVazio('Não há transferências sugeridas.', null)); return; }
  var aceitar = function(lista){
    return fnApi('/api/financas/pares', 'POST', { pares: lista.map(function(x){ return [x.saida.id, x.entrada.id]; }) }).then(function(r){
      delete FN.cache['pares']; baixa('pares', lista.length); fnAviso((r.feitos || lista.length) + ' ligadas.'); });
  };
  var recusar = function(lista){
    return fnApi('/api/financas/pares/nao', 'POST', { pares: lista.map(function(x){ return [x.saida.id, x.entrada.id]; }) }).then(function(){
      delete FN.cache['pares']; baixa('pares', lista.length); fnAviso('Não voltam a ser sugeridas.'); });
  };
  fnSugLista(area, ps.slice(), function(x, tirar){
    return [h('div', { style: 'flex:1;min-width:0' }, [
        h('div', { style: 'display:flex;gap:8px;justify-content:space-between' }, [h('b', { style: 'font-weight:500' }, x.saida.conta + ' → ' + x.entrada.conta), h('b', { class: 'fn-n', style: 'font-weight:500' }, fnEur(-x.saida.valor))]),
        h('small', { class: 'fn-muted', style: 'display:block' }, fnData(x.saida.data) + ' · ' + x.saida.descricao),
        h('small', { class: 'fn-muted', style: 'display:block' }, fnData(x.entrada.data) + ' · ' + x.entrada.descricao)]),
      h('div', { class: 'fn-sugdir' }, [
        h('span', { class: 'fn-pill ' + (x.duvidoso ? 'warn' : 'ai') }, x.duvidoso ? 'há outra igual' : '✦ ' + Math.round(x.confianca * 100) + '%'),
        fnBtn('Ligar', function(){ aceitar([x]).then(tirar, fnErro); }, 'primary small'),
        fnBtn('Não são', function(){ recusar([x]).then(tirar, fnErro); }, 'small')])];
  }, [['Recusar escolhidas', recusar], ['Ligar escolhidas', aceitar, 'primary small']]);
}

/* Movimentos que parecem pagar uma tarefa de pagamento. */
function fnSugTarefas(area, baixa){
  var ps = ((FN.sug && FN.sug.tarefas) || []).slice();
  if (!ps.length) { area.appendChild(fnVazio('Não há tarefas sugeridas.', null)); return; }
  var aceitar = function(lista){
    var ok = lista.filter(function(x){ return !x.conflito; });
    if (!ok.length) { fnAviso('Essas têm despesas diferentes: abre o movimento para escolher.'); return Promise.resolve(false); }
    var pares = ok.map(function(x){ return { movimento_id: x.movimento.id, task_id: x.tarefa.id }; });
    return fnApi('/api/financas/tarefas/ligar', 'POST', { pares: pares, ids: pares.map(function(x){ return x.movimento_id; }) }).then(function(r){
      delete FN.cache['tarefasSug']; baixa('tarefas', r.ligados);
      apiGestao('/api/gestao').then(function(d){ window.G = d; }, function(){});
      fnAviso(r.ligados + ' ligados' + (r.saltados.length ? '; ' + r.saltados.length + ' ficaram por ligar (' + r.saltados[0].motivo + ')' : '') + '.');
    });
  };
  var recusar = function(lista){
    return fnSugRecusar('tarefa', lista.map(function(x){ return { movimento_id: x.movimento.id, alvo_id: x.tarefa.id }; })).then(function(){ baixa('tarefas', lista.length); });
  };
  fnSugLista(area, ps, function(x, tirar){
    var t = x.tarefa, mv = x.movimento;
    return [h('div', { style: 'flex:1;min-width:0' }, [
        h('div', { style: 'display:flex;gap:8px;justify-content:space-between' }, [h('b', { style: 'font-weight:500' }, t.title), h('b', { class: 'fn-n', style: 'font-weight:500' }, fnEur(mv.valor))]),
        h('small', { class: 'fn-muted', style: 'display:block' }, fnData(mv.data) + ' · ' + mv.conta + ' · ' + mv.descricao),
        h('small', { class: 'fn-muted', style: 'display:block' }, [t.area, t.paid_on ? 'paga a ' + fnData(t.paid_on) : 'por pagar' + (t.due_on ? ', vence a ' + fnData(t.due_on) : '')].filter(Boolean).join(' · ') + ' · ' + x.porque.join(' · '))]),
      h('div', { class: 'fn-sugdir' }, [
        x.conflito ? h('span', { class: 'fn-pill warn' }, 'despesas diferentes') : h('span', { class: 'fn-pill ai' }, '✦ ' + Math.round(x.score * 100) + '%' + (t.paid_on ? '' : ' · fica paga')),
        x.conflito ? null : fnBtn('Ligar', function(){ aceitar([x]).then(function(ok){ if (ok !== false) tirar(); }, fnErro); }, 'primary small'),
        fnBtn('Não é', function(){ recusar([x]).then(tirar, fnErro); }, 'small')])];
  }, [['Recusar escolhidas', recusar], ['Ligar escolhidas', aceitar, 'primary small']]);
}


/* ======================= SUGERIR O ORÇAMENTO ======================= */
/* Para cada categoria de despesa (e o total do grupo), o gasto médio por mês
   nos últimos 12 meses fechados — e a mediana, que não se deixa levar por um
   mês fora do normal. A sugestão é a média arredondada aos 5 € acima; nas
   fixas, a mediana. Escolhem-se as linhas e aplica-se: cria o orçamento ou
   muda o valor do que já existe. */
function fnOrcSugerirJanela(){
  var area = h('div', null, [h('p', { class: 'fn-nota' }, 'A ler os últimos 12 meses…')]);
  var hj = fnHoje(), fim = fnSomaMes(hj.slice(0, 7), -1), ini = fnSomaMes(fim, -11);
  var j = fnJanela('✦ Sugestão de orçamento', [h('p', { class: 'fn-nota', style: 'margin-top:0' },
    'Gasto por mês de ' + fnMesCurto(ini) + ' a ' + fnMesCurto(fim) + ', por categoria e subcategoria. A sugestão é a média arredondada aos 5 €; nas despesas fixas, o valor de um mês em que se pagou. Escolhe as linhas que queres mudar; podes acertar o valor antes de aplicar.'), area], [], { largo: true });
  j.mod.classList.add('fn-sugmod');
  Promise.all([
    apiGestao('/api/financas/movimentos?de=' + ini + '-01&ate=' + fim + '-' + new Date(Number(fim.slice(0, 4)), Number(fim.slice(5, 7)), 0).getDate() + '&limite=50000&ambito=tudo'),
    apiGestao('/api/financas/orcamentos?ambito=' + (FN.ambito || 'tudo') + '&meninas=' + (FN.meninas || 'incluir'))
  ]).then(function(r){
    clear(area);
    var ms = r[0].movimentos || [], orc = {};
    (r[1].linhas || []).forEach(function(l){ orc[l.categoria_id] = l; });
    var meses = []; for (var k = ini; k <= fim; k = fnSomaMes(k, 1)) meses.push(k);
    var comDados = meses.filter(function(m){ return ms.some(function(x){ return x.data.slice(0, 7) === m; }); });
    var n = Math.max(1, comDados.length);
    /* Familiar ou profissional, como na página: as familiares contam só as
       contas pessoais; as profissionais contam todas. */
    var amb = FN.ambito || 'tudo';
    var cats = FN.base.categorias.filter(function(c){
      if (c.natureza !== 'despesa' || c.ativo === false) return false;
      var p = fnCatProf(c); return amb === 'profissional' ? p : amb === 'pessoal' ? !p : amb !== 'investimentos';
    });
    var contaPes = {}; FN.base.contas.forEach(function(c){ contaPes[c.id] = c.pessoal && c.tipo !== 'investimento'; });
    var catPor = {}; FN.base.categorias.forEach(function(c){ catPor[c.id] = c; });
    var por = {};
    ms.forEach(function(x){ if (!x.categoria_id || x.natureza !== 'despesa') return;
      if (!fnCatProf(catPor[x.categoria_id]) && !contaPes[x.conta_id]) return; var c = por[x.categoria_id] = por[x.categoria_id] || {}; var mo = x.data.slice(0, 7); c[mo] = (c[mo] || 0) - Number(x.valor); });
    var r5 = function(v){ return v > 0 ? Math.ceil(v / 5) * 5 : 0; };
    var linhas = cats.map(function(c){
      var v = comDados.map(function(m){ return Math.max(0, (por[c.id] || {})[m] || 0); });
      var media = v.reduce(function(a, b){ return a + b; }, 0) / n;
      var ord = v.slice().sort(function(a, b){ return a - b; }), med = ord.length ? (ord.length % 2 ? ord[(ord.length - 1) / 2] : (ord[ord.length / 2 - 1] + ord[ord.length / 2]) / 2) : 0;
      var pagos = v.filter(function(x){ return x > 0; }), meses0 = pagos.length;
      /* Numa fixa, o valor típico é o de um mês em que se pagou (a renda não
         passa a 400 € por ter sido paga só em 4 meses aqui): a mediana dos
         meses pagos, para um pagamento fora do normal não a levar. */
      var pg = pagos.slice().sort(function(a, b){ return a - b; }), tipico = meses0 ? (meses0 % 2 ? pg[(meses0 - 1) / 2] : (pg[meses0 / 2 - 1] + pg[meses0 / 2]) / 2) : 0;
      return { c: c, media: media, mediana: med, meses: meses0, atual: orc[c.id] ? orc[c.id].mensal : null, linha: orc[c.id], sug: r5(c.fixa ? tipico : media) };
    }).filter(function(x){ return x.media >= 1 || x.atual; });
    if (!linhas.length) { area.appendChild(fnVazio('Sem gastos categorizados nestes meses.', null)); return; }
    var grupos = {};
    linhas.forEach(function(x){ (grupos[x.c.grupo || 'Outras'] = grupos[x.c.grupo || 'Outras'] || []).push(x); });
    var tb = h('tbody'), escolhidas = [];
    var totais = h('span', { class: 'fn-muted' });
    var recontar = function(){
      var t = 0, ta = 0; linhas.forEach(function(x){ t += x._val(); ta += x.atual || 0; });
      totais.textContent = 'Total sugerido ' + fnEur0(t) + '/mês · orçado hoje ' + fnEur0(ta) + '/mês';
      Object.keys(grupos).forEach(function(g){ var cel = grupos[g]._cel; if (cel) cel.textContent = fnEur0(grupos[g].reduce(function(s, x){ return s + x._val(); }, 0)); });
    };
    Object.keys(grupos).sort(function(a, b){
      var sa = grupos[a].reduce(function(s, x){ return s + x.media; }, 0), sb = grupos[b].reduce(function(s, x){ return s + x.media; }, 0); return sb - sa;
    }).forEach(function(g){
      var ls = grupos[g].sort(function(a, b){ return b.media - a.media; });
      var sm = ls.reduce(function(s, x){ return s + x.media; }, 0), sa = ls.reduce(function(s, x){ return s + (x.atual || 0); }, 0);
      grupos[g]._cel = h('td', { class: 'r', style: 'font-weight:600' });
      tb.appendChild(h('tr', { class: 'grp' }, [h('td', { colspan: 2 }, g), h('td', { class: 'r' }, fnEur0(sm)), h('td'), h('td', { class: 'r' }, sa ? fnEur0(sa) : '—'), grupos[g]._cel]));
      ls.forEach(function(x){
        var cb = h('input', { type: 'checkbox', 'aria-label': 'Aplicar a ' + x.c.nome });
        var inp = h('input', { class: 'fn-in', inputmode: 'decimal', value: String(x.sug), style: 'width:80px;text-align:right' });
        x._val = function(){ var v = Number(String(inp.value).replace(',', '.')); return v > 0 ? v : 0; };
        x._cb = cb;
        /* Nada vem escolhido: escolhe-se o que se quer mudar. */
        inp.addEventListener('input', function(){ cb.checked = true; recontar(); });
        var dif = x.atual != null ? x.sug - x.atual : null;
        tb.appendChild(h('tr', null, [
          h('td', null, [cb]),
          h('td', null, [x.c.nome, h('small', { class: 'fn-muted', style: 'display:block' }, (x.c.fixa ? 'fixa · ' : '') + 'gasto em ' + x.meses + ' de ' + n + ' meses')]),
          h('td', { class: 'r' }, fnEur0(x.media)), h('td', { class: 'r fn-muted' }, fnEur0(x.mediana)),
          h('td', { class: 'r' }, x.atual != null ? [fnEur0(x.atual), dif && Math.abs(dif) >= 5 ? h('small', { class: dif > 0 ? 'fn-bad' : 'fn-good', style: 'display:block' }, (dif > 0 ? '+' : '−') + fnEur0(Math.abs(dif))) : null] : h('span', { class: 'fn-muted' }, 'sem orçamento')),
          h('td', { class: 'r' }, [inp])]));
      });
    });
    area.appendChild(h('div', { class: 'fn-scroll', style: 'max-height:58vh;overflow:auto' }, [h('table', { class: 'fn-tab' }, [
      h('thead', null, [h('tr', null, [h('th'), h('th', null, 'Categoria'), h('th', { class: 'r' }, 'Média/mês'), h('th', { class: 'r' }, 'Mediana'), h('th', { class: 'r' }, 'Orçado hoje'), h('th', { class: 'r' }, 'Sugestão')])]), tb])]));
    var todas = h('input', { type: 'checkbox', 'aria-label': 'Escolher todas' });
    todas.addEventListener('change', function(){ linhas.forEach(function(x){ x._cb.checked = todas.checked; }); });
    var aplicar = fnBtn('Aplicar escolhidas', function(){
      var es = linhas.filter(function(x){ return x._cb.checked && x._val() > 0; });
      if (!es.length) { fnAviso('Não escolheste nenhuma.'); return; }
      aplicar.disabled = true;
      es.reduce(function(p, x){ return p.then(function(){
        return x.linha ? fnApi('/api/financas/orcamentos/' + x.linha.id, 'PATCH', { mensal: x._val() })
          : fnApi('/api/financas/orcamentos', 'POST', { categoria_id: x.c.id, mensal: x._val(), acumula: false, desde: FN.mes });
      }); }, Promise.resolve()).then(function(){
        fnAviso(es.length + (es.length === 1 ? ' linha do orçamento atualizada.' : ' linhas do orçamento atualizadas.'));
        j.fechar(); fnMudou();
      }, function(e){ aplicar.disabled = false; fnErro(e); });
    }, 'primary');
    area.appendChild(h('div', { class: 'fn-acoes', style: 'justify-content:space-between;margin-top:10px' }, [h('label', { class: 'fn-check' }, [todas, 'Todas']), totais, aplicar]));
    recontar();
  }, function(e){ clear(area); area.appendChild(fnVazio('Não foi possível ler.', e.message)); });
}

/* Uma categoria é profissional se for da área Profissional (Crédito Agrícola,
   Cúpula Arejada…) ou do grupo «Negócio …»/«Profissional» — a mesma regra do
   servidor para separar o orçamento familiar do profissional. */
function fnCatProf(c){
  if (!c) return false;
  if (/^(Negócio|Profissional)/i.test(c.grupo || '')) return true;
  var cs = (window.G && (G.contextos || G.contexts)) || [], por = {};
  cs.forEach(function(x){ por[x.id] = x; });
  var x = por[c.context_id], n = 0;
  while (x && x.parent_id && n++ < 10) x = por[x.parent_id];
  return Boolean(x && /profiss/i.test(x.name || ''));
}


/* ======================= EVENTOS ======================= */
/* Quanto custou cada evento da Agenda (o casamento, as férias) e em quê.
   Em cima, o resumo do evento: quanto se gastou, quanto entrou e quanto do
   gasto ficou coberto. Por baixo, em quê (donut), quando (colunas), de quem
   (com as caras da família) e as maiores despesas; no fim a lista, que se
   filtra carregando numa categoria ou numa pessoa. */
var FE_CORES = ['#14213D', '#F3C27A', '#3E6FB0', '#C46A1F', '#8C7BC4', '#2E8B57', '#B5525C', '#93A3A4'];
function feCss(){
  if (document.getElementById('fe-css')) return;
  var css =
    '.fe-hero{background:var(--navy,#14213D);color:#fff;border-radius:var(--radius);padding:20px 22px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px 28px;align-items:end;margin-bottom:14px}' +
    '.fe-hero .k{font-family:var(--mono);font-size:.625rem;letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.62)}' +
    '.fe-hero h2{margin:4px 0 2px;font-size:1.5rem;font-weight:600;letter-spacing:-.01em;color:#fff;line-height:1.2}' +
    '.fe-hero .sub{font-size:.8125rem;color:rgba(255,255,255,.72)}' +
    '.fe-hero .liq{text-align:right}' +
    '.fe-hero .liq b{display:block;font-family:var(--mono);font-size:2.1rem;font-weight:500;letter-spacing:-.03em;color:var(--ambar,#F3C27A);line-height:1.1;white-space:nowrap}' +
    '.fe-cob{grid-column:1/-1}' +
    '.fe-cob .trilho{position:relative;height:12px;border-radius:999px;background:rgba(255,255,255,.14);overflow:hidden}' +
    '.fe-cob .trilho span{position:absolute;left:0;top:0;bottom:0;border-radius:999px;background:var(--ambar,#F3C27A)}' +
    '.fe-cob .leg{display:flex;flex-wrap:wrap;gap:6px 22px;margin-top:10px;font-size:.8125rem;color:rgba(255,255,255,.8)}' +
    '.fe-cob .leg b{font-family:var(--mono);font-weight:500;color:#fff;margin-left:6px}' +
    '.fe-cob .leg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;vertical-align:0}' +
    '.fe-stats{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1px;background:rgba(255,255,255,.12);border-radius:10px;overflow:hidden}' +
    '.fe-stats > div{background:var(--navy-2,#1E2D4D);padding:10px 14px;min-width:0}' +
    '.fe-stats span{display:block;font-family:var(--mono);font-size:.5625rem;letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.55)}' +
    '.fe-stats b{display:block;font-family:var(--mono);font-weight:500;font-size:1.05rem;color:#fff;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.fe-stats small{display:block;font-size:.6875rem;color:rgba(255,255,255,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.fe-evs{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-bottom:14px}' +
    '.fe-ev{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:14px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;font:inherit;color:var(--ink);transition:border-color .15s,transform .15s}' +
    '.fe-ev:hover{border-color:var(--accent);transform:translateY(-1px)}' +
    '.fe-ev b{font-size:.9375rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.fe-ev small{font-size:.75rem;color:var(--muted)}' +
    '.fe-ev .v{font-family:var(--mono);font-size:1.15rem;font-weight:500}' +
    '.fe-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:14px}' +
    '@media (max-width:900px){.fe-grid{grid-template-columns:1fr}}' +
    '.fe-grid > .card{margin:0;min-width:0}' +
    '.fe-donut{display:grid;grid-template-columns:150px minmax(0,1fr);gap:18px;align-items:start}' +
    '.fe-mais{margin:4px 8px 0;font-size:.75rem;color:var(--accent-ink);background:none;border:0;padding:4px 0;cursor:pointer;font-weight:600}' +
    '.fe-donut > div:first-child{display:flex;justify-content:center}' +
    '@media (max-width:520px){.fe-donut{grid-template-columns:1fr}.fe-donut svg{margin:0 auto}.fe-hero{grid-template-columns:1fr}.fe-hero .liq{text-align:left}}' +
    '.fe-cat{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:7px 8px;border-radius:8px;cursor:pointer}' +
    '.fe-cat:hover{background:var(--surface-2)}' +
    '.fe-cat.on{background:var(--accent-soft)}' +
    '.fe-cat i{width:10px;height:10px;border-radius:3px}' +
    '.fe-cat .n{min-width:0}' +
    '.fe-cat .n b{display:block;font-size:.8125rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.fe-cat .n small{display:block;font-size:.6875rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.fe-cat .v{text-align:right;font-family:var(--mono);font-size:.8125rem;white-space:nowrap}' +
    '.fe-cat .v small{display:block;color:var(--muted);font-size:.6875rem}' +
    '.fe-col svg{display:block;width:100%;height:auto;overflow:visible}' +
    '.fe-pes{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 12px;align-items:center;padding:8px;border-radius:8px;cursor:pointer}' +
    '.fe-pes:hover{background:var(--surface-2)}.fe-pes.on{background:var(--accent-soft)}' +
    '.fe-caras{display:flex}.fe-caras span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:.6875rem;font-weight:700;border:2px solid var(--surface);overflow:hidden;flex:none}' +
    '.fe-caras span + span{margin-left:-6px}.fe-caras img{width:100%;height:100%;object-fit:cover}' +
    '.fe-pes .n b{display:block;font-size:.8125rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.fe-pes .bar{margin-top:5px;height:6px}' +
    '.fe-pes .v{text-align:right;font-family:var(--mono);font-size:.8125rem;white-space:nowrap}.fe-pes .v small{display:block;color:var(--muted);font-size:.6875rem}' +
    '.fe-top{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:2px 10px;align-items:center;padding:8px;border-radius:8px;cursor:pointer}' +
    '.fe-top:hover{background:var(--surface-2)}' +
    '.fe-top .r{font-family:var(--mono);font-size:.75rem;color:var(--faint);text-align:center}' +
    '.fe-top .n b{display:block;font-size:.8125rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.fe-top .n small{display:block;font-size:.6875rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.fe-top .v{font-family:var(--mono);font-size:.875rem;white-space:nowrap}' +
    '.fe-lista-topo{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
    '.fe-lista-topo .fn-in{width:200px}' +
    '.fe-tabw{max-height:520px;overflow:auto}' +
    '.fe-tabw thead th{position:sticky;top:0;background:var(--surface);z-index:1}' +
    '.fe-ajuda{font-size:.75rem;color:var(--muted);cursor:help;border-bottom:1px dotted var(--faint)}';
  document.head.appendChild(h('style', { id: 'fe-css' }, css));
}
function feCara(p, nome){
  if (!p) return h('span', { style: 'background:var(--faint)', title: nome || '' }, nome && nome !== 'Sem pessoa' ? nome.slice(0, 1).toUpperCase() : '?');
  return h('span', { style: 'background:' + (p.color || 'var(--navy-3,#2A3A5E)'), title: p.name }, p.tem_avatar
    ? [h('img', { alt: '', src: '/api/pessoas/' + p.id + '/avatar?v=' + encodeURIComponent(p.avatar_em || '1') })]
    : (p.initials || String(p.name || '?').slice(0, 1).toUpperCase()));
}
function feQuando(e){
  var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  var d = new Date(e.day + 'T00:00:00'), n = Math.round((d - hoje) / 864e5);
  var txt = n === 0 ? 'é hoje' : n > 0 ? 'daqui a ' + n + (n === 1 ? ' dia' : ' dias') : (n > -60 ? 'há ' + (-n) + ' dias' : 'há ' + Math.round(-n / 30.4) + ' meses');
  var dt = Number(e.day.slice(8, 10)) + ' de ' + FN_MESES_L[Number(e.day.slice(5, 7)) - 1] + ' de ' + e.day.slice(0, 4);
  if (e.ends_on && e.ends_on !== e.day) dt += ' a ' + Number(e.ends_on.slice(8, 10)) + ' de ' + FN_MESES_L[Number(e.ends_on.slice(5, 7)) - 1];
  return dt + ' · ' + txt;
}
function feDonut(fatias, total){
  var R = 64, r = 42, c = 75, a = -Math.PI / 2, p = [];
  if (fatias.length === 1) {
    p.push('<circle cx="' + c + '" cy="' + c + '" r="' + ((R + r) / 2) + '" fill="none" stroke="' + fatias[0][1] + '" stroke-width="' + (R - r) + '"/>');
  } else fatias.forEach(function(f){
    var v = f[0] / total * Math.PI * 2, b = a + v, g = v > Math.PI ? 1 : 0;
    var pt = function(rad, ang){ return (c + rad * Math.cos(ang)).toFixed(2) + ' ' + (c + rad * Math.sin(ang)).toFixed(2); };
    p.push('<path d="M' + pt(R, a) + ' A' + R + ' ' + R + ' 0 ' + g + ' 1 ' + pt(R, b) + ' L' + pt(r, b) + ' A' + r + ' ' + r + ' 0 ' + g + ' 0 ' + pt(r, a) + 'Z" fill="' + f[1] + '" stroke="var(--surface)" stroke-width="1.5"><title>' + fnEsc(f[2]) + '</title></path>');
    a = b;
  });
  p.push('<text x="' + c + '" y="' + (c - 2) + '" text-anchor="middle" font-family="var(--mono)" font-size="15" font-weight="600" fill="var(--ink)">' + fnEsc(fnEur0(total)) + '</text>');
  p.push('<text x="' + c + '" y="' + (c + 14) + '" text-anchor="middle" font-family="var(--mono)" font-size="8" letter-spacing="1" fill="var(--muted)">TOTAL</text>');
  return h('div', { html: '<svg viewBox="0 0 150 150" width="150" height="150" role="img" aria-label="Distribuição por categoria">' + p.join('') + '</svg>' });
}
function feColunas(itens, marca){
  var W = 520, H = 190, base = 160, topo = 22, n = itens.length || 1, gap = n > 14 ? 4 : 10;
  var lw = (W - gap * (n - 1)) / n, mx = Math.max.apply(null, itens.map(function(x){ return x.v; }).concat([1])), p = [];
  for (var k = 1; k <= 3; k++) { var yy = base - (base - topo) * k / 3; p.push('<line x1="0" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--line-soft)" stroke-dasharray="2 4"/>'); }
  itens.forEach(function(x, i){
    var hh = Math.max(2, (base - topo) * Math.max(0, x.v) / mx), xx = i * (lw + gap), y = base - hh, cor = x.marca ? 'var(--ambar,#F3C27A)' : 'var(--navy,#14213D)';
    p.push('<rect x="' + xx.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + lw.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="4" fill="' + cor + '"><title>' + fnEsc(x.rot + ' · ' + fnEur(x.v) + ' · ' + x.n) + '</title></rect>');
    if (n <= 14) p.push('<text x="' + (xx + lw / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="var(--ink-2)">' + fnEsc(fnEur0(x.v).replace(' €', '')) + '</text>');
    if (n <= 14 || i % Math.ceil(n / 10) === 0) p.push('<text x="' + (xx + lw / 2).toFixed(1) + '" y="' + (base + 16) + '" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="' + (x.marca ? 'var(--warn)' : 'var(--muted)') + '"' + (x.marca ? ' font-weight="700"' : '') + '>' + fnEsc(x.rot) + '</text>');
  });
  p.push('<line x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '" stroke="var(--line)"/>');
  var leg = marca ? h('div', { class: 'fn-leg', style: 'margin-top:8px' }, [h('span', null, [h('i', { style: 'background:var(--navy,#14213D)' }), 'antes e depois']), h('span', null, [h('i', { style: 'background:var(--ambar,#F3C27A)' }), marca])]) : null;
  return h('div', { class: 'fe-col' }, [h('div', { html: '<svg viewBox="0 0 ' + W + ' ' + (H + 4) + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Ao longo do tempo">' + p.join('') + '</svg>' }), leg]);
}

function fn_financas_eventos(corpo){
  feCss();
  var F = FN.evf = FN.evf || { ev: '', per: 'tudo', tipo: 'despesa', pessoa: '' };
  var L = { cat: '', pes: '', q: '', ord: 'valor' };   /* filtros da lista, só neste ecrã */
  var barra = h('div', { class: 'fn-barra', style: 'margin-bottom:14px' });
  corpo.appendChild(barra);
  var zona = h('div');
  corpo.appendChild(zona);
  zona.appendChild(h('p', { class: 'fn-nota' }, 'A ler…'));
  apiGestao('/api/financas/eventos').then(function(r){
    var evs = r.eventos || [];
    var evPor = {}; evs.forEach(function(e){ evPor[e.id] = e; });
    /* ---- filtros ---- */
    var sEv = h('select', { class: 'fn-sel fn-selc' + (F.ev ? ' on' : ''), 'aria-label': 'Evento', style: 'max-width:300px' }, [h('option', { value: '' }, 'Todos os eventos')]
      .concat(evs.map(function(e){ return h('option', { value: e.id }, e.title + ' · ' + fnData(e.day)); })));
    sEv.value = F.ev;
    var anos = evs.map(function(e){ return e.day.slice(0, 4); }).filter(function(a, i, l){ return l.indexOf(a) === i; }).sort().reverse();
    var sPer = h('select', { class: 'fn-sel fn-selc' + (F.per !== 'tudo' ? ' on' : ''), 'aria-label': 'Período' }, [h('option', { value: 'tudo' }, 'Todo o tempo')].concat(anos.map(function(a){ return h('option', { value: a }, 'Eventos de ' + a); })));
    sPer.value = F.per;
    var seg = h('div', { class: 'fn-seg', role: 'group', 'aria-label': 'Despesas ou receitas' }, [['despesa', 'Despesas'], ['receita', 'Receitas'], ['tudo', 'Tudo']].map(function(o){
      return h('button', { type: 'button', class: F.tipo === o[0] ? 'on' : '', onclick: function(){ F.tipo = o[0]; fnRender('financas'); } }, o[1]);
    }));
    var sPes = fnSelPessoas(F.pessoa, 'De quem — todos'); sPes.classList.add('fn-selc'); if (F.pessoa) sPes.classList.add('on');
    [[sEv, 'ev'], [sPer, 'per'], [sPes, 'pessoa']].forEach(function(x){ x[0].addEventListener('change', function(){ F[x[1]] = x[0].value; fnRender('financas'); }); });
    clear(barra);
    [sEv, sPer, seg, sPes].forEach(function(x){ barra.appendChild(x); });
    if (F.ev || F.per !== 'tudo' || F.pessoa || F.tipo !== 'despesa') barra.appendChild(h('button', { type: 'button', class: 'btn small', onclick: function(){ FN.evf = null; fnRender('financas'); } }, 'Limpar'));
    barra.appendChild(h('span', { class: 'fn-esp' }));
    barra.appendChild(h('span', { class: 'fe-ajuda', title: 'Para um evento aparecer aqui: na Agenda, abre o evento, marca «Juntar despesas e receitas nas Finanças» e liga-lhe os movimentos.' }, 'Como junto um evento?'));
    if (!evs.length) { clear(zona); zona.appendChild(fnVazio('Ainda não há eventos com finanças.', 'Abre um evento na Agenda (o casamento, umas férias), marca «Juntar despesas e receitas nas Finanças» e liga-lhe os movimentos.')); return; }
    apiGestao('/api/financas/movimentos?evento=' + (F.ev || 'todos') + '&ambito=tudo&de=2000-01-01&ate=2099-12-31&limite=20000').then(function(d){
      clear(zona);
      /* Os números do resumo contam despesas e receitas; o resto segue o filtro. */
      var base = (d.movimentos || []).filter(function(m){
        var e = evPor[m.event_id]; if (!e) return false;
        if (F.per !== 'tudo' && e.day.slice(0, 4) !== F.per) return false;
        if (m.natureza === 'transferencia' || m.natureza === 'financiamento') return false;
        if (F.pessoa && fnIdsPessoas(m).indexOf(Number(F.pessoa)) < 0) return false;
        return true;
      });
      var ms = base.filter(function(m){ return F.tipo === 'despesa' ? m.valor < 0 : F.tipo === 'receita' ? m.valor > 0 : true; });
      var desp = base.filter(function(m){ return m.valor < 0; }), rec = base.filter(function(m){ return m.valor > 0; });
      var gasto = desp.reduce(function(s, m){ return s - m.valor; }, 0), recebido = rec.reduce(function(s, m){ return s + m.valor; }, 0);
      var maior = desp.slice().sort(function(a, b){ return a.valor - b.valor; })[0];
      var idsEv = base.map(function(m){ return m.event_id; }).filter(function(x, i, l){ return l.indexOf(x) === i; });
      var nEv = idsEv.length, um = F.ev ? evPor[F.ev] : (nEv === 1 ? evPor[idsEv[0]] : null);

      /* ---- o resumo ---- */
      var cob = gasto ? Math.min(100, Math.round(recebido / gasto * 100)) : 0;
      var datas = base.map(function(m){ return m.data; }).sort();
      zona.appendChild(h('div', { class: 'fe-hero' }, [
        h('div', { style: 'min-width:0' }, [
          h('span', { class: 'k' }, um ? 'Evento' : 'Todos os eventos'),
          h('h2', null, um ? um.title : nEv + (nEv === 1 ? ' evento' : ' eventos') + (F.per !== 'tudo' ? ' de ' + F.per : '')),
          h('span', { class: 'sub' }, um ? feQuando(um) : (datas.length ? 'movimentos de ' + fnData(datas[0]) + ' a ' + fnData(datas[datas.length - 1]) : ''))]),
        h('div', { class: 'liq' }, [h('span', { class: 'k' }, 'Custo líquido'), h('b', null, fnEur0(gasto - recebido))]),
        h('div', { class: 'fe-cob' }, [
          h('div', { class: 'trilho', title: 'Parte do gasto coberta pelo que entrou' }, [h('span', { style: 'width:' + cob + '%' })]),
          h('div', { class: 'leg' }, [
            h('span', null, [h('i', { style: 'background:rgba(255,255,255,.3)' }), 'Gasto', h('b', null, fnEur0(gasto))]),
            h('span', null, [h('i', { style: 'background:var(--ambar,#F3C27A)' }), 'Recebido', h('b', null, fnEur0(recebido))]),
            h('span', null, ['Coberto', h('b', null, cob + '%')])])]),
        h('div', { class: 'fe-stats' }, [
          h('div', null, [h('span', null, 'Despesas'), h('b', null, String(desp.length)), h('small', null, desp.length ? 'média ' + fnEur0(gasto / desp.length) : '—')]),
          h('div', null, [h('span', null, 'Entradas'), h('b', null, String(rec.length)), h('small', null, rec.length ? 'média ' + fnEur0(recebido / rec.length) : '—')]),
          h('div', null, [h('span', null, 'Maior despesa'), h('b', null, maior ? fnEur0(-maior.valor) : '—'), h('small', { title: maior ? fnMovNome(maior) : '' }, maior ? fnMovNome(maior) : '')]),
          h('div', null, [h('span', null, 'Por categorizar'), h('b', null, String(base.filter(function(m){ return !m.categoria_id; }).length)), h('small', null, 'movimentos sem categoria')])])]));

      /* ---- vários eventos: um cartão por evento ---- */
      if (!F.ev && nEv > 1) {
        zona.appendChild(h('div', { class: 'fe-evs' }, idsEv.map(function(id){
          var e = evPor[id], mm = base.filter(function(m){ return m.event_id === id; });
          var g = mm.reduce(function(s, m){ return s + (m.valor < 0 ? -m.valor : 0); }, 0), rc = mm.reduce(function(s, m){ return s + (m.valor > 0 ? m.valor : 0); }, 0);
          return h('button', { type: 'button', class: 'fe-ev', onclick: function(){ F.ev = String(id); fnRender('financas'); } }, [
            h('b', { title: e.title }, e.title), h('small', null, fnData(e.day) + ' · ' + mm.length + ' movimentos'),
            h('span', { class: 'v' }, fnEur0(g - rc)),
            h('div', { class: 'bar', title: 'Coberto ' + (g ? Math.round(rc / g * 100) : 0) + '%' }, [h('span', { style: 'background:var(--ambar,#F3C27A);width:' + (g ? Math.min(100, rc / g * 100) : 0) + '%' })]),
            h('small', null, 'gasto ' + fnEur0(g) + ' · recebido ' + fnEur0(rc))]);
        })));
      }
      if (!ms.length) { zona.appendChild(fnVazio('Nada com estes filtros.', null)); return; }

      var val = function(m){ return F.tipo === 'receita' ? m.valor : -m.valor; };
      var tot = ms.reduce(function(s, m){ return s + val(m); }, 0);
      var soma = function(lista, chave){ var o = {}; lista.forEach(function(m){ var k = chave(m); if (k == null) return; (o[k] = o[k] || [0, 0]); o[k][0] += val(m); o[k][1]++; }); return Object.keys(o).map(function(k){ return [k, o[k][0], o[k][1]]; }).sort(function(a, b){ return b[1] - a[1]; }); };
      var grade = h('div', { class: 'fe-grid' });
      zona.appendChild(grade);
      var listaCard = h('div');   /* a lista desenha-se no fim e redesenha-se sozinha */

      /* ---- em quê ---- */
      var porCat = soma(ms, function(m){ return m.categoria_id ? String(m.categoria_id) : '0'; });
      var MAXC = 7, corCat = {}; porCat.forEach(function(x, i){ corCat[x[0]] = x[0] === '0' ? 'var(--faint)' : i < MAXC ? FE_CORES[i] : '#B8BFCC'; });
      var positivos = porCat.filter(function(x){ return x[1] > 0; }), totPos = positivos.reduce(function(s, x){ return s + x[1]; }, 0) || 1;
      var catLista = h('div');
      var desenhaCats = function(){
        clear(catLista);
        var mostra = L.todasCat || porCat.length <= MAXC + 1 ? porCat : porCat.slice(0, MAXC).concat(porCat.filter(function(x, i){ return i >= MAXC && x[0] === L.cat; }));
        mostra.forEach(function(x){
          var c = x[0] !== '0' ? fnCat(Number(x[0])) : null;
          catLista.appendChild(h('div', { class: 'fe-cat' + (L.cat === x[0] ? ' on' : ''), title: 'Ver só estes movimentos', onclick: function(){ L.cat = L.cat === x[0] ? '' : x[0]; desenhaCats(); desenhaLista(); } }, [
            h('i', { style: 'background:' + corCat[x[0]] }),
            h('span', { class: 'n' }, [h('b', null, c ? c.nome : 'Sem categoria'), h('small', null, c ? c.grupo : 'por categorizar')]),
            h('span', { class: 'v' }, [fnEur0(x[1]), h('small', null, (tot ? Math.round(x[1] / tot * 100) : 0) + '% · ' + x[2] + 'x')])]));
        });
        if (porCat.length > MAXC + 1) {
          var resto = porCat.slice(MAXC).reduce(function(s2, x){ return s2 + x[1]; }, 0);
          catLista.appendChild(h('button', { type: 'button', class: 'fe-mais', onclick: function(){ L.todasCat = !L.todasCat; desenhaCats(); } },
            L.todasCat ? 'Mostrar só as principais' : 'Ver as outras ' + (porCat.length - MAXC) + ' categorias · ' + fnEur0(resto)));
        }
      };
      desenhaCats();
      grade.appendChild(fnCard('Em quê', porCat.length + (porCat.length === 1 ? ' categoria' : ' categorias'), [h('div', { class: 'fe-donut' }, [
        feDonut((function(){
          var f = [], outras = 0;
          positivos.forEach(function(x){ if (porCat.indexOf(x) >= MAXC && x[0] !== '0') { outras += x[1]; return; } var c = x[0] !== '0' ? fnCat(Number(x[0])) : null; f.push([x[1], corCat[x[0]], (c ? c.nome : 'Sem categoria') + ' · ' + fnEur0(x[1])]); });
          if (outras > 0) f.push([outras, '#B8BFCC', 'Outras · ' + fnEur0(outras)]);
          return f;
        })(), totPos),
        catLista])]));

      /* ---- quando ---- */
      var dias = ms.map(function(m){ return m.data; }).sort(), span = dias.length ? (new Date(dias[dias.length - 1]) - new Date(dias[0])) / 864e5 : 0;
      var porDia = span <= 45, variosAnos = dias.length && dias[0].slice(0, 4) !== dias[dias.length - 1].slice(0, 4);
      var mesEv = um ? (porDia ? um.day : um.day.slice(0, 7)) : null;
      var tempo = soma(ms, function(m){ return porDia ? m.data : m.data.slice(0, 7); }).sort(function(a, b){ return a[0] < b[0] ? -1 : 1; })
        .map(function(x){ return { v: x[1], n: x[2] + (x[2] === 1 ? ' movimento' : ' movimentos'), marca: x[0] === mesEv,
          rot: porDia ? fnData(x[0]) : fnMesCurto(x[0]) + (variosAnos ? ' ' + x[0].slice(2, 4) : '') }; });
      grade.appendChild(fnCard('Quando', porDia ? 'por dia' : 'por mês', [feColunas(tempo, mesEv ? (porDia ? 'o dia do evento' : 'o mês do evento') : null)]));

      /* ---- de quem ---- */
      var pesPorNome = {}; fnPessoas().forEach(function(p){ pesPorNome[p.name] = p; });
      var porPes = soma(ms, function(m){ return m.pessoas_nomes && m.pessoas_nomes.length ? m.pessoas_nomes.join(', ') : 'Sem pessoa'; });
      var mxPes = Math.max.apply(null, porPes.map(function(x){ return Math.abs(x[1]); }).concat([1]));
      var pesLista = h('div');
      var desenhaPes = function(){
        clear(pesLista);
        porPes.forEach(function(x){
          var nomes = x[0] === 'Sem pessoa' ? [] : x[0].split(', ');
          pesLista.appendChild(h('div', { class: 'fe-pes' + (L.pes === x[0] ? ' on' : ''), title: 'Ver só estes movimentos', onclick: function(){ L.pes = L.pes === x[0] ? '' : x[0]; desenhaPes(); desenhaLista(); } }, [
            h('span', { class: 'fe-caras' }, nomes.length ? nomes.map(function(n){ return feCara(pesPorNome[n], n); }) : [feCara(null)]),
            h('span', { class: 'n' }, [h('b', null, x[0] === 'Sem pessoa' ? 'Sem pessoa atribuída' : x[0]),
              h('div', { class: 'bar' }, [h('span', { style: 'width:' + Math.max(2, Math.abs(x[1]) / mxPes * 100) + '%;background:' + (x[0] === 'Sem pessoa' ? 'var(--faint)' : 'var(--navy,#14213D)') })])]),
            h('span', { class: 'v' }, [fnEur0(x[1]), h('small', null, x[2] + 'x')])]));
        });
      };
      desenhaPes();
      grade.appendChild(fnCard('De quem', porPes.length + (porPes.length === 1 ? ' grupo' : ' grupos'), [pesLista]));

      /* ---- as maiores ---- */
      var top = ms.slice().sort(function(a, b){ return Math.abs(b.valor) - Math.abs(a.valor); }).slice(0, 6);
      grade.appendChild(fnCard(F.tipo === 'receita' ? 'Maiores entradas' : 'Maiores despesas', 'top ' + top.length, top.map(function(m, i){
        var c = m.categoria_id ? fnCat(m.categoria_id) : null, e = evPor[m.event_id];
        return h('div', { class: 'fe-top', onclick: function(){ fnMovJanela(m); } }, [
          h('span', { class: 'r' }, String(i + 1)),
          h('span', { class: 'n' }, [h('b', { title: fnMovNome(m) }, fnMovNome(m)), h('small', null, fnData(m.data) + ' · ' + (c ? c.nome : 'sem categoria') + (!um && e ? ' · ' + e.title : ''))]),
          h('span', { class: 'v ' + (m.valor > 0 ? 'fn-good' : '') }, fnEur0(Math.abs(m.valor)))]);
      })));

      /* ---- a lista ---- */
      zona.appendChild(listaCard);
      var q = h('input', { class: 'fn-in', type: 'search', placeholder: 'Procurar…', 'aria-label': 'Procurar nos movimentos' });
      q.addEventListener('input', function(){ L.q = q.value; desenhaLista(true); });
      var ordSeg = h('div', { class: 'fn-seg', role: 'group', 'aria-label': 'Ordenar' });
      var desenhaOrd = function(){ clear(ordSeg); [['valor', 'Maior valor'], ['data', 'Data']].forEach(function(o){ ordSeg.appendChild(h('button', { type: 'button', class: L.ord === o[0] ? 'on' : '', onclick: function(){ L.ord = o[0]; desenhaOrd(); desenhaLista(true); } }, o[1])); }); };
      desenhaOrd();
      var chips = h('span', { class: 'fe-lista-topo' });
      var tb = h('tbody'), conta = h('span', { class: 'mono' });
      var desenhaLista = function(soLinhas){
        clear(chips);
        if (L.cat !== '') { var c = L.cat !== '0' ? fnCat(Number(L.cat)) : null; chips.appendChild(h('span', { class: 'fn-pill tr', style: 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px' }, [c ? c.nome : 'Sem categoria', h('button', { type: 'button', class: 'btn small', style: 'padding:0 6px;min-height:0', 'aria-label': 'Tirar o filtro da categoria', onclick: function(){ L.cat = ''; desenhaCats(); desenhaLista(); } }, '×')])); }
        if (L.pes) chips.appendChild(h('span', { class: 'fn-pill tr', style: 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px' }, [L.pes, h('button', { type: 'button', class: 'btn small', style: 'padding:0 6px;min-height:0', 'aria-label': 'Tirar o filtro da pessoa', onclick: function(){ L.pes = ''; desenhaPes(); desenhaLista(); } }, '×')]));
        var t = (L.q || '').trim().toLowerCase();
        var ls = ms.filter(function(m){
          if (L.cat !== '' && String(m.categoria_id || '0') !== L.cat) return false;
          if (L.pes) { var k = m.pessoas_nomes && m.pessoas_nomes.length ? m.pessoas_nomes.join(', ') : 'Sem pessoa'; if (k !== L.pes) return false; }
          if (t && (fnMovNome(m) + ' ' + (m.descricao || '') + ' ' + (m.categoria_id ? fnCatNome(m.categoria_id) : '')).toLowerCase().indexOf(t) < 0) return false;
          return true;
        }).sort(L.ord === 'data' ? function(a, b){ return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; } : function(a, b){ return Math.abs(b.valor) - Math.abs(a.valor); });
        var s = ls.reduce(function(x, m){ return x + m.valor; }, 0);
        conta.textContent = ls.length + (ls.length === 1 ? ' movimento' : ' movimentos') + ' · ' + fnEur(s);
        clear(tb);
        if (!ls.length) tb.appendChild(h('tr', null, [h('td', { colspan: '5', class: 'fn-muted', style: 'text-align:center;padding:18px' }, 'Nada com estes filtros.')]));
        ls.forEach(function(m){
          var e = evPor[m.event_id], c = m.categoria_id ? fnCat(m.categoria_id) : null;
          tb.appendChild(h('tr', { class: 'clic', onclick: function(){ fnMovJanela(m); } }, [
            h('td', { class: 'fn-n', style: 'white-space:nowrap;font-size:.75rem' }, fnData(m.data)),
            h('td', null, [h('span', { class: 'd' }, fnMovNome(m)), um ? null : h('small', { class: 'fn-muted', style: 'display:block' }, e ? e.title : '')]),
            h('td', null, c ? h('span', { style: 'display:inline-flex;align-items:center;gap:7px' }, [h('i', { style: 'width:8px;height:8px;border-radius:2px;flex:none;background:' + (corCat[String(m.categoria_id)] || 'var(--faint)') }), c.nome]) : h('span', { class: 'fn-pill warn' }, 'por categorizar')),
            h('td', null, (m.pessoas_nomes && m.pessoas_nomes.length) ? h('span', { class: 'fe-caras' }, m.pessoas_nomes.map(function(n){ return feCara(pesPorNome[n], n); })) : h('span', { class: 'fn-muted', style: 'font-size:.75rem' }, '—')),
            h('td', { class: 'r fn-n ' + (m.valor < 0 ? '' : 'fn-good') }, fnEur(m.valor))]));
        });
      };
      clear(listaCard);
      listaCard.appendChild(fnCard('Movimentos', conta, [
        h('div', { class: 'fe-lista-topo', style: 'margin-bottom:10px' }, [q, ordSeg, chips]),
        h('div', { class: 'fn-scroll fe-tabw' }, [h('table', { class: 'fn-tab', style: 'min-width:640px' }, [
          h('thead', null, [h('tr', null, [h('th', null, 'Data'), h('th', null, 'Descrição'), h('th', null, 'Categoria'), h('th', null, 'De quem'), h('th', { class: 'r' }, 'Valor')])]), tb])])]));
      desenhaLista();
    }, function(e){ clear(zona); zona.appendChild(fnVazio('Não foi possível ler.', e.message)); });
  }, function(e){ clear(zona); zona.appendChild(fnVazio('Não foi possível ler.', e.message)); });
}
