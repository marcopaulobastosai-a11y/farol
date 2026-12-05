'use strict';
/* Farol - Transversal > Tarefas do Claude (3 dez 2026).
 *
 * Todas as tarefas agendadas no Claude numa so lista: o que existe, quando
 * corre, como correu a ultima vez, a que tarefa do Farol esta ligada, e um
 * clique para a conversa no Claude (onde se responde quando ela pede codigos
 * ou confirmacoes).
 *
 * A lista chega por uma tarefa agendada de sincronizacao (POST
 * /api/rotinas/sync). Aqui so se le: GET /api/rotinas. «Correr agora» usa os
 * caminhos que ja existem - pôr a tarefa do Farol «em curso» (dispara a
 * rotina ligada) ou o «Correr agora» da Entrada do OneDrive.
 */

var RT = { d: null, aLer: false, erro: null, filtro: 'farol' };
var RT_TIPOS = { recorrente: 'Recorrente', a_pedido: 'A pedido', uma_vez: 'Uma vez' };
var RT_ESTADOS = {
  SUCCEEDED: ['Correu bem', 'ok'], FAILED: ['Falhou', 'mau'], RUNNING: ['A correr', 'corre'],
  PENDING: ['A arrancar', 'corre'], CANCELLED: ['Cancelada', 'cinza'], SKIPPED: ['Saltada', 'cinza']
};
var RT_PEDIDO = { pendente: 'à espera de arrancar', a_correr: 'a correr', feito: 'feito', parcial: 'feito em parte', falhou: 'falhou', cancelado: 'cancelado' };
var RT_TAREFA_ESTADO = { aberta: 'Por iniciar', em_curso: 'Em execução', a_espera: 'À espera', concluida: 'Concluída', cancelada: 'Cancelada' };

