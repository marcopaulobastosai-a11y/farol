'use strict';
/* Farol — Finanças e Património (3 out 2026).
 *
 * Os ecrãs das áreas Finanças e Património ganham separadores. As tarefas e
 * os papéis da área continuam lá, no último separador («Tarefas & papéis»):
 * o area-tarefas.js desenha-os como sempre, e aqui só se esconde a caixa dele
 * quando se está noutro separador.
 *
 *   Finanças:   Resumo · Movimentos · Orçamentos · Análise · Contas partilhadas · Pessoas
 *               · Categorias & IA · Tarefas & papéis
 *   Património: Visão geral · Contas · Bens & dívidas · Tarefas & papéis
 *
 * Os dados vêm de /api/financas/*. Nada aqui inventa um número: um ecrã sem
 * contas diz que não há contas e mostra como começar.
 */

var FN = {
  montado: false, tentativas: 0,
  aba: { financas: 'resumo', patrimonio: 'visao' },
  mes: null, ambito: 'tudo', area: '', empresas: false,
  base: null, cache: {},
  mov: { estado: '', sinal: '', conta: '', categoria: '', periodo: 'mes', de: '', ate: '', q: '', so: '', cc: '', sel: {}, aberto: null },
  orcVista: 'mes', catNatureza: 'despesa', ccAberta: null
};
(function(){
  var d = new Date();
  FN.mes = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  try {
    var g = JSON.parse(localStorage.getItem('fnEstado') || 'null');
    if (g){
      if (g.aba) FN.aba = Object.assign(FN.aba, g.aba);
      if (g.ambito) FN.ambito = g.ambito;
      if (g.meninas) FN.meninas = g.meninas;
    }
  } catch (e) {}
})();
function fnGuardar(){ try { localStorage.setItem('fnEstado', JSON.stringify({ aba: FN.aba, ambito: FN.ambito, meninas: FN.meninas || 'incluir' })); } catch (e) {} }

var FN_ABAS = {
  financas: [['resumo','Resumo'],['movimentos','Movimentos'],['iban','Contas bancárias'],['orcamentos','Orçamentos'],['analise','Análise'],['eventos','Eventos'],['relatorios','Relatórios'],['partilhadas','Contas partilhadas'],['categorias','Categorias & IA']],
  patrimonio: [['visao','Visão geral'],['contas','Contas'],['bens','Bens & dívidas'],['area','Tarefas & papéis']]
};
/* Páginas sem separador próprio: abrem-se por um botão e o separador que
   fica aceso é o da página de onde vêm. «Tarefas & papéis» das Finanças
   saiu (vai-se às Tarefas pelo menu). */
var FN_ABA_PAI = { financas: { bancos: 'iban', pessoas: 'partilhadas', cc: 'partilhadas' } };
function fnAbaValida(v, aba){
  if ((FN_ABAS[v] || []).some(function(a){ return a[0] === aba; })) return aba;
  if (FN_ABA_PAI[v] && FN_ABA_PAI[v][aba]) return aba;
  return FN_ABAS[v][0][0];
}
/* O botão «‹ Voltar» das páginas sem separador. */
function fnVoltarA(aba, rotulo){
  return fnBtn('‹ ' + rotulo, function(){ FN.aba.financas = aba; fnGuardar(); fnRender('financas'); }, 'small');
}

/* Finanças › Bancos: a página das ligações aos bancos (Open Banking e
   Trading 212) dentro do Farol, num iframe que cresce com o conteúdo. */
window.fn_financas_bancos = function(corpo){
  corpo.appendChild(h('div', { class: 'fn-barra' }, [fnVoltarA('iban', 'Contas bancárias'), h('span', { class: 'fn-muted', style: 'font-size:.8125rem' }, 'Ligações aos bancos (Open Banking) e à Trading 212')]));
  var f = h('iframe', { src: '/banco.html?embed=1', title: 'Ligações aos bancos', style: 'width:100%;border:0;min-height:600px;display:block;background:transparent' });
  corpo.appendChild(f);
};
window.addEventListener('message', function(ev){
  if (ev.origin !== location.origin || !ev.data || !ev.data.farolBanco) return;
  Array.prototype.forEach.call(document.querySelectorAll('iframe[src^="/banco.html"]'), function(f){
    if (f.contentWindow === ev.source) f.style.height = Math.max(600, Number(ev.data.altura) || 0) + 'px';
  });
});