var RT_CSS = [
  '#view-rotinas .rt-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 14px}',
  '#view-rotinas .rt-kpi{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:4px;min-width:0;cursor:pointer;text-align:left;font:inherit;color:var(--ink)}',
  '#view-rotinas .rt-kpi.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}',
  '#view-rotinas .rt-kpi span{font-size:.75rem;color:var(--muted);font-weight:600}',
  '#view-rotinas .rt-kpi b{font-size:1.5rem;font-weight:700;line-height:1.1}',
  '#view-rotinas .rt-kpi small{font-size:.72rem;color:var(--muted)}',
  '#view-rotinas .rt-barra{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}',
  '#view-rotinas .rt-barra small{color:var(--muted);font-size:.78rem}',
  '#view-rotinas .rt-abas{display:flex;gap:6px;flex-wrap:wrap}',
  '#view-rotinas .rt-abas button{font:inherit;font-size:.82rem;font-weight:600;min-height:34px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}',
  '#view-rotinas .rt-abas button.on{background:var(--ink);border-color:var(--ink);color:var(--surface)}',
  '#view-rotinas .rt-cartao{background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden}',
  '#view-rotinas .rt-l{display:grid;grid-template-columns:minmax(0,2.6fr) 110px minmax(0,1.2fr) minmax(0,1.4fr) minmax(0,1.8fr) 190px;gap:12px;align-items:start;padding:12px 16px;border-top:1px solid var(--line-soft);font-size:.84rem}',
  '#view-rotinas .rt-l.cab{font-size:.68rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:700;border-top:0;padding-top:10px;padding-bottom:6px}',
  '#view-rotinas .rt-l.off{opacity:.55}',
  '#view-rotinas .rt-l b{font-weight:600;word-break:break-word}',
  '#view-rotinas .rt-l small{display:block;color:var(--muted);font-size:.74rem;word-break:break-word;margin-top:2px}',
  '#view-rotinas .rt-l .mono{font-family:var(--mono);font-size:.78rem}',
  '#view-rotinas .rt-pill{display:inline-block;font-size:.7rem;font-weight:700;padding:2px 8px;border-radius:999px;white-space:nowrap;margin:0 4px 4px 0;background:var(--line-soft);color:var(--ink)}',
  '#view-rotinas .rt-pill.ok{background:#E3F1E6;color:#1E6B34}',
  '#view-rotinas .rt-pill.mau{background:#FBE3E1;color:#9B2C22}',
  '#view-rotinas .rt-pill.corre{background:#FFF1D6;color:#8A5A00}',
  '#view-rotinas .rt-pill.cinza{background:var(--line-soft);color:var(--muted)}',
  '#view-rotinas .rt-tar{display:flex;flex-direction:column;gap:4px}',
  '#view-rotinas .rt-tar button{font:inherit;font-size:.78rem;text-align:left;background:none;border:0;padding:0;color:var(--ink);cursor:pointer}',
  '#view-rotinas .rt-tar button:hover{text-decoration:underline}',
  '#view-rotinas .rt-acoes{display:flex;flex-direction:column;gap:6px;align-items:stretch}',
  '#view-rotinas .rt-acoes .btn,#view-rotinas .rt-acoes a.btn{font-size:.78rem;min-height:30px;padding:4px 10px;text-align:center;text-decoration:none}',
  '#view-rotinas .rt-vazio{padding:28px 16px;color:var(--muted);font-size:.88rem;text-align:center}',
  '#view-rotinas .rt-nota{padding:10px 16px;font-size:.78rem;color:var(--muted);border-top:1px solid var(--line-soft)}',
  '.rt-dlg{border:0;border-radius:14px;padding:0;width:min(640px,94vw);max-height:86vh;box-shadow:0 20px 60px rgba(0,0,0,.25);color:var(--ink);background:var(--surface)}',
  '.rt-dlg::backdrop{background:rgba(15,20,30,.45)}',
  '.rt-dlg .c{padding:20px 22px;display:flex;flex-direction:column;gap:12px;max-height:86vh;box-sizing:border-box}',
  '.rt-dlg h3{margin:0;font-size:1.1rem}',
  '.rt-dlg p{margin:0;font-size:.84rem;color:var(--muted)}',
  '.rt-dlg .lista{overflow:auto;border:1px solid var(--line);border-radius:10px;min-height:120px}',
  '.rt-dlg label.it{display:grid;grid-template-columns:22px 1fr auto;gap:10px;align-items:start;padding:9px 12px;border-top:1px solid var(--line-soft);font-size:.84rem;cursor:pointer}',
  '.rt-dlg label.it:first-child{border-top:0}',
  '.rt-dlg label.it small{display:block;color:var(--muted);font-size:.74rem}',
  '.rt-dlg label.it .v{font-family:var(--mono);font-size:.8rem;white-space:nowrap}',
  '.rt-dlg textarea{font:inherit;font-size:.84rem;border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:54px;resize:vertical;background:var(--surface);color:var(--ink)}',
  '.rt-dlg .bt{display:flex;justify-content:space-between;align-items:center;gap:8px}',
  '.rt-dlg .bt span{font-size:.8rem;color:var(--muted)}',
  '@media (max-width:900px){#view-rotinas .rt-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}' +
    '#view-rotinas .rt-l{grid-template-columns:1fr;gap:6px}#view-rotinas .rt-l.cab{display:none}' +
    '#view-rotinas .rt-acoes{flex-direction:row;flex-wrap:wrap}}'
].join('\n');

function rtEstilo(){
  if (document.getElementById('rtCss')) return;
  var s = document.createElement('style'); s.id = 'rtCss'; s.textContent = RT_CSS;
  document.head.appendChild(s);
}

function rtData(iso, curta){
  if (!iso) return '—';
  var d = new Date(iso);
  if (isNaN(d)) return String(iso).slice(0, 10);
  var dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var hh = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  if (d.getFullYear() !== new Date().getFullYear()) dd += '/' + d.getFullYear();
  return (curta ? '' : dias[d.getDay()] + ' ') + dd + ' ' + hh;
}

/* Quanto falta ou quanto passou, em palavras. */
function rtRelativo(iso){
  if (!iso) return '';
  var ms = new Date(iso) - new Date();
  if (isNaN(ms)) return '';
  var fut = ms > 0, a = Math.abs(ms) / 60000;
  var t = a < 60 ? Math.round(a) + ' min' : a < 1440 ? Math.round(a / 60) + ' h' : Math.round(a / 1440) + ' dias';
  if (a < 1) return 'agora';
  return fut ? 'daqui a ' + t : 'há ' + t;
}

/* O horario de um cron simples, legivel. */
function rtCron(c){
  if (!c) return '';
  var tz = '';
  var m = /^CRON_TZ=\S+\s+(.*)$/.exec(c);
  if (m) c = m[1]; else tz = ' (UTC)';
  var p = c.trim().split(/\s+/);
  if (p.length !== 5) return c;
  var horas = p[1].split(',').map(function(h){ return /^\d+$/.test(h) ? h.padStart(2, '0') + ':' + (/^\d+$/.test(p[0]) ? p[0].padStart(2, '0') : '00') : h; }).join(' e ');
  var dias = { '1-5': 'dias úteis', '*': 'todos os dias', '0': 'domingos', '1': 'segundas', '2': 'terças', '3': 'quartas', '4': 'quintas', '5': 'sextas', '6': 'sábados' };
  var quando = p[2] !== '*' ? 'dia ' + p[2] + ' de cada mês' : (dias[p[4]] || 'dias ' + p[4]);
  if (/^\*\/\d+$/.test(p[1])) return 'de ' + p[1].slice(2) + ' em ' + p[1].slice(2) + ' h' + tz;
  if (p[1] === '*') return 'de hora a hora' + tz;
  return quando + ', às ' + horas + tz;
}

function rtSessao(id){
  if (!id) return null;
  return 'https://claude.ai/code/' + String(id).replace(/^cse_/, 'session_');
}

function rtCarregar(){
  if (RT.aLer || typeof apiGestao !== 'function') return;
  RT.aLer = true;
  apiGestao('/api/rotinas').then(function(d){ RT.d = d; RT.erro = null; }, function(e){ RT.erro = e.message || 'erro'; })
    .then(function(){ RT.aLer = false; rtRender(); });
}

function rtLigada(r){ return !!r.ligacao; }
function rtTerminada(r){ return !r.ativa || !!r.terminada; }
function rtFalhou(r){ return /FAILED/.test(r.ultimo_estado || ''); }

function rtPassa(r){
  if (RT.filtro === 'farol') return rtLigada(r) && !rtTerminada(r);
  if (RT.filtro === 'proximas') return !rtTerminada(r) && r.proxima && (new Date(r.proxima) - new Date()) < 7 * 864e5;
  if (RT.filtro === 'falhas') return rtFalhou(r);
  if (RT.filtro === 'ativas') return !rtTerminada(r);
  if (RT.filtro === 'terminadas') return rtTerminada(r);
  return true;
}