var FN_CSS =
  ':root{--fn-in:var(--accent);--fn-out:#C46A1F;--fn-c3:#3E6FB0;--fn-c4:#8C7BC4;--fn-c5:#93A3A4;--fn-tr:#6A5BA8}' +
  '@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--fn-out:#E39A55;--fn-c3:#79A3DE;--fn-c4:#B4A6E8;--fn-c5:#6E8382;--fn-tr:#A99BE0}}' +
  ':root[data-theme="dark"]{--fn-out:#E39A55;--fn-c3:#79A3DE;--fn-c4:#B4A6E8;--fn-c5:#6E8382;--fn-tr:#A99BE0}' +
  '.view.fn-on > .ae{display:none}' +
  '.view:not(.fn-on) > .fn-corpo{display:none}' +
  '.fn-abas{display:flex;gap:2px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin-bottom:14px}' +
  '.fn-abas button{padding:9px 13px;color:var(--muted);border-bottom:2px solid transparent;margin-bottom:-1px;font-weight:500;font-size:.875rem}' +
  '.fn-abas button.on{color:var(--accent-ink);border-color:var(--accent)}' +
  '.fn-corpo{display:flex;flex-direction:column;gap:14px}' +
  '.fn-barra{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
  '.fn-barra .fn-esp{flex:1}' +
  '.fn-seg{display:inline-flex;flex-wrap:wrap;border:1px solid var(--line);border-radius:999px;padding:3px;background:var(--surface-2)}' +
  '.fn-seg button{padding:5px 12px;border-radius:999px;font-size:.8125rem;color:var(--ink-2)}' +
  '.fn-seg button.on{background:var(--surface);color:var(--accent-ink);font-weight:600;box-shadow:var(--shadow)}' +
  '.fn-sel{border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font:inherit;font-size:.8125rem;padding:6px 10px;min-height:34px}' +
  '.fn-in{border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font:inherit;font-size:.875rem;padding:7px 10px;min-height:36px;width:100%;box-sizing:border-box}' +
  '.fn-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}' +
  '.fn-kpi{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px;display:flex;flex-direction:column;gap:3px;text-align:left;min-width:0}' +
  'button.fn-kpi{cursor:pointer;border-color:var(--accent)}' +
  '.fn-kpi .v{font-family:var(--mono);font-size:1.35rem;font-weight:500;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.fn-kpi .s{font-size:.75rem;color:var(--muted)}' +
  '.fn-linha{display:flex;gap:14px;flex-wrap:wrap;align-items:stretch}' +
  '.fn-linha > .card{flex:1 1 340px;min-width:0;margin:0}' +
  '.fn-linha > .card.largo{flex:999 1 560px}' +
  '.fn-good{color:var(--good)}.fn-bad{color:var(--bad)}.fn-warn{color:var(--warn)}.fn-muted{color:var(--muted)}' +
  '.fn-n{font-family:var(--mono);font-variant-numeric:tabular-nums;white-space:nowrap}' +
  '.fn-lista{display:flex;flex-direction:column}' +
  '.fn-li{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line-soft);min-width:0}' +
  '.fn-li:first-child{border-top:0}' +
  '.fn-li .g{flex:1;min-width:0}' +
  '.fn-li .g small{display:block;color:var(--muted);font-size:.75rem}' +
  '.fn-bar{height:8px;background:var(--line-soft);border-radius:4px;overflow:hidden;flex:1;min-width:60px}' +
  '.fn-bar i{display:block;height:100%;background:var(--accent);border-radius:4px}' +
  '.fn-bar i.over{background:var(--bad)}.fn-bar i.near{background:var(--warn)}.fn-bar i.tr{background:var(--fn-tr)}' +
  '.fn-pill{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 9px;font-size:.75rem;font-weight:500;background:var(--line-soft);color:var(--ink-2);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}' +
  '.fn-pill.ai{background:var(--accent-soft);color:var(--accent-ink);border:1px dashed var(--accent)}' +
  '.fn-pill.good{background:var(--good-soft);color:var(--good)}.fn-pill.warn{background:var(--warn-soft);color:var(--warn)}.fn-pill.bad{background:var(--bad-soft);color:var(--bad)}' +
  '.fn-pill.tr{background:color-mix(in srgb, var(--fn-tr) 16%, transparent);color:var(--fn-tr)}' +
  'button.fn-pill{cursor:pointer}' +
  '.fn-tab{width:100%;border-collapse:collapse;font-size:.8125rem}' +
  '.fn-tab th{text-align:left;font-family:var(--mono);font-size:.625rem;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:500;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}' +
  '.fn-tab td{padding:8px;border-bottom:1px solid var(--line-soft);vertical-align:middle}' +
  '.fn-tab td.r,.fn-tab th.r{text-align:right}' +
  '.fn-tab td.r{font-family:var(--mono);font-variant-numeric:tabular-nums;white-space:nowrap}' +
  '.fn-tab tr.grp td{background:var(--surface-2);font-weight:600}' +
  '.fn-tab tr.clic{cursor:pointer}.fn-tab tr.clic:hover td{background:var(--surface-2)}' +
  /* Uma pastilha em que se pode carregar tem de parecer que se pode. */
  '.fn-pill.clic{cursor:pointer;border:0;font:inherit}.fn-pill.clic:hover{filter:brightness(.94);text-decoration:underline}' +
  '.fn-tab tr.on td{background:var(--accent-soft)}' +
  '.fn-tab .d{font-weight:500;display:block;max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.fn-tab small{color:var(--muted);font-size:.6875rem}' +
  '.fn-scroll{overflow-x:auto}' +
  /* Congelar paineis: o quadro rola por dentro e a linha dos titulos fica. */
  '.fn-congela{overflow:auto;overscroll-behavior:contain}' +
  '.fn-congela thead th{position:sticky;top:0;z-index:3;background:var(--surface);box-shadow:inset 0 -1px 0 var(--line)}' +
  /* Em ecras baixos a pagina ainda rola um pouco: os separadores e os
     filtros ficam presos por cima, para nunca saírem da vista. */
  '.fn-presas .fn-abas{position:sticky;top:var(--fn-abas-topo,0px);z-index:5;background:var(--ground)}' +
  '.fn-presa{position:sticky;top:var(--fn-presa-topo,0px);z-index:4;background:var(--ground);padding:2px 0 8px}' +
  /* As duas linhas precisam de ar entre si para se lerem como duas. */
  '.fn-presa > .fn-barra + .fn-barra{margin-top:10px}' +
  '.fn-banner{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1px solid var(--accent);background:var(--accent-soft);border-radius:var(--radius);padding:10px 14px;margin-bottom:10px}' +
  '.fn-banner .g{flex:1;min-width:220px}' +
  '.fn-presa .fn-barra{gap:6px}' +
  'td.fn-area-clic{cursor:pointer}td.fn-area-clic:hover{background:var(--surface-2);text-decoration:underline dotted}' +
  '.fn-catgrp{padding-top:14px;border-top:1px solid var(--line)}' +
  '.fn-catgrp small{display:block;font-weight:400}' +
  '.fn-ord button{all:unset;cursor:pointer;white-space:nowrap}' +
  '.fn-ord button:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:3px}' +
  '.fn-ord .fn-ordseta{opacity:.35}' +
  '.fn-ord.on,.fn-ord.on .fn-ordseta{color:var(--ink);opacity:1}' +
  '.fn-orc-apagar{color:var(--mut,#888);min-width:30px}' +
  '.fn-orc-apagar:hover{color:var(--fn-out,#c0392b)}' +
  '.fn-orc-apagar.armado{background:var(--fn-out,#c0392b);border-color:var(--fn-out,#c0392b);color:#fff}' +
  '.fn-faixa{display:flex;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid var(--line);border-left:3px solid var(--fn-out);background:var(--surface);border-radius:var(--radius);padding:7px 12px;margin:0 0 12px;font-size:.875rem}' +
  '.fn-faixa .g{flex:1;min-width:220px}' +
  '.fn-presa > .fn-barra + .fn-barra{margin-top:6px}' +
  '.fn-selc{width:auto;max-width:160px;text-overflow:ellipsis}' +
  '.fn-selc.on,.fn-presa .fn-contas-btn.on{border-color:var(--accent);background:var(--accent-soft)}' +
  '.fn-sugbtn{border-color:var(--accent);background:var(--accent-soft);display:inline-flex;align-items:center;gap:4px}' +
  '.fn-sugbtn .fn-sugn{background:var(--accent);color:var(--surface,#fff);border-radius:999px;padding:0 7px;font-size:.75rem;font-weight:600;line-height:1.5}' +
  '.fn-suglista{max-height:58vh;overflow:auto}' +
  '.fn-sugdq .fn-dq{white-space:nowrap;max-width:150px;overflow:hidden;text-overflow:ellipsis}' +
  '.fn-sugdq .fn-dq.vazio{opacity:.75}' +
  '.fn-sugli{display:flex;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid var(--line)}' +
  '.fn-sugli > input{flex:none}' +
  '.fn-mod.fn-sugmod,.fn-mod.largo.fn-sugmod{width:min(1120px,96vw);max-width:96vw}' +
  '.fn-sugdir{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;justify-content:flex-end;flex:none}' +
  '.fn-sugli > div:nth-child(2){min-width:200px}' +
  '@media (max-width:900px){.fn-sugli{flex-wrap:wrap}.fn-sugdir{flex-wrap:wrap;max-width:100%;justify-content:flex-start;padding-left:24px}}' +
  '.fn-vazio{padding:28px 18px;text-align:center;color:var(--muted);display:flex;flex-direction:column;gap:10px;align-items:center}' +
  '.fn-vazio b{color:var(--ink);font-size:1rem}' +
  '.fn-graf{width:100%;display:block}' +
  '.fn-graf text{font-family:var(--mono);font-size:10px;fill:var(--muted)}' +
  '.fn-leg{display:flex;gap:14px;flex-wrap:wrap;font-size:.75rem;color:var(--ink-2)}' +
  '.fn-leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}' +
  '.fn-painel{flex:1 1 330px;min-width:0;display:flex;flex-direction:column;gap:10px;position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto}' +
  '.fn-caixa{border:1px solid var(--line);border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}' +
  '.fn-caixa.melhor{border-color:var(--accent);background:var(--accent-soft)}' +
  '.fn-campos{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}' +
  '.fn-campo{display:flex;flex-direction:column;gap:4px;min-width:0}' +
  '.fn-campo > span{font-family:var(--mono);font-size:.625rem;letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}' +
  '.fn-check{display:flex;gap:8px;align-items:center;font-size:.8125rem}' +
  '.fn-check input{width:16px;height:16px;accent-color:var(--accent)}' +
  '.fn-big{font-family:var(--mono);font-size:2.2rem;font-weight:500;letter-spacing:-.03em;line-height:1.1}' +
  '.fn-comp{display:flex;height:14px;border-radius:6px;overflow:hidden;background:var(--line-soft)}' +
  '.fn-comp i{display:block;height:100%}' +
  '.fn-ov{position:fixed;inset:0;background:rgba(10,20,22,.45);display:flex;align-items:flex-start;justify-content:center;z-index:200;padding:6vh 16px;overflow:auto}' +
  '.fn-mod{background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow);width:min(640px,100%);padding:18px 20px;display:flex;flex-direction:column;gap:14px}' +
  '.fn-mod h3{font-size:1.15rem}' +
  '.fn-mod .acoes{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}' +
  '.fn-acoes{display:flex;gap:6px;flex-wrap:wrap;align-items:center}' +
  '.fn-acoes .btn.small,.fn-li .btn.small,.fn-tab .btn.small,.fn-caixa .btn.small,.fn-banner .btn.small{margin-left:0}' +
  /* Um botao apagado tem de se ver apagado: sem isto parecia clicavel e
     nao fazia nada. */
  '.fn-acoes .btn:disabled,.fn-caixa .btn:disabled{opacity:.45;cursor:not-allowed}' +
  '.fn-nota{font-size:.75rem;color:var(--muted);margin:0}' +
  '.fn-spark{display:block}' +
  '.fn-aler{opacity:.55;transition:opacity .15s;pointer-events:none}' +
  '.fn-mod.largo{width:min(780px,100%)}.fn-movdet{display:flex;flex-direction:column;gap:10px}' +
  /* O detalhe de um item abre numa folha a direita, como o das tarefas. */
  '.fn-ov.folha{padding:0;justify-content:flex-end;align-items:stretch;overflow:hidden;background:rgba(15,23,32,.28)}' +
  '.fn-ov.folha .fn-mod{width:min(27rem,100vw);height:100%;max-height:100dvh;border-radius:0;border:0;border-left:1px solid var(--line);' +
  'box-shadow:-20px 0 60px -30px rgba(0,0,0,.45);overflow:auto;gap:12px;padding:14px 18px 0;animation:fnFolha .18s ease}' +
  '.fn-ov.folha .fn-mod.largo{width:min(36rem,100vw)}' +
  /* A folha do lote fica aberta enquanto se vao escolhendo mais linhas: sem
     fundo escuro e sem apanhar cliques, para a lista continuar a mexer. */
  '.fn-ov.folha.lado{background:none;pointer-events:none}' +
  '.fn-ov.folha.lado .fn-mod{pointer-events:auto;box-shadow:-20px 0 60px -30px rgba(0,0,0,.45)}' +
  '.fn-ov.folha .fn-mod > .acoes{position:sticky;bottom:0;margin-top:auto;background:var(--surface);border-top:1px solid var(--line);padding:10px 0 12px}' +
  '.fn-folha-top{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}' +
  '.fn-folha-top h3{margin:0;font-size:1.1rem}.fn-folha-top .btn{flex:0 0 auto}' +
  '@keyframes fnFolha{from{transform:translateX(16px);opacity:.4}to{transform:none;opacity:1}}' +
  '@media (max-width:620px){.fn-ov.folha .fn-mod .fn-campos{grid-template-columns:1fr}}' +
  /* As perguntas do movimento: escondidas ate a resposta ser sim. */
  '.fn-perg{border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}' +
  '.fn-perg.sim{border-color:color-mix(in srgb,var(--accent) 45%,var(--line))}' +
  '.fn-perg-l{display:flex;gap:10px;align-items:center;justify-content:space-between}' +
  '.fn-perg-l .g{display:flex;flex-direction:column;min-width:0;gap:2px}.fn-perg-l b{font-weight:500;font-size:.9rem}' +
  '.fn-sn-g{display:inline-flex;border:1px solid var(--line);border-radius:999px;overflow:hidden;flex:0 0 auto}' +
  '.fn-sn{border:0;background:none;padding:4px 12px;font:inherit;font-size:.8125rem;color:var(--muted);cursor:pointer}' +
  '.fn-sn.on{background:var(--accent-soft);color:var(--accent-ink);font-weight:500}' +
  '.fn-perg-d:empty,.fn-perg-c:empty{display:none!important}.fn-perg-c{display:flex;flex-direction:column;gap:8px}' +
  '.fn-movtab{table-layout:fixed;min-width:920px}.fn-movtab td{overflow:hidden}.fn-movtab .d{max-width:100%}' +
  '.fn-movtab .d2{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  /* A descricao do extrato por baixo do nome dado: mais pequena e em italico,
     para se ver que e a do banco e nao a que se escreveu. */
  '.fn-orig{display:block;font-style:italic;color:var(--faint);font-size:.6875rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  /* De onde e o movimento: tem coluna propria no quadro. */
  '.fn-movtab .fn-ent{font-size:.75rem;color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block}' +
  '.fn-datas{display:inline-flex;align-items:center;gap:6px;font-size:.8125rem}' +
  '.fn-datas input{min-width:9.5rem}' +
  '.fn-movtab td.r{font-size:.875rem;font-weight:500}.fn-movtab .fn-area{font-size:.75rem;white-space:nowrap;text-overflow:ellipsis}' +
  '.fn-movtab .fn-pill{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-block;vertical-align:middle}' +
  '.fn-dq{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:2px 6px 2px 2px;border-radius:999px;border:1px solid transparent;background:none;font:inherit;font-size:.8125rem;color:var(--ink);cursor:pointer;white-space:nowrap;overflow:hidden}' +
  '.fn-dq span:last-child{overflow:hidden;text-overflow:ellipsis}.fn-dq .ib-av{width:22px;height:22px;font-size:.625rem;flex:none}' +
  '.fn-dq:hover{border-color:var(--line);background:var(--ground)}.fn-dq.vazio{color:var(--muted);font-size:.75rem;padding:2px 8px;opacity:.55}' +
  'tr:hover .fn-dq.vazio{opacity:1}' +
  /* Escolhidos para mexer em lote: verde claro, so para se ver o conjunto. */
  '.fn-movtab tr.fn-sel td{background:color-mix(in srgb, var(--accent) 10%, transparent)}' +
  /* Acabados de mudar: verde mais forte e o nome a negrito - o resto da linha
     fica como estava, para a marca cair no nome e nao na linha inteira. */
  '.fn-movtab tr.fn-tocada td{background:color-mix(in srgb, var(--accent) 22%, transparent)}' +
  '.fn-movtab tr.fn-tocada .d{font-weight:700}' +
  '.fn-movtab tr.fn-tocada td:first-child{box-shadow:inset 3px 0 0 var(--accent)}' +
  '.fn-movtab tr.fn-tocada{animation:fnPisca 1.4s ease-out 1}' +
  '@keyframes fnPisca{0%{background:color-mix(in srgb, var(--accent) 38%, transparent)}100%{background:transparent}}' +
  '.fn-movtab td.fn-saldo{font-size:.8125rem;color:var(--ink-2);font-variant-numeric:tabular-nums}.fn-movtab td.fn-saldo.calc{color:var(--muted)}' +
  '.fn-movtab .fn-area.da-conta{color:var(--muted);font-style:italic}' +
  '.fn-dq-avs{display:inline-flex}.fn-dq-avs .ib-av + .ib-av{margin-left:-7px;box-shadow:0 0 0 2px var(--surface)}' +
  '.fn-opcoes{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}' +
  '.fn-opcao{display:flex;flex-direction:column;gap:3px;text-align:left;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);font:inherit;cursor:pointer}' +
  '.fn-opcao b{font-weight:600;font-size:.875rem;color:var(--ink)}.fn-opcao small{color:var(--muted);font-size:.75rem;line-height:1.35}' +
  '.fn-opcao:hover{border-color:var(--accent)}.fn-opcao.pri{border-color:var(--accent);background:var(--accent-soft)}' +
  '@media (max-width:720px){.fn-big{font-size:1.7rem}.fn-tab .d{max-width:200px}.fn-movtab .d{max-width:100%}}';