function rtRender(){
  var sec = document.getElementById('view-rotinas');
  if (!sec) return;
  clear(sec);
  if (!RT.d){
    sec.appendChild(el('div', 'rt-vazio', RT.erro ? 'Não foi possível ler as tarefas do Claude: ' + RT.erro : 'A ler…'));
    return;
  }
  var rs = RT.d.rotinas || [];
  var ativas = rs.filter(function(r){ return !rtTerminada(r); });
  var kp = el('div', 'rt-kpis');
  [['farol', 'Arrancam pelo Farol', ativas.filter(rtLigada).length, 'ligadas a tarefas ou ecrãs'],
   ['proximas', 'Nos próximos 7 dias', ativas.filter(function(r){ return r.proxima && (new Date(r.proxima) - new Date()) < 7 * 864e5; }).length, 'com hora marcada'],
   ['ativas', 'Ativas', ativas.length, 'recorrentes, a pedido e avisos'],
   ['falhas', 'Falharam', rs.filter(rtFalhou).length, 'na última execução']].forEach(function(k){
    var b = el('button', 'rt-kpi' + (RT.filtro === k[0] ? ' on' : ''));
    b.type = 'button';
    b.appendChild(el('span', null, k[1]));
    b.appendChild(el('b', null, String(k[2])));
    b.appendChild(el('small', null, k[3]));
    b.addEventListener('click', function(){ RT.filtro = k[0]; rtRender(); });
    kp.appendChild(b);
  });
  sec.appendChild(kp);

  var barra = el('div', 'rt-barra');
  var abas = el('div', 'rt-abas');
  [['farol', 'Do Farol'], ['proximas', 'Próximos 7 dias'], ['ativas', 'Ativas'], ['falhas', 'Falharam'], ['terminadas', 'Terminadas'], ['todas', 'Todas']].forEach(function(a){
    var b = el('button', RT.filtro === a[0] ? 'on' : null, a[1]);
    b.type = 'button';
    b.addEventListener('click', function(){ RT.filtro = a[0]; rtRender(); });
    abas.appendChild(b);
  });
  barra.appendChild(abas);
  var s = RT.d.sync;
  var dir = el('div');
  dir.appendChild(el('small', null, s && s.em ? 'Lista lida do Claude ' + rtRelativo(s.em) + ' (' + rtData(s.em) + ') · ' + s.n + ' tarefas' : 'A lista ainda não foi lida do Claude.'));
  var bAt = el('button', 'btn', 'Recarregar');
  bAt.type = 'button'; bAt.style.marginLeft = '10px';
  bAt.addEventListener('click', function(){ rtCarregar(); });
  dir.appendChild(bAt);
  var bCl = el('a', 'btn', 'Abrir no Claude');
  bCl.href = 'https://claude.ai/code/routines'; bCl.target = '_blank'; bCl.rel = 'noopener'; bCl.style.marginLeft = '6px';
  dir.appendChild(bCl);
  barra.appendChild(dir);
  sec.appendChild(barra);

  var c = el('div', 'rt-cartao');
  var cab = el('div', 'rt-l cab');
  ['Tarefa agendada', 'Tipo', 'Próxima', 'Última execução', 'No Farol', ''].forEach(function(t){ cab.appendChild(el('div', null, t)); });
  c.appendChild(cab);
  var lista = rs.filter(rtPassa);
  if (!lista.length) c.appendChild(el('div', 'rt-vazio', 'Nada aqui.'));
  lista.forEach(function(r){ c.appendChild(rtLinha(r)); });
  c.appendChild(el('div', 'rt-nota', 'As tarefas agendadas vivem no Claude. Aqui vê-se o que existe e quando corre; a conversa com cada uma (códigos, confirmações) faz-se no Claude, pelo botão «Abrir a conversa».'));
  sec.appendChild(c);
}

function rtTarefasDe(r){
  var ts = RT.d.tarefas || [];
  var m = /^tarefa:(\d+)$/.exec(r.ligacao || '');
  if (m) return ts.filter(function(t){ return t.id === Number(m[1]); });
  var a = /^automacao:(.+)$/.exec(r.ligacao || '');
  if (a) return ts.filter(function(t){ return t.automacao && t.automacao.indexOf(a[1] + ':') === 0; });
  return [];
}

function rtLinha(r){
  var l = el('div', 'rt-l' + (rtTerminada(r) ? ' off' : ''));
  var n = el('div');
  n.appendChild(el('b', null, r.nome));
  var sub = r.cron ? rtCron(r.cron) : r.uma_vez_em ? 'Uma vez, ' + rtData(r.uma_vez_em) : 'Sem horário: arranca quando a chamam';
  if (r.dispositivo) sub += ' · ' + r.dispositivo;
  n.appendChild(el('small', null, sub));
  if (r.terminada) n.appendChild(el('small', null, 'Terminada: ' + r.terminada));
  else if (!r.ativa) n.appendChild(el('small', null, 'Em pausa'));
  l.appendChild(n);

  var tp = el('div');
  tp.appendChild(el('span', 'rt-pill', RT_TIPOS[r.tipo] || r.tipo));
  l.appendChild(tp);

  var px = el('div');
  if (r.proxima && !rtTerminada(r)){
    px.appendChild(el('div', 'mono', rtData(r.proxima)));
    px.appendChild(el('small', null, rtRelativo(r.proxima)));
  } else px.appendChild(el('div', 'mono', '—'));
  l.appendChild(px);

  var ul = el('div');
  if (r.ultima_em){
    var e = RT_ESTADOS[String(r.ultimo_estado || '').replace(/^ROUTINE_RUN_STATUS_/, '')] || [r.ultimo_estado || '—', 'cinza'];
    ul.appendChild(el('span', 'rt-pill ' + e[1], e[0]));
    ul.appendChild(el('small', null, rtData(r.ultima_em) + ' · ' + rtRelativo(r.ultima_em)));
  } else ul.appendChild(el('small', null, 'Ainda não correu'));
  l.appendChild(ul);

  var fa = el('div', 'rt-tar');
  if (r.ligacao === 'onedrive'){
    var bo = el('button', null, 'Entrada OneDrive');
    bo.type = 'button';
    bo.addEventListener('click', function(){ show('onedrive'); });
    fa.appendChild(bo);
    var od = RT.d.onedrive;
    if (od) fa.appendChild(el('small', null, 'Última execução: ' + (od.estado || '') + ' · ' + rtData(od.terminada_em || od.iniciada_em || od.pedida_em)));
  } else if (r.ligacao === 'comprovativos'){
    fa.appendChild(el('div', null, 'Comprovativos da Cúpula Arejada, a pedido'));
    var pd = (RT.d.comprovativos || [])[0];
    if (pd) fa.appendChild(el('small', null, 'Último pedido n.º ' + pd.id + ': ' + (RT_PEDIDO[pd.estado] || pd.estado) + ' · ' + rtData(pd.terminado_em || pd.iniciado_em || pd.pedido_em) +
      ' · ' + ((pd.pagamentos || []).length + (pd.nota ? 1 : 0)) + ' comprovativo(s)'));
    else fa.appendChild(el('small', null, 'Ainda sem pedidos'));
    if (pd && pd.resultado) fa.appendChild(el('small', null, pd.resultado));
  } else {
    var ts = rtTarefasDe(r);
    if (!ts.length) fa.appendChild(el('small', null, r.ligacao ? 'Tarefa não encontrada' : '—'));
    ts.forEach(function(t){
      var b = el('button', null, t.title);
      b.type = 'button';
      b.title = 'Abrir a tarefa';
      b.addEventListener('click', function(){ if (typeof tfIrPara === 'function') tfIrPara(t.id); else show('tarefas'); });
      var w = el('div');
      w.appendChild(b);
      w.appendChild(el('small', null, (RT_TAREFA_ESTADO[t.status] || t.status) + (t.due_on ? ' · prazo ' + t.due_on.split('-').reverse().join('/') : '')));
      fa.appendChild(w);
    });
  }
  l.appendChild(fa);

  var ac = el('div', 'rt-acoes');
  var ts2 = rtTarefasDe(r);
  if (r.ligacao === 'onedrive' && !rtTerminada(r)){
    var bc = el('button', 'btn', 'Correr agora');
    bc.type = 'button';
    bc.addEventListener('click', function(){
      bc.disabled = true;
      apiGestao('/api/onedrive/correr', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        .then(function(){ toast('Pedido registado: a Entrada do OneDrive vai correr.'); }, function(e){ toast(e.message || 'Não foi possível pedir.'); })
        .then(function(){ bc.disabled = false; });
    });
    ac.appendChild(bc);
  } else if (r.ligacao === 'comprovativos' && !rtTerminada(r)){
    var pa = (RT.d.comprovativos || [])[0];
    if (pa && pa.estado === 'pendente'){
      var bx = el('button', 'btn', 'Cancelar o pedido');
      bx.type = 'button';
      bx.title = 'O pedido n.º ' + pa.id + ' ainda não arrancou';
      bx.addEventListener('click', function(){
        bx.disabled = true;
        apiGestao('/api/comprovativos/pedidos/' + pa.id, { method: 'DELETE' })
          .then(function(){ toast('Pedido cancelado.'); rtCarregar(); }, function(e){ toast(e.message || 'Não foi possível.'); bx.disabled = false; });
      });
      ac.appendChild(bx);
    } else if (!pa || pa.estado !== 'a_correr'){
      var be = el('button', 'btn', 'Escolher e correr');
      be.type = 'button';
      be.addEventListener('click', function(){ rtEscolherComprovativos(); });
      ac.appendChild(be);
    }
  } else if (ts2.length === 1 && !rtTerminada(r) && ts2[0].status !== 'em_curso'){
    var bt = el('button', 'btn', 'Correr agora');
    bt.type = 'button';
    bt.title = 'Põe a tarefa do Farol «em curso», que é o que arranca esta tarefa agendada';
    bt.addEventListener('click', function(){
      bt.disabled = true;
      apiGestao('/api/gestao/tarefas/' + ts2[0].id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'em_curso' }) })
        .then(function(){ toast('«' + ts2[0].title + '» está em curso.'); rtCarregar(); }, function(e){ toast(e.message || 'Não foi possível.'); bt.disabled = false; });
    });
    ac.appendChild(bt);
  }
  var sess = r.sessao_fixa || r.ultima_sessao;
  if (sess){
    var a = el('a', 'btn', r.sessao_fixa ? 'Abrir a conversa' : 'Abrir a última execução');
    a.href = rtSessao(sess); a.target = '_blank'; a.rel = 'noopener';
    ac.appendChild(a);
  }
  l.appendChild(ac);
  return l;
}