/* ---------------- utilitários ---------------- */
function fnEur(v, sinal){
  if (v == null || !isFinite(v)) return '—';
  var s = Math.abs(Number(v)).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  if (Number(v) < 0) return '−' + s;
  return (sinal && Number(v) > 0 ? '+' : '') + s;
}
function fnEur0(v){
  if (v == null || !isFinite(v)) return '—';
  var s = Math.round(Math.abs(v)).toLocaleString('pt-PT') + ' €';
  return Number(v) < 0 ? '−' + s : s;
}
function fnPct(v){ return v == null ? '—' : String(v).replace('.', ',') + '%'; }
var FN_MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
var FN_MESES_L = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
function fnMesCurto(ym){ return FN_MESES[Number(ym.slice(5, 7)) - 1]; }
function fnMesLongo(ym){ var n = FN_MESES_L[Number(ym.slice(5, 7)) - 1]; return n.charAt(0).toUpperCase() + n.slice(1) + ' ' + ym.slice(0, 4); }
function fnSomaMes(ym, n){ var a = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n; var d = new Date(a, m, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function fnFimMes(ym){ var d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0); return ym + '-' + String(d.getDate()).padStart(2, '0'); }
function fnHoje(){ var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function fnData(iso){ if (!iso) return '—'; return Number(iso.slice(8, 10)) + ' ' + FN_MESES[Number(iso.slice(5, 7)) - 1] + (iso.slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + iso.slice(2, 4) : ''); }
function fnVar(atual, media){
  if (media == null || !media) return null;
  return Math.round((atual / media - 1) * 1000) / 10;
}

/* h('div', {class:'x', onclick: f}, [filhos]) */
function h(tag, at, filhos){
  var n = document.createElement(tag);
  if (at) Object.keys(at).forEach(function(k){
    var v = at[k];
    if (v == null || v === false) return;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'style') n.setAttribute('style', v);
    else if (k.indexOf('on') === 0 && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else if (k === 'checked') n.checked = !!v;
    else if (k === 'html') n.innerHTML = v;
    else n.setAttribute(k, v === true ? '' : v);
  });
  [].concat(filhos == null ? [] : filhos).forEach(function(c){
    if (c == null || c === false) return;
    n.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  });
  return n;
}
function fnBtn(txt, fn, cls){ return h('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), onclick: fn }, txt); }
/* O nome de um movimento: o que o Marco lhe deu, se deu; senao o do extrato.
   A descricao do banco nunca se perde - mostra-se por baixo, mais pequena, e
   a procura corre nas duas. */
function fnMovNome(m){ return (m && String(m.titulo || '').trim()) || (m && m.descricao) || ''; }
function fnMovEnt(m){ return (m && String(m.entidade || '').trim()) || ''; }
function fnMovOrig(m){ return m && String(m.titulo || '').trim() && m.descricao !== m.titulo ? m.descricao : null; }
function fnCard(titulo, direita, corpo, cls){
  var hd = h('header', null, [h('h3', null, titulo)]);
  if (direita) hd.appendChild(typeof direita === 'string' ? h('span', { class: 'mono' }, direita) : direita);
  return h('div', { class: 'card' + (cls ? ' ' + cls : '') }, [hd].concat(corpo || []));
}
function fnVazio(titulo, texto, botoes){
  return h('div', { class: 'fn-vazio' }, [h('b', null, titulo), texto ? h('span', null, texto) : null, botoes ? h('div', { class: 'fn-acoes' }, botoes) : null]);
}
function fnAviso(msg){ if (typeof toast === 'function') toast(msg); }

function fnApi(url, metodo, corpo){
  var o = metodo ? { method: metodo, headers: { 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : '{}' } : undefined;
  return apiGestao(url, o).then(function(r){ if (metodo && metodo !== 'GET') fnTocou(url, corpo); return r; });
}
/* Os movimentos da ultima alteracao ficam marcados na lista (fundo verde, o
   nome a negrito), para se ver o que acabou de mudar. So os da ultima: marcar
   um lote novo apaga o anterior, senao ao fim de uma tarde esta a lista toda
   pintada e a marca nao diz nada. Uma gravacao que nao nomeie movimentos -
   uma conta corrente, uma regra - deixa a marca anterior onde esta. */
function fnTocou(url, corpo){
  var novos = {}, algum = false;
  var m = /\/api\/financas\/movimentos\/(\d+)/.exec(url);
  if (m) { novos[Number(m[1])] = true; algum = true; }
  var b = corpo || {};
  [].concat(b.ids || [], b.movimentos || [], b.pares ? [].concat.apply([], b.pares) : [], b.saida ? [b.saida, b.entrada] : [])
    .forEach(function(id){ if (id) { novos[Number(id)] = true; algum = true; } });
  if (algum) FN.tocados = novos;
}
function fnQs(o){
  return Object.keys(o).filter(function(k){ return o[k] !== '' && o[k] != null; })
    .map(function(k){ return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&');
}
/* A conta pertence ao âmbito escolhido? (a mesma regra do servidor:
   investimentos à parte; pessoal = contas pessoais; profissional = as outras) */
function fnContaNoAmbito(c){
  var amb = FN.ambito || 'tudo', inv = c.tipo === 'investimento';
  if (amb === 'pessoal') return !!c.pessoal && !inv;
  if (amb === 'profissional') return !c.pessoal && !inv;
  if (amb === 'investimentos') return inv;
  if (FN.meninas === 'excluir' && c.das_meninas) return false;
  if (FN.meninas === 'so' && !c.das_meninas) return false;
  return true;
}
function fnFiltro(){ return { ambito: FN.ambito, meninas: FN.meninas || 'incluir', area: FN.area, mes: FN.mes }; }
/* Contas das meninas: com elas, sem elas, ou só elas. Fica lembrado. */
function fnSelMeninas(){
  var s = h('select', { class: 'fn-sel fn-selc' + (FN.meninas && FN.meninas !== 'incluir' ? ' on' : ''), 'aria-label': 'Contas das meninas', title: 'Contas das meninas (cartão GR8, poupanças)' });
  [['incluir','Com as contas das meninas'],['excluir','Sem as contas das meninas'],['so','Só as contas das meninas']].forEach(function(o){ s.appendChild(h('option', { value: o[0] }, o[1])); });
  s.value = FN.meninas || 'incluir';
  s.addEventListener('change', function(){
    FN.meninas = s.value; FN.cache = {};
    if (FN.mov) FN.mov.conta = String(FN.mov.conta || '').split(',').filter(Boolean).filter(function(id){ var c = fnConta(Number(id)); return c && fnContaNoAmbito(c); }).join(',');
    fnGuardar(); fnRender();
  });
  return s;
}

/* Depois de gravar: esquece o que estava lido e volta a desenhar. */
function fnMudou(){
  /* Uma mudança feita na janela de um movimento fecha-a: a lista por baixo
     volta a ler-se com o que mudou. */
  if (FN.movJanela) { FN.movJanela.fechar(); FN.movJanela = null; }
  FN.cache = {}; FN.base = null; FN.ents = null; FN.ccNomes = null;
  /* Voltar a ler a lista não pode atirar para o topo: guarda-se onde se
     estava e volta-se lá quando a lista nova estiver desenhada. */
  var guardados = fnScrollsGuardar();
  fnRender();
  fnScrollsRepor(guardados);
}
function fnScrollsGuardar(){
  var els = [document.scrollingElement || document.documentElement].concat(Array.prototype.slice.call(document.querySelectorAll('main, .main, .app-main, .fn-tab-wrap, .fn-tabela, [data-scroll]')));
  var out = [];
  els.forEach(function(el){ if (el && el.scrollTop > 0) out.push({ el: el, sel: fnScrollSel(el), top: el.scrollTop }); });
  return out;
}
function fnScrollSel(el){
  if (el === document.scrollingElement || el === document.documentElement) return null;
  if (el.id) return '#' + el.id;
  var c = (el.className && typeof el.className === 'string') ? el.className.trim().split(/\s+/)[0] : '';
  return el.tagName.toLowerCase() + (c ? '.' + c : '');
}
function fnScrollsRepor(gs){
  if (!gs.length) return;
  var t0 = Date.now();
  (function tentar(){
    var falta = false;
    gs.forEach(function(g){
      var el = g.el.isConnected ? g.el : (g.sel ? document.querySelector(g.sel) : (document.scrollingElement || document.documentElement));
      if (!el) { falta = true; return; }
      if (el.scrollHeight - el.clientHeight < g.top - 2) { falta = true; return; }
      if (Math.abs(el.scrollTop - g.top) > 2) el.scrollTop = g.top;
    });
    if (falta && Date.now() - t0 < 4000) setTimeout(tentar, 120);
  })();
}
function fnLer(chave, url){
  if (FN.cache[chave]) return Promise.resolve(FN.cache[chave]);
  return apiGestao(url).then(function(d){ FN.cache[chave] = d; return d; });
}
function fnBase(){
  if (FN.base) return Promise.resolve(FN.base);
  return apiGestao('/api/financas/base').then(function(d){ FN.base = d; return d; });
}
function fnCat(id){ var cs = (FN.base && FN.base.categorias) || []; for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i]; return null; }
function fnCatNome(id, curto){ var c = fnCat(id); return c ? (curto ? c.nome : c.grupo + ' › ' + c.nome) : '—'; }
function fnConta(id){ var cs = (FN.base && FN.base.contas) || []; for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i]; return null; }
function fnCtx(id){ var cs = (window.G && G.contextos) || []; for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i]; return null; }
function fnCtxNome(id){ var c = fnCtx(id); if (!c) return ''; var p = c.parent_id ? fnCtx(c.parent_id) : null; return p ? p.name + ' › ' + c.name : c.name; }

/* ------------------------------------------------------------------ *
 * Listas pendentes com procura (4 out)
 *
 * A lista das categorias tem meia centena de linhas em oito grupos: a lista
 * do browser obriga a rolar ate la e nao deixa escrever.
 *
 * O <select> continua a ser quem manda - tudo o que le o .value, mete opcoes
 * ou ouve o «change» fica na mesma. So se lhe tira o pendente do browser: ao
 * carregar abre-se uma janelinha com uma caixa de procura e as linhas
 * filtradas, com as setas e o Enter a funcionar.
 * ------------------------------------------------------------------ */

var FN_BUSCA_CSS =
  '.fn-pop-busca{position:fixed;z-index:300;background:var(--surface);border:1px solid var(--line);border-radius:12px;' +
    'box-shadow:0 18px 50px -18px rgba(15,40,40,.5);padding:8px;width:min(22rem,calc(100vw - 24px));display:flex;flex-direction:column;gap:6px}' +
  '.fn-pop-busca input{width:100%;box-sizing:border-box;padding:.45rem .6rem;border:1px solid var(--line);border-radius:8px;' +
    'background:var(--ground);color:var(--ink);font:inherit;font-size:.875rem}' +
  '.fn-pop-lista{max-height:min(22rem,50vh);overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:1px}' +
  '.fn-pop-g{font-size:.625rem;letter-spacing:.1em;text-transform:uppercase;color:var(--faint);padding:6px 6px 2px}' +
  '.fn-pop-i{display:block;width:100%;text-align:left;border:0;background:none;font:inherit;font-size:.875rem;color:var(--ink);' +
    'padding:.35rem .5rem;border-radius:7px;cursor:pointer}' +
  '.fn-pop-i:hover,.fn-pop-i.mira{background:var(--surface-2)}' +
  '.fn-pop-i.on{font-weight:600;color:var(--accent-ink,var(--accent))}' +
  '.fn-pop-vazio{color:var(--muted);font-size:.8125rem;padding:8px 6px}' +
  'select.fn-busca{cursor:pointer}';

function fnBuscaEstilo(){
  if (document.getElementById('fnBuscaCss')) return;
  var e = document.createElement('style');
  e.id = 'fnBuscaCss';
  e.textContent = FN_BUSCA_CSS;
  document.head.appendChild(e);
}
function fnSemAcento(x){ return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
function fnBuscaFechar(){
  [].slice.call(document.querySelectorAll('.fn-pop-busca')).forEach(function(x){ if (x.parentNode) x.parentNode.removeChild(x); });
}

/* Poe a procura num <select> ja feito. Devolve o proprio select. */
function fnComProcura(sel, dica){
  fnBuscaEstilo();
  sel.classList.add('fn-busca');
  var abrir = function(e){ if (sel.disabled) return; e.preventDefault(); e.stopPropagation(); fnBuscaPop(sel, dica); };
  sel.addEventListener('mousedown', abrir);
  sel.addEventListener('keydown', function(e){
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') abrir(e);
  });
  return sel;
}

function fnBuscaPop(sel, dica){
  var aberta = document.querySelector('.fn-pop-busca');
  fnBuscaFechar();
  /* Carregar outra vez no mesmo campo fecha, como faz o pendente do browser. */
  if (aberta && aberta._dono === sel) return;

  var p = h('div', { class: 'fn-pop-busca' });
  p._dono = sel;
  var q = h('input', { type: 'search', placeholder: dica || 'Procurar…', 'aria-label': 'Procurar' });
  var lista = h('div', { class: 'fn-pop-lista' });
  p.appendChild(q); p.appendChild(lista);

  /* As opcoes a plano, cada uma com o grupo a que pertence: assim a procura
     tambem acha pelo nome do grupo («transportes» acha as portagens). */
  var itens = [];
  [].slice.call(sel.children).forEach(function(n){
    if (n.tagName === 'OPTGROUP') [].slice.call(n.children).forEach(function(o){ itens.push({ grupo: n.label, o: o }); });
    else itens.push({ grupo: '', o: n });
  });

  var botoes = [], mira = -1;
  var apontar = function(i){
    if (botoes[mira]) botoes[mira].classList.remove('mira');
    mira = Math.max(0, Math.min(botoes.length - 1, i));
    if (botoes[mira]) { botoes[mira].classList.add('mira'); botoes[mira].scrollIntoView({ block: 'nearest' }); }
  };
  var escolher = function(v){
    fnBuscaFechar();
    if (sel.value === v) { sel.focus(); return; }
    sel.value = v;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    sel.focus();
  };
  var desenhar = function(){
    clear(lista); botoes = []; mira = -1;
    var t = fnSemAcento(q.value);
    var g = null;
    itens.filter(function(it){ return !t || fnSemAcento(it.grupo + ' ' + it.o.textContent).indexOf(t) >= 0; })
      .forEach(function(it){
        if (it.grupo !== g) { g = it.grupo; if (g) lista.appendChild(h('div', { class: 'fn-pop-g' }, g)); }
        var b = h('button', { type: 'button', class: 'fn-pop-i' + (String(it.o.value) === String(sel.value) ? ' on' : '') },
          it.o.textContent);
        b.addEventListener('mousedown', function(e){ e.preventDefault(); });
        b.addEventListener('click', function(){ escolher(it.o.value); });
        botoes.push(b); lista.appendChild(b);
      });
    if (!botoes.length) lista.appendChild(h('div', { class: 'fn-pop-vazio' }, 'Nada com esse texto.'));
    /* Com procura, a mira vai na primeira; sem procura, na que ja esta posta. */
    var i = 0;
    if (!t) botoes.forEach(function(b, n){ if (b.classList.contains('on')) i = n; });
    apontar(i);
  };
  q.addEventListener('input', desenhar);
  q.addEventListener('keydown', function(e){
    if (e.key === 'ArrowDown') { e.preventDefault(); apontar(mira + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); apontar(mira - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (botoes[mira]) botoes[mira].click(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fnBuscaFechar(); sel.focus(); }
  });
  desenhar();

  document.body.appendChild(p);
  fnBuscaPor(p);
  q.focus();
}

/* Poe a janelinha por baixo do campo (ou por cima, se nao couber). E fixa, por
   isso recalcula-se sempre que o que esta por baixo rola ou a janela muda. */
function fnBuscaPor(p){
  var sel = p._dono;
  if (!sel || !sel.isConnected) { fnBuscaFechar(); return; }
  var r = sel.getBoundingClientRect();
  /* O campo saiu do ecra a rolar: a janelinha deixa de ter a que se agarrar. */
  if (r.bottom < 0 || r.top > window.innerHeight) { fnBuscaFechar(); return; }
  var w = p.offsetWidth, hh = p.offsetHeight;
  var x = Math.min(r.left, window.innerWidth - w - 12), y = r.bottom + 4;
  if (y + hh > window.innerHeight - 12) y = Math.max(12, r.top - hh - 4);
  p.style.left = Math.max(12, x) + 'px';
  p.style.top = y + 'px';
}
(function(){
  /* Fecha-se a carregar fora. Rolar a propria lista nao fecha nada - era o que
     acontecia e nao deixava chegar as linhas de baixo. Rolar o que esta por
     baixo nao fecha tambem: a janelinha e fixa, por isso muda-se de sitio para
     continuar colada ao campo, e so sai quando o campo deixa de se ver. */
  document.addEventListener('mousedown', function(e){
    var p = document.querySelector('.fn-pop-busca');
    if (p && !p.contains(e.target) && !(e.target.classList && e.target.classList.contains('fn-busca'))) fnBuscaFechar();
  }, true);
  document.addEventListener('scroll', function(e){
    var p = document.querySelector('.fn-pop-busca');
    if (!p) return;
    var alvo = e.target && e.target.nodeType === 1 ? e.target : null;
    if (alvo && (alvo === p || p.contains(alvo))) return;
    fnBuscaPor(p);
  }, true);
  window.addEventListener('resize', fnBuscaFechar);
})();

/* Listas pendentes reutilizáveis. */
function fnSelCategorias(valor, vazio, natureza){
  var s = h('select', { class: 'fn-sel' });
  s.appendChild(h('option', { value: '' }, vazio || '— sem categoria —'));
  var grupos = {};
  ((FN.base && FN.base.categorias) || []).filter(function(c){ return c.ativo && (!natureza || c.natureza === natureza); }).forEach(function(c){
    var k = c.grupo; (grupos[k] = grupos[k] || []).push(c);
  });
  Object.keys(grupos).forEach(function(g){
    var og = h('optgroup', { label: g });
    grupos[g].forEach(function(c){ og.appendChild(h('option', { value: c.id }, c.nome)); });
    s.appendChild(og);
  });
  if (valor) s.value = String(valor);
  return fnComProcura(s, 'Procurar categoria…');
}
function fnSelAreas(valor, vazio){
  var s = h('select', { class: 'fn-sel' });
  s.appendChild(h('option', { value: '' }, vazio || '— sem área —'));
  var cs = ((window.G && G.contextos) || []).filter(function(c){ return c.active !== false; });
  cs.filter(function(c){ return !c.parent_id; }).forEach(function(a){
    s.appendChild(h('option', { value: a.id }, a.name));
    cs.filter(function(c){ return c.parent_id === a.id; }).forEach(function(sub){ s.appendChild(h('option', { value: sub.id }, '   ' + a.name + ' › ' + sub.name)); });
  });
  if (valor) s.value = String(valor);
  return fnComProcura(s, 'Procurar área…');
}
function fnSelContas(valor, vazio){
  var s = h('select', { class: 'fn-sel' });
  if (vazio !== false) s.appendChild(h('option', { value: '' }, vazio || 'Todas as contas'));
  ((FN.base && FN.base.contas) || []).filter(function(c){ return c.ativo; }).forEach(function(c){ s.appendChild(h('option', { value: c.id }, c.nome)); });
  if (valor) s.value = String(valor);
  return s;
}
var FN_TIPOS = [['ordem','À ordem'],['cartao','Cartão de crédito'],['poupanca','Poupança'],['investimento','Investimento'],['dinheiro','Dinheiro'],['empresa','Empresa'],['outra','Outra'],['splitwise','Splitwise · pago por outros']];
function fnTipoNome(t){ for (var i = 0; i < FN_TIPOS.length; i++) if (FN_TIPOS[i][0] === t) return FN_TIPOS[i][1]; return t; }

/* ---------------- janela ---------------- */
/* o.folha: o detalhe de um item abre numa folha a direita (como as tarefas);
   o.largo: mais larga, para os detalhes com muitos campos. */
function fnJanela(titulo, corpo, botoes, o){
  o = o || {};
  var ov = h('div', { class: 'fn-ov' + (o.folha ? ' folha' : '') + (o.lado ? ' lado' : '') });
  var mod = h('div', { class: 'fn-mod' + (o.largo ? ' largo' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo });
  var esc = function(e){
    if (e.key !== 'Escape' || !ov.parentNode) return;
    var ovs = document.querySelectorAll('.fn-ov');
    if (ovs[ovs.length - 1] !== ov) return;
    e.stopPropagation(); fechar();
  };
  var fechar = function(){ if (ov.parentNode) ov.parentNode.removeChild(ov); document.removeEventListener('keydown', esc, true); };
  if (o.folha) {
    mod.appendChild(h('div', { class: 'fn-folha-top' }, [h('h3', null, titulo),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Fechar', title: 'Fechar', onclick: fechar }, '×')]));
    document.addEventListener('keydown', esc, true);
  } else mod.appendChild(h('h3', null, titulo));
  [].concat(corpo).forEach(function(c){ if (c) mod.appendChild(c); });
  var ac = h('div', { class: 'acoes' });
  (botoes || []).forEach(function(b){
    ac.appendChild(fnBtn(b.txt, function(){
      var r = b.fn ? b.fn() : true;
      if (r && typeof r.then === 'function') r.then(function(ok){ if (ok !== false) fechar(); });
      else if (r !== false) fechar();
    }, b.pri ? 'primary' : ''));
  });
  ac.appendChild(fnBtn(botoes && botoes.length ? 'Cancelar' : 'Fechar', fechar));
  /* Na folha, sem botões próprios, a cruz chega: não se põe um rodapé só com «Fechar». */
  if (!(o.folha && !(botoes && botoes.length))) mod.appendChild(ac);
  ov.appendChild(mod);
  ov.addEventListener('click', function(e){ if (e.target === ov) fechar(); });
  if (!o.folha) ov.addEventListener('keydown', function(e){ if (e.key === 'Escape') fechar(); });
  document.body.appendChild(ov);
  var f = o.folha ? null : mod.querySelector('input, select, textarea'); if (f) setTimeout(function(){ f.focus(); }, 30);
  return { fechar: fechar, ov: ov, mod: mod };
}
function fnCampo(rot, ctrl){ return h('label', { class: 'fn-campo' }, [h('span', null, rot), ctrl]); }
/* Periodos que nao sao o mes: a barra de cima deixa de mostrar o mes. */
function fnSemMes(p){ return p === 'tudo' || p === 'datas'; }

/* A caixa da entidade: texto livre, mas com as que ja se usaram a sugerir-se
   (datalist do proprio browser) para nao ficarem tres grafias da mesma casa.
   A lista le-se uma vez por sessao e volta a ler-se quando algo muda. */
/* As contas correntes (pessoas e empresas), para o filtro dos movimentos.
   Lê-se uma vez por sessão e volta a ler-se quando algo muda. */
function fnCcNomes(){
  if (FN.ccNomes) return Promise.resolve(FN.ccNomes);
  return apiGestao('/api/financas/cc').then(function(r){
    FN.ccNomes = (r.pessoas || []).filter(function(p){ return p.ativo; })
      .map(function(p){ return { id: p.id, nome: p.nome, empresa: Boolean(p.empresa), saldo: p.saldo }; })
      .sort(function(a, b){ return (b.empresa ? 1 : 0) - (a.empresa ? 1 : 0) || a.nome.localeCompare(b.nome); });
    return FN.ccNomes;
  }, function(){ return []; });
}
function fnEntidades(){
  if (FN.ents) return Promise.resolve(FN.ents);
  return apiGestao('/api/financas/entidades').then(function(r){
    FN.ents = (r && r.entidades) || [];
    return FN.ents;
  }, function(){ return []; });
}
function fnCampoEntidade(valor, dica){
  var id = 'fnEntLista';
  var inp = h('input', { class: 'fn-in', value: valor || '', list: id, placeholder: dica || 'Ex.: Tasty Grill, MEO, SIMAS…', 'aria-label': 'Entidade' });
  fnEntidades().then(function(es){
    var dl = document.getElementById(id);
    if (!dl) { dl = h('datalist', { id: id }); document.body.appendChild(dl); }
    clear(dl);
    es.forEach(function(e){ dl.appendChild(h('option', { value: e.nome })); });
  });
  return inp;
}
function fnErro(e){ fnAviso((e && e.message) || 'Não foi possível.'); return false; }

/* ---------------- gráficos ---------------- */
function fnSvg(w, hgt, filhos, rotulo){
  var ns = 'http://www.w3.org/2000/svg';
  var s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 ' + w + ' ' + hgt); s.setAttribute('class', 'fn-graf');
  s.setAttribute('role', 'img'); if (rotulo) s.setAttribute('aria-label', rotulo);
  s.setAttribute('preserveAspectRatio', 'none');
  s.innerHTML = filhos.join('');
  return s;
}
function fnEsc(t){ return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
/* Duas barras por mês: entradas e despesas. */
function fnGrafPares(serie){
  var W = 720, H = 200, base = 176, top = 10;
  var max = Math.max.apply(null, serie.map(function(s){ return Math.max(s.entradas, s.despesas); }).concat([1]));
  var passo = (W - 40) / serie.length, larg = Math.min(14, passo / 3);
  var p = ['<line x1="36" y1="' + base + '" x2="' + W + '" y2="' + base + '" stroke="var(--line)"/>'];
  [0.5, 1].forEach(function(f){ var y = base - (base - top) * f; p.push('<line x1="36" y1="' + y + '" x2="' + W + '" y2="' + y + '" stroke="var(--line-soft)"/><text x="0" y="' + (y + 3) + '">' + fnEsc(fnK(max * f)) + '</text>'); });
  serie.forEach(function(s, i){
    var x = 40 + i * passo + passo / 2;
    var he = (base - top) * s.entradas / max, hd = (base - top) * s.despesas / max;
    p.push('<rect x="' + (x - larg - 1) + '" y="' + (base - he) + '" width="' + larg + '" height="' + he + '" rx="2" fill="var(--fn-in)"><title>' + fnMesCurto(s.mes) + ' · entradas ' + fnEur(s.entradas) + '</title></rect>');
    p.push('<rect x="' + (x + 1) + '" y="' + (base - hd) + '" width="' + larg + '" height="' + hd + '" rx="2" fill="var(--fn-out)"><title>' + fnMesCurto(s.mes) + ' · despesas ' + fnEur(s.despesas) + '</title></rect>');
    p.push('<text x="' + x + '" y="' + (H - 6) + '" text-anchor="middle">' + fnMesCurto(s.mes) + '</text>');
  });
  return fnSvg(W, H, p, 'Entradas e despesas por mês');
}
function fnK(v){ return v >= 1000 ? (Math.round(v / 100) / 10).toString().replace('.', ',') + 'k' : String(Math.round(v)); }
/* Uma ou mais linhas: [{pontos:[n], cor, tracejado, area}] sobre rótulos. */
function fnGrafLinhas(series, rotulos, rotuloAria){
  var W = 720, H = 210, base = 182, top = 12, esq = 44;
  var todos = [].concat.apply([], series.map(function(s){ return s.pontos.filter(function(v){ return v != null; }); }));
  var max = Math.max.apply(null, todos.concat([1])), min = Math.min.apply(null, todos.concat([0]));
  if (min > 0) min = 0;
  var n = rotulos.length, dx = (W - esq - 10) / Math.max(1, n - 1);
  var y = function(v){ return base - (base - top) * (v - min) / ((max - min) || 1); };
  var p = ['<line x1="' + esq + '" y1="' + y(min) + '" x2="' + W + '" y2="' + y(min) + '" stroke="var(--line)"/>'];
  [0.5, 1].forEach(function(f){ var v = min + (max - min) * f; p.push('<line x1="' + esq + '" y1="' + y(v) + '" x2="' + W + '" y2="' + y(v) + '" stroke="var(--line-soft)"/><text x="0" y="' + (y(v) + 3) + '">' + fnEsc(fnK(v)) + '</text>'); });
  if (min < 0) p.push('<line x1="' + esq + '" y1="' + y(0) + '" x2="' + W + '" y2="' + y(0) + '" stroke="var(--line)" stroke-dasharray="2 3"/>');
  series.forEach(function(s){
    var pts = [];
    s.pontos.forEach(function(v, i){ if (v != null) pts.push((esq + i * dx).toFixed(1) + ',' + y(v).toFixed(1)); });
    if (!pts.length) return;
    if (s.area) p.push('<polygon points="' + pts[0].split(',')[0] + ',' + y(Math.max(0, min)) + ' ' + pts.join(' ') + ' ' + pts[pts.length - 1].split(',')[0] + ',' + y(Math.max(0, min)) + '" fill="var(--accent-soft)"/>');
    p.push('<polyline fill="none" stroke="' + s.cor + '" stroke-width="2.4"' + (s.tracejado ? ' stroke-dasharray="5 4"' : '') + ' points="' + pts.join(' ') + '"/>');
    if (s.ponto) { var u = pts[pts.length - 1].split(','); p.push('<circle cx="' + u[0] + '" cy="' + u[1] + '" r="4" fill="' + s.cor + '"/>'); }
  });
  var cada = Math.ceil(n / 8);
  rotulos.forEach(function(r, i){ if (i % cada === 0 || i === n - 1) p.push('<text x="' + (esq + i * dx) + '" y="' + (H - 4) + '" text-anchor="middle">' + fnEsc(r) + '</text>'); });
  return fnSvg(W, H, p, rotuloAria);
}
/* Barras empilhadas por grupo, mês a mês. */
var FN_CORES = ['var(--fn-in)', 'var(--fn-out)', 'var(--fn-c3)', 'var(--fn-c4)', 'var(--fn-c5)'];
function fnGrafEmpilhado(mensal, grupos){
  var W = 720, H = 220, base = 196, top = 10;
  var tot = mensal.map(function(m){ return grupos.reduce(function(s, g){ return s + (m.grupos[g] || 0); }, 0); });
  var max = Math.max.apply(null, tot.concat([1]));
  var passo = (W - 40) / mensal.length, larg = Math.min(30, passo * 0.6);
  var p = ['<line x1="36" y1="' + base + '" x2="' + W + '" y2="' + base + '" stroke="var(--line)"/>'];
  [0.5, 1].forEach(function(f){ var yy = base - (base - top) * f; p.push('<line x1="36" y1="' + yy + '" x2="' + W + '" y2="' + yy + '" stroke="var(--line-soft)"/><text x="0" y="' + (yy + 3) + '">' + fnEsc(fnK(max * f)) + '</text>'); });
  mensal.forEach(function(m, i){
    var x = 40 + i * passo + (passo - larg) / 2, yy = base;
    grupos.forEach(function(g, k){
      var v = m.grupos[g] || 0; if (!v) return;
      var hh = (base - top) * v / max; yy -= hh;
      p.push('<rect x="' + x + '" y="' + yy + '" width="' + larg + '" height="' + hh + '" fill="' + FN_CORES[k % 5] + '"><title>' + fnEsc(fnMesCurto(m.mes) + ' · ' + g + ' ' + fnEur(v)) + '</title></rect>');
    });
    p.push('<text x="' + (x + larg / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + fnMesCurto(m.mes) + '</text>');
  });
  return fnSvg(W, H, p, 'Despesa mensal por grupo');
}
function fnSpark(vals, alto){
  var W = 84, H = 22, max = Math.max.apply(null, vals.concat([1]));
  var d = W / vals.length;
  var p = vals.map(function(v, i){
    var hh = Math.max(1, (H - 2) * v / max);
    var ult = i === vals.length - 1;
    return '<rect x="' + (i * d + 0.5).toFixed(1) + '" y="' + (H - hh) + '" width="' + Math.max(2, d - 1.5).toFixed(1) + '" height="' + hh + '" rx="1" fill="' + (ult && alto ? 'var(--fn-out)' : ult ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 35%, transparent)') + '"/>';
  });
  var s = fnSvg(W, H, p, 'Últimos meses');
  s.setAttribute('width', W); s.setAttribute('height', H); s.setAttribute('class', 'fn-spark'); s.removeAttribute('preserveAspectRatio');
  return s;
}
function fnBarra(pct, cls){
  return h('div', { class: 'fn-bar' }, [h('i', { class: cls || (pct > 100 ? 'over' : pct >= 90 ? 'near' : ''), style: 'width:' + Math.max(0, Math.min(100, pct || 0)) + '%' })]);
}

/* ---------------- montagem ---------------- */
function fnMontar(){
  if (!document.getElementById('fnCss')){
    var st = document.createElement('style'); st.id = 'fnCss'; st.textContent = FN_CSS; document.head.appendChild(st);
  }
  if (window.TITLES){
    TITLES.financas = ['Finanças', 'O que entra e sai · pessoal e profissional'];
    TITLES.patrimonio = ['Património', 'O que se tem, o que se deve e o que nos devem'];
  }
  var falta = false;
  ['financas', 'patrimonio'].forEach(function(v){
    var sec = document.getElementById('view-' + v);
    if (!sec){ falta = true; return; }
    if (!document.getElementById('fnt-' + v)){
      var abas = h('div', { class: 'fn-abas', id: 'fnt-' + v, role: 'tablist' });
      sec.insertBefore(abas, sec.firstChild);
      var corpo = h('div', { class: 'fn-corpo', id: 'fnc-' + v });
      sec.insertBefore(corpo, abas.nextSibling);
    }
  });
  FN.montado = !falta;
  if (falta && FN.tentativas++ < 40) setTimeout(fnMontar, 400);
  if (!falta) fnRender();
}

function fnVistaAtiva(){
  var s = document.querySelector('.view.is-active');
  if (!s) return null;
  if (s.id === 'view-financas') return 'financas';
  if (s.id === 'view-patrimonio') return 'patrimonio';
  return null;
}

function fnRender(qual){
  ['financas', 'patrimonio'].forEach(function(v){
    var abas = document.getElementById('fnt-' + v), corpo = document.getElementById('fnc-' + v), sec = document.getElementById('view-' + v);
    if (!abas || !corpo || !sec) return;
    /* As contas correntes passaram a ser as contas partilhadas (um só
       separador, tudo no Splitwise). */
    if (v === 'financas' && FN.aba[v] === 'cc') { FN.aba[v] = 'partilhadas'; FN.ptVista = 'grupos'; }
    var aba = FN.aba[v] = fnAbaValida(v, FN.aba[v]);
    var acesa = (FN_ABA_PAI[v] && FN_ABA_PAI[v][aba]) || aba;
    /* O area-tarefas.js põe a caixa dele no topo da secção; os separadores
       ficam sempre por cima dela. */
    if (sec.firstChild !== abas) sec.insertBefore(abas, sec.firstChild);
    if (abas.nextSibling !== corpo) sec.insertBefore(corpo, abas.nextSibling);
    clear(abas);
    FN_ABAS[v].forEach(function(a){
      abas.appendChild(h('button', { type: 'button', role: 'tab', 'aria-selected': a[0] === acesa ? 'true' : 'false', class: a[0] === acesa ? 'on' : '',
        onclick: function(){ FN.aba[v] = a[0]; fnGuardar(); fnRender(v); } }, a[1]));
    });
    sec.classList.toggle('fn-on', aba !== 'area');
    if (aba === 'area') { clear(corpo); return; }
    /* Só se pede ao servidor o que está à vista. */
    if (qual && qual !== v) return;
    if (!qual && fnVistaAtiva() !== v) return;
    /* Enquanto se lê, fica o ecrã que lá estava, esbatido: não pisca nem
       salta para o topo. Com a base já lida, desenha-se logo. */
    var desenhar = function(){
      try {
        corpo.classList.remove('fn-aler');
        clear(corpo);
        var fnDesenho = window['fn_' + v + '_' + aba];
        if (typeof fnDesenho === 'function') fnDesenho(corpo);
      } catch (e) { console.error('[farol] finanças ' + v + '/' + aba, e); clear(corpo); corpo.appendChild(fnVazio('Este ecrã falhou a desenhar.', e.message)); }
    };
    if (FN.base) { desenhar(); return; }
    if (corpo.firstChild) corpo.classList.add('fn-aler');
    else corpo.appendChild(h('p', { class: 'fn-nota' }, 'A ler…'));
    fnBase().then(desenhar, function(e){
      corpo.classList.remove('fn-aler');
      clear(corpo); corpo.appendChild(fnVazio('Não foi possível ler as finanças.', e.message, [fnBtn('Tentar outra vez', function(){ fnMudou(); })]));
    });
  });
}
/* Desenha o que vem de uma promessa sem confundir um erro de leitura com
   um erro de desenho (o desenho fica no segundo .then). */
function fnCarregar(alvo, promessa, desenhar){
  var aguarda = h('p', { class: 'fn-nota' }, 'A ler…');
  alvo.appendChild(aguarda);
  promessa.then(function(d){ return d; }, function(e){
    if (aguarda.parentNode) aguarda.parentNode.replaceChild(fnVazio('Não foi possível ler.', e.message, [fnBtn('Tentar outra vez', fnMudou)]), aguarda);
    return null;
  }).then(function(d){
    if (!d) return;
    if (aguarda.parentNode) aguarda.parentNode.removeChild(aguarda);
    desenhar(d);
  });
}

/* As peças da barra de filtros, soltas, para cada ecrã as arrumar à sua
   maneira. Nos movimentos, por exemplo, os filtros em pastilha ficam numa
   linha e as caixas quadradas noutra. */
function fnSegAmbito(){
  var seg = h('div', { class: 'fn-seg', role: 'group', 'aria-label': 'Âmbito' });
  [['tudo','Tudo'],['pessoal','Pessoal'],['profissional','Profissional'],['investimentos','Investimentos']].forEach(function(o){
    seg.appendChild(h('button', { type: 'button', class: FN.ambito === o[0] ? 'on' : '', onclick: function(){ FN.ambito = o[0]; FN.cache = {}; if (FN.mov) FN.mov.conta = String(FN.mov.conta || '').split(',').filter(Boolean).filter(function(id){ var c = fnConta(Number(id)); return c && fnContaNoAmbito(c); }).join(','); fnGuardar(); fnRender(); } }, o[1]));
  });
  return seg;
}
function fnSelArea(){
  var sa = fnSelAreas(FN.area, 'Todas as áreas');
  sa.setAttribute('aria-label', 'Área');
  sa.addEventListener('change', function(){ FN.area = sa.value; FN.cache = {}; fnRender(); });
  return sa;
}
function fnPassoMes(){
  return h('div', { class: 'fn-acoes' }, [
    h('button', { type: 'button', class: 'btn small', 'aria-label': 'Mês anterior', onclick: function(){ FN.mes = fnSomaMes(FN.mes, -1); fnRender(); } }, '‹'),
    h('b', { style: 'min-width:120px;text-align:center;font-size:.875rem' }, fnMesLongo(FN.mes)),
    h('button', { type: 'button', class: 'btn small', 'aria-label': 'Mês seguinte', onclick: function(){ FN.mes = fnSomaMes(FN.mes, 1); fnRender(); } }, '›')
  ]);
}

/* A barra de filtros das Finanças: âmbito, área e mês. */
function fnBarraFiltros(corpo, comMes, extra, aposArea){
  var b = h('div', { class: 'fn-barra' });
  b.appendChild(fnSegAmbito());
  b.appendChild(fnSelMeninas());
  b.appendChild(fnSelArea());
  /* A procura fica aqui, logo a seguir a area: e o que mais se usa. */
  if (aposArea) b.appendChild(aposArea);
  if (comMes) b.appendChild(fnPassoMes());
  b.appendChild(h('span', { class: 'fn-esp' }));
  (extra || []).forEach(function(x){ b.appendChild(x); });
  corpo.appendChild(b);
}

/* Liga-se ao resto da app sem lhe mexer: embrulha o show() e o renderGestao(). */
(function(){
  if (typeof show === 'function'){
    var _fnShow = show;
    show = function(v){ _fnShow(v); if (v === 'financas' || v === 'patrimonio'){ if (!FN.montado) fnMontar(); else fnRender(v); } };
  }
  if (typeof renderGestao === 'function'){
    var _fnRG = renderGestao;
    renderGestao = function(){ _fnRG(); if (!FN.montado) fnMontar(); };
  }
  /* O «Actualizar» lá de cima relê o resto da app; as Finanças têm a sua
     própria leitura, por isso ouvem o mesmo botão e refrescam-se também —
     sem recarregar a página. */
  var ligarReload = function(){
    var b = document.getElementById('btnReload');
    if (!b || b._fnLigado) return Boolean(b);
    b._fnLigado = true;
    b.addEventListener('click', function(){
      FN.cache = {}; FN.base = null; FN.ents = null; FN.ccNomes = null;
      setTimeout(function(){ fnRender(); }, 0);
    });
    return true;
  };
  if (!ligarReload()) { var vezes = 0; var t = setInterval(function(){ if (ligarReload() || ++vezes > 40) clearInterval(t); }, 400); }
  setTimeout(fnMontar, 300);
})();