/* Comprovativos da Cupula a pedido (5 dez 2026): escolher os pagamentos e
   deixar um pedido; o despachante arranca a tarefa agendada no maximo numa
   hora. Nao cria tarefas na lista das Tarefas. */
function rtEur(v){
  if (v == null || v === '') return '';
  return Number(v).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}
function rtDia(iso){ return iso ? iso.split('-').reverse().join('/') : ''; }

function rtEscolherComprovativos(){
  var dlg = el('dialog', 'rt-dlg');
  var c = el('div', 'c');
  c.appendChild(el('h3', null, 'Comprovativos da Cúpula Arejada'));
  c.appendChild(el('p', null, 'Escolhe os pagamentos cujo comprovativo queres que o Claude vá buscar ao CA da Cúpula. Ele arranca no máximo numa hora e pede-te a Chave Multicanal na conversa.'));
  var lista = el('div', 'lista');
  lista.appendChild(el('div', 'rt-vazio', 'A ler os pagamentos…'));
  c.appendChild(lista);
  var nota = el('textarea');
  nota.placeholder = 'Outro comprovativo que não esteja na lista (entidade, valor, data)…';
  c.appendChild(nota);
  var bt = el('div', 'bt');
  var conta = el('span', null, '0 escolhidos');
  bt.appendChild(conta);
  var dir = el('div');
  var bC = el('button', 'btn', 'Cancelar'); bC.type = 'button';
  var bP = el('button', 'btn primary', 'Pedir ao Claude'); bP.type = 'button'; bP.style.marginLeft = '6px';
  dir.appendChild(bC); dir.appendChild(bP);
  bt.appendChild(dir);
  c.appendChild(bt);
  dlg.appendChild(c);
  document.body.appendChild(dlg);
  var fechar = function(){ try { dlg.close(); } catch (e) {} dlg.remove(); };
  bC.addEventListener('click', fechar);
  dlg.addEventListener('cancel', function(ev){ ev.preventDefault(); fechar(); });
  dlg.showModal();

  var caixas = [];
  var contar = function(){
    var n = caixas.filter(function(x){ return x.checked; }).length;
    conta.textContent = n + (n === 1 ? ' escolhido' : ' escolhidos') + (nota.value.trim() ? ' + outro' : '');
  };
  nota.addEventListener('input', contar);
  apiGestao('/api/comprovativos/candidatos').then(function(ps){
    clear(lista);
    if (!ps.length){ lista.appendChild(el('div', 'rt-vazio', 'Todos os pagamentos da Cúpula têm comprovativo. Podes descrever outro em baixo.')); return; }
    ps.forEach(function(p){
      var lb = el('label', 'it');
      var cb = el('input'); cb.type = 'checkbox'; cb.value = String(p.id);
      cb.addEventListener('change', contar);
      caixas.push(cb);
      lb.appendChild(cb);
      var tx = el('div');
      tx.appendChild(el('div', null, p.title));
      var sub = p.paid_on ? 'pago a ' + rtDia(p.paid_on) + (p.payment_method ? ' · ' + p.payment_method : '') : 'por dar por pago · prazo ' + rtDia(p.due_on);
      if (p.payee) sub += ' · ' + p.payee;
      tx.appendChild(el('small', null, sub + ' · n.º ' + p.id));
      lb.appendChild(tx);
      lb.appendChild(el('div', 'v', rtEur(p.paid_amount != null ? p.paid_amount : p.amount)));
      lista.appendChild(lb);
    });
  }, function(e){ clear(lista); lista.appendChild(el('div', 'rt-vazio', e.message || 'Não foi possível ler os pagamentos.')); });

  bP.addEventListener('click', function(){
    var ids = caixas.filter(function(x){ return x.checked; }).map(function(x){ return Number(x.value); });
    var n = nota.value.trim();
    if (!ids.length && !n){ toast('Escolhe pelo menos um pagamento.'); return; }
    bP.disabled = true;
    apiGestao('/api/comprovativos/pedidos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pagamentos: ids, nota: n }) })
      .then(function(){ toast('Pedido registado: o Claude arranca no máximo numa hora e pede-te a Chave Multicanal.'); fechar(); rtCarregar(); },
            function(e){ toast(e.message || 'Não foi possível pedir.'); bP.disabled = false; });
  });
}

function rtMontar(){
  if (document.getElementById('view-rotinas')) return;
  rtEstilo();
  if (window.TITLES) TITLES.rotinas = ['Tarefas do Claude', 'As tarefas agendadas no Claude: o que existe, quando corre e como correu'];
  if (window.MN_ORDEM) MN_ORDEM.rotinas = 47;
  var nav = document.getElementById('nav');
  if (nav && !nav.querySelector('[data-view="rotinas"]')){
    var b = el('button');
    b.dataset.view = 'rotinas';
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/><path d="M19 3.5v3h-3"/></svg>';
    b.appendChild(document.createTextNode(' Tarefas do Claude'));
    nav.appendChild(b);
  }
  var sec = el('section', 'view');
  sec.id = 'view-rotinas';
  var docs = document.getElementById('view-documentos');
  if (docs) docs.parentNode.insertBefore(sec, docs); else document.querySelector('main').appendChild(sec);
}

function rtLigar(){
  rtMontar();
  if (typeof window.show === 'function' && !window.show.rtEmbrulhado){
    var antes = window.show;
    var novo = function(v){
      var r = antes.apply(this, arguments);
      if (v === 'rotinas'){
        try { rtRender(); rtCarregar(); } catch (e) { console.error('[farol] rotinas', e); }
      }
      return r;
    };
    for (var k in antes) if (Object.prototype.hasOwnProperty.call(antes, k)) novo[k] = antes[k];
    novo.rtEmbrulhado = true;
    window.show = novo;
  }
  if (/^#rotinas/.test(location.hash)) setTimeout(function(){ show('rotinas'); }, 400);
}

(function rtEsperar(n){
  if (document.getElementById('nav') && typeof el === 'function' && typeof show === 'function'){
    try { rtLigar(); } catch (e) { console.error('[farol] rotinas', e); }
    return;
  }
  if (n < 60) setTimeout(function(){ rtEsperar(n + 1); }, 250);
})(0);
