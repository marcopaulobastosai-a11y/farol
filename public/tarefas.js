'use strict';
/* Farol - Tarefas (segunda versao).
 *
 * Aprendido com o TickTick, onde a casa viveu ate setembro de 2026:
 *   - listas inteligentes a esquerda (Hoje, Amanha, 7 dias, Atrasadas...),
 *     por pessoa, por projeto e por etiqueta;
 *   - uma barra de captura rapida que percebe «amanha 15h !alta #casa @Ana»;
 *   - clicar numa tarefa abre o detalhe ao lado, e tudo se edita no sitio:
 *     passos, subtarefas, datas, repeticao, lembretes, comentarios.
 *
 * Usa os globais do app.js ($, el, clear, toast, pill, parseDay, MESES,
 * apiGestao, G, loadGestao, pessoa, projeto, areaNome, docPorId, D).
 */

var TF = {
  tipo: 'tarefa',         // tarefa | lembrete | nota
  vista: 'hoje',          // hoje | amanha | semana | atrasadas | todas | semdata | espera | concluidas | naofarei | p:<id> | proj:<id> | tag:<nome>
  aberta: null,           // id da tarefa no detalhe
  detalhe: null,          // a tarefa completa (com comentarios e historico)
  historico: [], histFim: false, histVista: null,
  fechados: {},           // grupos recolhidos
  montado: false
};

var TF_PRIO = [['alta', 'Alta'], ['media', 'Média'], ['normal', 'Nenhuma'], ['baixa', 'Baixa']];
var TF_PRIO_ORD = { alta: 0, media: 1, normal: 2, baixa: 3 };
/* Os cinco estados de uma tarefa. Os tres primeiros sao o caminho normal; os
   dois ultimos fecham-na. A cruz na caixinha e o atalho para «Concluída». */
/* Tres coisas diferentes viviam na mesma lista: o que pede accao, o que so
   precisa de aparecer no dia e o que e memoria. Cada uma tem o seu separador. */
var TF_TIPOS = [
  ['tarefa', 'Tarefas', 'Pede uma acção tua'],
  ['pagamento', 'Pagamentos', 'Dinheiro a sair — com comprovativo no fim'],
  ['lembrete', 'Lembretes', 'Só precisa de aparecer no dia'],
  ['nota', 'Notas', 'Memória — sem ciclo de vida']
];
var TF_METODOS = ['transferência', 'débito direto', 'multibanco', 'mb way', 'cartão', 'numerário', 'cheque', 'outro'];
function tfEuros(v){
  if (v === null || v === undefined || v === '') return '';
  return Number(v).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
}
function tfPapel(t, papel){
  return (t.papeis || []).filter(function(x){ return x.papel === papel; }).map(function(x){ return x.id; });
}
function tfSemProva(t){
  return t.tipo === 'pagamento' && t.paid_on && !tfPapel(t, 'comprovativo').length && !tfPapel(t, 'recibo').length;
}
function tfTipo(t){ return (t && t.tipo) || 'tarefa'; }
/* O comprovativo ja chegou e cobre o valor, mas o pagamento ainda nao foi
   fechado: e o Marco que o fecha, depois de ver se ha algo a apontar. */
function tfPorFechar(t){
  return t.tipo === 'pagamento' && !t.paid_on && t.paid_amount != null && Number(t.paid_amount) > 0 &&
    (t.amount == null || Number(t.paid_amount) >= Number(t.amount) - 0.005);
}
/* A data da transferencia, tirada do comprovativo agarrado. */
function tfDataDoComprovativo(t){
  var ids = tfPapel(t, 'comprovativo');
  var docs = ((window.D && D.documents) || []).filter(function(d){ return ids.indexOf(d.id) >= 0 && d.issued_on; });
  return docs.length ? docs[0].issued_on : null;
}

var TF_ESTADOS = [['aberta', 'Por iniciar', ''], ['em_curso', 'Em execução', 'accent'], ['a_espera', 'À espera', 'warn']];
var TF_ESTADOS_FIM = [['concluida', 'Concluída', 'good'], ['cancelada', 'Não farei', '']];
function tfEstado(v){
  var todos = TF_ESTADOS.concat(TF_ESTADOS_FIM);
  for (var i = 0; i < todos.length; i++) if (todos[i][0] === v) return todos[i];
  return TF_ESTADOS[0];
}
var TF_DIAS_SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
var TF_RRULE_DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

var TF_CSS = [
  "#view-tarefas .tf{display:grid;grid-template-columns:210px minmax(0,1fr) 400px;gap:14px;align-items:start}",
  "#view-tarefas .tf.sem-detalhe{grid-template-columns:210px minmax(0,1fr)}",
  ".tf-side{position:sticky;top:140px;display:flex;flex-direction:column;gap:2px;max-height:calc(100vh - 150px);overflow:auto;padding-right:2px}",
  ".tf-side .tf-lbl{font-family:var(--mono);font-size:var(--fs-mono);letter-spacing:.07em;text-transform:uppercase;color:var(--faint);padding:12px 8px 4px}",
  ".tf-side button{display:flex;align-items:center;gap:8px;width:100%;text-align:left;padding:6px 8px;border-radius:7px;font-size:.8125rem;color:var(--ink-2);border:0;background:none;cursor:pointer}",
  ".tf-side button:hover{background:var(--surface-2)}",
  ".tf-side button.on{background:var(--accent-soft);color:var(--accent-ink);font-weight:500}",
  ".tf-side button .n{margin-left:auto;font-family:var(--mono);font-size:.6875rem;color:var(--faint)}",
  ".tf-side button.on .n{color:var(--accent-ink)}",
  ".tf-side button .n.bad{color:var(--bad)}",
  ".tf-side button i{width:8px;height:8px;border-radius:50%;flex:none}",
  ".tf-side svg{flex:none;opacity:.75}",
  ".tf-main{min-width:0}",
  ".tf-main > header{display:flex;align-items:baseline;gap:10px;margin-bottom:10px}",
  ".tf-main > header h3{font-size:1.1rem}",
  ".tf-main > header .mono{margin-left:auto}",
  ".tf-tipos{display:flex;gap:2px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:3px;width:fit-content;margin-bottom:12px}",
  ".tf-tipos button{padding:5px 12px;border-radius:6px;font-size:.8125rem;color:var(--muted);border:0;background:none;cursor:pointer;display:flex;gap:6px;align-items:center}",
  ".tf-tipos button.on{background:var(--surface);color:var(--ink);box-shadow:var(--shadow);font-weight:500}",
  ".tf-tipos button .n{font-family:var(--mono);font-size:.625rem;color:var(--faint)}",
  ".tf-add{position:relative;margin-bottom:12px}",
  ".tf-mais-campos{border:0;background:none;font:inherit;font-size:.75rem;color:var(--accent-ink);cursor:pointer;padding:2px 0;margin:6px 0 0 34px}",
  ".tf-mais-campos:hover{text-decoration:underline}",
  ".tf-add input{width:100%;font:inherit;font-size:.875rem;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:9px;padding:10px 12px 10px 34px}",
  ".tf-add input:focus{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);background:var(--surface)}",
  ".tf-add > svg{position:absolute;left:11px;top:12px;color:var(--faint)}",
  ".tf-prev{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;min-height:0}",
  ".tf-prev:empty{display:none}",
  ".tf-grp{margin-bottom:10px}",
  ".tf-grp > h4{display:flex;align-items:center;gap:8px;font-family:var(--mono);font-size:var(--fs-mono);letter-spacing:.07em;text-transform:uppercase;color:var(--muted);padding:6px 2px;cursor:pointer;user-select:none;font-weight:500}",
  ".tf-grp > h4 span{color:var(--faint)}",
  ".tf-grp > h4 svg{transition:transform .15s}",
  ".tf-grp.fechado > h4 svg{transform:rotate(-90deg)}",
  ".tf-grp.fechado > .tf-rows{display:none}",
  ".tf-grp.late > h4{color:var(--bad)}",
  ".tf-row{display:flex;align-items:flex-start;gap:9px;padding:8px 8px;border-radius:8px;border-top:1px solid var(--line-soft);cursor:pointer}",
  ".tf-rows .tf-row:first-child{border-top-color:transparent}",
  ".tf-row:hover{background:var(--surface-2)}",
  ".tf-row.sel{background:var(--accent-soft)}",
  ".tf-row.sub{margin-left:26px}",
  ".tf-row.done .tf-t{color:var(--faint);text-decoration:line-through}",
  ".tf-box{flex:none;width:17px;height:17px;margin-top:1px;border-radius:5px;border:1.6px solid var(--line-strong,#B9C6C7);background:var(--surface);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}",
  ".tf-box svg{opacity:0;stroke:#fff}",
  ".tf-box.alta{border-color:var(--bad)} .tf-box.media{border-color:var(--warn)} .tf-box.baixa{border-color:var(--accent)}",
  ".tf-box:hover svg{opacity:.35;stroke:var(--ink)}",
  ".tf-box.on{background:var(--accent);border-color:var(--accent)} .tf-box.on svg{opacity:1;stroke:#fff}",
  ".tf-box.x{background:var(--line);border-color:var(--line)}",
  ".tf-body{flex:1;min-width:0}",
  ".tf-t{display:block;font-size:.875rem;color:var(--ink);line-height:1.35;overflow-wrap:anywhere}",
  ".tf-m{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin-top:3px;font-size:.72rem;color:var(--muted)}",
  ".tf-m .dot{width:7px;height:7px;border-radius:50%;display:inline-block;margin-right:4px;vertical-align:0}",
  ".tf-m svg{vertical-align:-2px;margin-right:2px}",
  ".tf-est{font-family:var(--mono);font-size:.625rem;letter-spacing:.04em;text-transform:uppercase;padding:1px 7px;border-radius:99px;border:1px solid var(--line);background:var(--surface);color:var(--muted);cursor:pointer}",
  ".tf-est:hover{border-color:var(--accent);color:var(--accent-ink)}",
  ".tf-est.accent{background:var(--accent-soft);border-color:transparent;color:var(--accent-ink)}",
  ".tf-est.warn{background:var(--warn-soft);border-color:transparent;color:var(--warn)}",
  ".tf-est.good{background:var(--good-soft);border-color:transparent;color:var(--good)}",
  ".tf-tag{font-family:var(--mono);font-size:.625rem;padding:1px 6px;border-radius:99px;background:var(--surface-2);border:1px solid var(--line-soft);color:var(--muted)}",
  ".tf-val{flex:none;font-family:var(--mono);font-size:.8125rem;color:var(--ink);padding-top:1px;white-space:nowrap;font-variant-numeric:tabular-nums}",
  ".tf-row.done .tf-val{color:var(--faint)}",
  ".tf-r{flex:none;text-align:right;font-family:var(--mono);font-size:.6875rem;color:var(--muted);padding-top:2px;white-space:nowrap}",
  ".tf-r.bad{color:var(--bad)} .tf-r.warn{color:var(--warn)} .tf-r.acc{color:var(--accent-ink)}",
  ".tf-mais{margin:8px auto 0;display:block}",
  ".tf-det{position:sticky;top:140px;max-height:calc(100vh - 150px);overflow:auto}",
  ".tf-det .tf-top{display:flex;align-items:center;gap:8px;padding-bottom:10px;border-bottom:1px solid var(--line-soft);margin-bottom:10px}",
  /* A barra do estado (1 nov 2026): por iniciar, em execucao, concluida. */
  ".tf-estbar{display:flex;border:1px solid var(--line);border-radius:9px;overflow:hidden;margin:0 0 12px}",
  ".tf-estbar button{flex:1;min-width:0;border:0;border-right:1px solid var(--line);background:none;padding:7px 6px;font:inherit;font-size:.78rem;color:var(--muted);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".tf-estbar button:last-child{border-right:0}",
  ".tf-estbar button:hover{background:var(--surface-2)}",
  ".tf-estbar button.on{background:var(--accent-soft);color:var(--accent-ink);font-weight:600}",
  ".tf-estbar button.on.fim{background:var(--good-soft);color:var(--good)}",
  ".tf-estbar-nota{font-size:.72rem;color:var(--muted);margin:-8px 0 10px}",
  ".tf-det .tf-top .tf-sp{flex:1}",
  ".tf-chipbtn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--surface);border-radius:7px;padding:4px 9px;font:inherit;font-size:.75rem;color:var(--ink-2);cursor:pointer}",
  ".tf-chipbtn:hover{border-color:var(--accent)}",
  ".tf-chipbtn.bad{color:var(--bad)} .tf-chipbtn.warn{color:var(--warn)}",
  ".tf-ico{border:0;background:none;padding:4px;border-radius:6px;color:var(--muted);cursor:pointer;display:inline-flex}",
  ".tf-ico:hover{background:var(--surface-2);color:var(--ink)}",
  ".tf-titulo{width:100%;font:inherit;font-family:var(--serif);font-size:1.25rem;line-height:1.3;color:var(--ink);border:0;background:none;resize:none;padding:2px 0;overflow:hidden}",
  ".tf-titulo:focus,.tf-notas:focus{outline:0}",
  ".tf-notas{width:100%;font:inherit;font-size:.8125rem;line-height:1.55;color:var(--ink-2);border:0;background:none;resize:none;padding:4px 0;min-height:2.4em;white-space:pre-wrap}",
  ".tf-sec{margin-top:14px}",
  ".tf-junta{display:flex;flex-direction:column;gap:4px;font-size:.8125rem}",
  ".tf-junta > div{display:grid;grid-template-columns:minmax(0,1fr) 92px;gap:8px;align-items:center;padding:4px 0;border-bottom:1px dashed var(--line-soft)}",
  ".tf-junta small{display:block;color:var(--muted);font-size:.72rem}",
  ".tf-junta input{font:inherit;font-size:.8125rem;text-align:right;background:var(--surface-2);border:1px solid var(--line);border-radius:7px;padding:4px 7px;width:100%}",
  ".tf-junta .tot{border-bottom:0;font-weight:600}",
  ".tf-junta .tot b{text-align:right;font-family:var(--mono);font-weight:500}",
  ".tf-junta p{color:var(--muted);font-size:.75rem;margin:0}",
  ".tf-sec > .tf-lbl{font-family:var(--mono);font-size:var(--fs-mono);letter-spacing:.07em;text-transform:uppercase;color:var(--faint);margin-bottom:6px;display:flex;gap:6px;align-items:center}",
  ".tf-it{display:flex;align-items:center;gap:8px;padding:3px 0}",
  ".tf-it input[type=text]{flex:1;min-width:0;font:inherit;font-size:.8125rem;border:0;background:none;color:var(--ink);padding:3px 0}",
  ".tf-it input[type=text]:focus{outline:0;border-bottom:1px solid var(--accent)}",
  ".tf-it.done input[type=text]{color:var(--faint);text-decoration:line-through}",
  ".tf-it .tf-ico{opacity:0} .tf-it:hover .tf-ico{opacity:1}",
  ".tf-it .tf-pdoc{flex:none;max-width:46%;display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line);background:var(--surface-2);border-radius:6px;padding:2px 7px;font:inherit;font-size:.68rem;color:var(--ink-2);cursor:pointer;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".tf-it .tf-pdoc svg{flex:none}",
  ".tf-it .tf-pdoc:hover{border-color:var(--accent);color:var(--accent-ink)}",
  ".tf-it .tf-pclip{flex:none;border:0;background:none;padding:2px;cursor:pointer;color:var(--faint);display:flex}",
  ".tf-it .tf-pclip:hover{color:var(--accent)} .tf-it .tf-pclip.vazio{opacity:0} .tf-it:hover .tf-pclip.vazio{opacity:1}",
  ".tf-novo{width:100%;font:inherit;font-size:.8125rem;border:0;border-bottom:1px dashed var(--line);background:none;color:var(--ink);padding:5px 0 5px 25px}",
  ".tf-novo:focus{outline:0;border-bottom-color:var(--accent)}",
  ".tf-grid{display:grid;grid-template-columns:110px minmax(0,1fr);gap:6px 10px;align-items:center;font-size:.8125rem}",
  ".tf-grid > span{color:var(--muted);font-size:.75rem}",
  ".tf-grid select,.tf-grid input[type=text],.tf-pop select,.tf-pop input{font:inherit;font-size:.8125rem;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:7px;padding:5px 8px;width:100%;min-width:0}",
  ".tf-chips{display:flex;flex-wrap:wrap;gap:5px}",
  ".tf-chips .chip{cursor:pointer;font-size:.72rem}",
  ".tf-chips .chip[aria-pressed=false]{opacity:.4}",
  ".tf-com{padding:7px 0;border-top:1px solid var(--line-soft);font-size:.8125rem;white-space:pre-wrap;color:var(--ink-2)}",
  ".tf-com small{display:block;font-family:var(--mono);font-size:.625rem;color:var(--faint);margin-bottom:2px}",
  ".tf-hist{font-family:var(--mono);font-size:.6875rem;color:var(--muted);display:flex;flex-wrap:wrap;gap:4px}",
  ".tf-hist-link{cursor:pointer}.tf-hist-link:hover,.tf-hist-link:focus-visible{text-decoration:underline;filter:brightness(.95);outline:none}",
  ".tf-hist-volta{background:none;border:0;padding:0;color:var(--accent,#2563eb);cursor:pointer;font:inherit;font-size:.8125rem}.tf-hist-volta:hover{text-decoration:underline}",
  ".tf-vazio{padding:3rem 1rem;text-align:center;color:var(--muted);font-size:.875rem}",
  ".tf-pop{position:fixed;z-index:60;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 50px -18px rgba(15,40,40,.5);padding:12px;width:300px;max-width:calc(100vw - 24px)}",
  ".tf-pop .tf-rapidos{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:10px}",
  ".tf-pop .tf-rapidos button{border:1px solid var(--line);background:var(--surface-2);border-radius:7px;padding:6px 2px;font:inherit;font-size:.7rem;color:var(--ink-2);cursor:pointer}",
  ".tf-pop .tf-rapidos button:hover{border-color:var(--accent);color:var(--accent-ink)}",
  ".tf-pop label{display:block;font-size:.72rem;color:var(--muted);margin:8px 0 3px}",
  ".tf-pop .tf-linha{display:flex;gap:6px;align-items:center}",
  ".tf-pop .tf-dias{display:flex;gap:3px;flex-wrap:wrap}",
  ".tf-pop .tf-dias button{width:30px;height:26px;border:1px solid var(--line);border-radius:6px;background:var(--surface);font:inherit;font-size:.68rem;cursor:pointer;color:var(--ink-2)}",
  ".tf-pop .tf-dias button.on{background:var(--accent);border-color:var(--accent);color:#fff}",
  ".tf-pop .tf-acoes{display:flex;justify-content:flex-end;gap:6px;margin-top:12px}",
  ".tf-menu{position:fixed;z-index:60;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:0 18px 50px -18px rgba(15,40,40,.5);padding:4px;min-width:170px}",
  ".tf-menu button{display:flex;gap:8px;align-items:center;width:100%;text-align:left;border:0;background:none;padding:7px 10px;border-radius:6px;font:inherit;font-size:.8125rem;color:var(--ink-2);cursor:pointer}",
  ".tf-menu button:hover{background:var(--surface-2)}",
  ".tf-menu button.danger{color:var(--bad)}",
  ".tf-fechar{display:none}",
  "@media (max-width:1180px){#view-tarefas .tf,#view-tarefas .tf.sem-detalhe{grid-template-columns:190px minmax(0,1fr)}",
  "  .tf-det{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);max-height:none;z-index:50;border-radius:0;box-shadow:-20px 0 60px -30px rgba(0,0,0,.5)}",
  "  .tf-fechar{display:inline-flex}}",
  "@media (max-width:760px){#view-tarefas .tf,#view-tarefas .tf.sem-detalhe{grid-template-columns:minmax(0,1fr)}",
  "  .tf-side{position:static;flex-direction:row;overflow-x:auto;max-height:none;gap:4px;padding-bottom:4px}",
  "  .tf-side .tf-lbl{display:none} .tf-side button{width:auto;white-space:nowrap;border:1px solid var(--line)}}"
].join('\n');

/* ------------------------------------------------------------------ *
 * utilitarios
 * ------------------------------------------------------------------ */

function tfHoje(){ var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function tfISO(dt){ return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
function tfMais(dt, n){ return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n); }
function tfNorm(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
function tfFechada(t){ return t.status === 'concluida' || t.status === 'cancelada'; }
function tfSvg(d, w){
  return '<svg width="' + (w || 14) + '" height="' + (w || 14) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
}
var TF_I = {
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  amanha: '<path d="M4 17h16"/><path d="M7 17a5 5 0 0 1 10 0"/><path d="M12 5v4M5.6 8.6l2 2M18.4 8.6l-2 2"/>',
  semana: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  atraso: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  todas: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h1M4 12h1M4 18h1"/>',
  semdata: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17"/><path d="M9 14l6 4M15 14l-6 4"/>',
  curso: '<circle cx="12" cy="12" r="9"/><path d="M12 12l0-5"/><path d="M12 12l3.5 3.5"/>',
  espera: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9"/>',
  feito: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  nao: '<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>',
  rep: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  com: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  bandeira: '<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
  pontos: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  seta: '<path d="M6 9l6 6 6-6"/>',
  proj: '<path d="M4 6h16M4 12h10M4 18h6"/>',
  euro: '<path d="M18 6a7 7 0 1 0 0 12"/><path d="M4 10h9M4 14h9"/>',
  papel: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
  check: '<path d="M5 13l4 4L19 7"/>'
};
function tfIcone(nome, w){ var s = el('span'); s.innerHTML = tfSvg(TF_I[nome], w); s.style.display = 'inline-flex'; return s; }

function tfDataTxt(isoD, hora){
  if (!isoD) return '';
  var d = parseDay(isoD), h = tfHoje();
  var dif = Math.round((d - h) / 86400000);
  var txt;
  if (dif === 0) txt = 'Hoje';
  else if (dif === 1) txt = 'Amanhã';
  else if (dif === -1) txt = 'Ontem';
  else if (dif > 1 && dif < 7) txt = TF_DIAS_SEM[d.getDay()].replace(/^./, function(c){ return c.toUpperCase(); });
  else txt = d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3) + (d.getFullYear() !== h.getFullYear() ? ' ' + d.getFullYear() : '');
  return txt + (hora ? ', ' + hora : '');
}
function tfNivelData(t){
  if (!t.due_on || tfFechada(t)) return '';
  var d = parseDay(t.due_on), h = tfHoje();
  if (d < h) return 'bad';
  if (d.getTime() === h.getTime()) return 'acc';
  return '';
}

function tfLembreteTxt(min, dia){
  if (min === 0) return dia ? 'no próprio dia, 00:00' : 'na hora';
  if (dia){
    // relativo a meia-noite do dia do prazo
    var dias = Math.floor(-min / 1440 + 1), resto = ((min % 1440) + 1440) % 1440;
    if (min > 0 && min < 1440) return 'no dia às ' + String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
    var hh = String(Math.floor(resto / 60)).padStart(2, '0') + ':' + String(resto % 60).padStart(2, '0');
    if (min < 0) return (dias === 1 ? 'na véspera' : dias + ' dias antes') + ' às ' + hh;
  }
  var a = Math.abs(min);
  var u = a % 1440 === 0 ? [a / 1440, 'dia'] : (a % 60 === 0 ? [a / 60, 'hora'] : [a, 'minuto']);
  return u[0] + ' ' + u[1] + (u[0] > 1 ? 's' : '') + (min < 0 ? ' antes' : ' depois');
}

/* ------------------------------------------------------------------ *
 * captura rapida
 * ------------------------------------------------------------------ */

function tfProximoDiaSemana(n){
  var h = tfHoje(), d = (n - h.getDay() + 7) % 7 || 7;
  return tfMais(h, d);
}

function tfPerceber(texto){
  var r = { title: texto, tipo: null, amount: null, due_on: null, due_time: null, priority: null, owner_id: null, subjects: [],
            context_id: null, project_id: null, tags: [], repeat_rule: null, sinais: [] };
  var s = ' ' + texto + ' ';
  function tira(re, fn){
    s = s.replace(re, function(){ var v = fn.apply(null, arguments); return v === false ? arguments[0] : ' '; });
  }
  var h = tfHoje();

  tira(/\s!(lembrete|nota|tarefa|pagamento)(?=\s)/i, function(_, p){
    r.tipo = tfNorm(p);
    r.sinais.push([r.tipo === 'nota' ? 'lista' : (r.tipo === 'lembrete' ? 'sino' : (r.tipo === 'pagamento' ? 'euro' : 'todas')), r.tipo]);
  });
  /* «1250€», «€1.250,00» ou «1250 eur»: o valor tira-se do texto e a linha
     passa a pagamento sem ser preciso dize-lo. */
  tira(/\s(?:€\s?([\d.]+(?:,\d{1,2})?)|([\d.]+(?:,\d{1,2})?)\s?(?:€|eur(?:os)?))(?=\s)/i, function(_, a, b){
    r.amount = (a || b);
    if (!r.tipo) r.tipo = 'pagamento';
    r.sinais.push(['euro', r.amount.replace('.', '') + ' €']);
  });
  tira(/\s!(alta|m[eé]dia|baixa|[123])(?=\s)/i, function(_, p){
    p = tfNorm(p); r.priority = { alta: 'alta', media: 'media', baixa: 'baixa', '1': 'alta', '2': 'media', '3': 'baixa' }[p];
    r.sinais.push(['bandeira', 'prioridade ' + p]);
  });
  tira(/\stodos os dias(?=\s)/i, function(){ r.repeat_rule = 'FREQ=DAILY'; r.sinais.push(['rep', 'todos os dias']); });
  tira(/\sdias [uú]teis(?=\s)/i, function(){ r.repeat_rule = 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'; r.sinais.push(['rep', 'dias úteis']); });
  tira(/\stodas as semanas(?=\s)/i, function(){ r.repeat_rule = 'FREQ=WEEKLY'; r.sinais.push(['rep', 'todas as semanas']); });
  tira(/\stodos os anos(?=\s)/i, function(){ r.repeat_rule = 'FREQ=YEARLY'; r.sinais.push(['rep', 'todos os anos']); });
  tira(/\stodo o dia (\d{1,2})(?=\s)/i, function(_, d){
    r.repeat_rule = 'FREQ=MONTHLY;BYMONTHDAY=' + (+d); r.sinais.push(['rep', 'todos os meses, dia ' + d]);
    var alvo = new Date(h.getFullYear(), h.getMonth(), +d); if (alvo < h) alvo = new Date(h.getFullYear(), h.getMonth() + 1, +d);
    r.due_on = tfISO(alvo);
  });
  tira(/\stodos os meses(?=\s)/i, function(){ r.repeat_rule = 'FREQ=MONTHLY'; r.sinais.push(['rep', 'todos os meses']); });

  tira(/\s(hoje)(?=\s)/i, function(){ r.due_on = tfISO(h); });
  tira(/\sdepois de amanh[aã](?=\s)/i, function(){ r.due_on = tfISO(tfMais(h, 2)); });
  tira(/\samanh[aã](?=\s)/i, function(){ r.due_on = tfISO(tfMais(h, 1)); });
  tira(/\spr[oó]xima semana(?=\s)/i, function(){ r.due_on = tfISO(tfProximoDiaSemana(1)); });
  tira(/\s(?:na |no |pr[oó]xim[ao] )?(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)(?:-feira)?(?=\s)/i, function(_, d){
    var n = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].indexOf(tfNorm(d));
    r.due_on = tfISO(tfProximoDiaSemana(n));
  });
  tira(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/, function(_, d, m, a){
    var ano = a ? (a.length === 2 ? 2000 + (+a) : +a) : h.getFullYear();
    var alvo = new Date(ano, +m - 1, +d);
    if (!a && alvo < h) alvo = new Date(ano + 1, +m - 1, +d);
    if (isNaN(alvo)) return false;
    r.due_on = tfISO(alvo);
  });
  tira(/\sdia (\d{1,2})(?=\s)/i, function(_, d){
    var alvo = new Date(h.getFullYear(), h.getMonth(), +d); if (alvo < h) alvo = new Date(h.getFullYear(), h.getMonth() + 1, +d);
    r.due_on = tfISO(alvo);
  });
  tira(/\s(?:[àa]s? )?(\d{1,2})(?:h(\d{2})?|:(\d{2}))(?=\s)/i, function(_, hh, m1, m2){
    if (+hh > 23) return false;
    r.due_time = String(+hh).padStart(2, '0') + ':' + (m1 || m2 || '00');
    if (!r.due_on) r.due_on = tfISO(h);
  });

  tira(/\s@([^\s#!@]+)/g, function(_, nome){
    var n = tfNorm(nome), p = (G.people || []).filter(function(x){ return tfNorm(x.name).indexOf(n) === 0 || tfNorm(x.name).replace(/\s+/g, '').indexOf(n) === 0; })[0];
    if (!p) return false;
    if (!r.owner_id && p.can_own_tasks) r.owner_id = p.id; else if (r.subjects.indexOf(p.id) < 0) r.subjects.push(p.id);
  });
  tira(/\s#([^\s#!@]+)/g, function(_, nome){
    var n = tfNorm(nome).replace(/[-_]/g, ' ');
    var cs = G.contextos || [], ps = G.projects || [];
    // primeiro o que bate certo por inteiro, depois o que comeca assim
    var c = cs.filter(function(x){ return x.slug === n.replace(/\s+/g, '-') || tfNorm(x.name) === n; })[0];
    var pr = c ? null : (ps.filter(function(x){ return tfNorm(x.name) === n; })[0] ||
                         ps.filter(function(x){ return tfNorm(x.name).indexOf(n) === 0; })[0]);
    if (!c && !pr) c = cs.filter(function(x){ return tfNorm(x.name).indexOf(n) === 0; })[0];
    if (pr && !r.project_id){ r.project_id = pr.id; if (!r.context_id) r.context_id = pr.context_id; return; }
    if (c && !r.context_id){ r.context_id = c.id; return; }
    r.tags.push(tfNorm(nome));
  });

  r.title = s.replace(/\s+/g, ' ').trim();
  if (r.due_on) r.sinais.unshift(['semana', tfDataTxt(r.due_on, r.due_time)]);
  if (r.owner_id) r.sinais.push(['todas', pessoa(r.owner_id).name]);
  r.subjects.forEach(function(id){ r.sinais.push(['todas', 'por causa de ' + pessoa(id).name]); });
  if (r.project_id) r.sinais.push(['proj', projeto(r.project_id).name]);
  else if (r.context_id) r.sinais.push(['proj', areaNome(r.context_id)]);
  r.tags.forEach(function(tg){ r.sinais.push(['tag', tg]); });
  return r;
}

function tfContextoPorOmissao(){
  var cs = (G.contextos || []).filter(function(c){ return !c.parent_id && c.active; });
  var f = cs.filter(function(c){ return c.slug === 'familia'; })[0];
  return (f || cs[0] || {}).id || null;
}

function tfCriarRapido(input){
  var txt = input.value.trim();
  if (!txt) return;
  var r = tfPerceber(txt);
  if (!r.title) { toast('Falta dizer o que é para fazer.'); return; }
  var v = TF.vista, base = {};
  // o que a lista aberta ja diz sobre a tarefa
  if (v === 'hoje' && !r.due_on) base.due_on = tfISO(tfHoje());
  if (v === 'amanha' && !r.due_on) base.due_on = tfISO(tfMais(tfHoje(), 1));
  if (v === 'espera') base.status = 'a_espera';
  if (v === 'execucao') base.status = 'em_curso';
  if (v.indexOf('p:') === 0 && !r.owner_id){
    var p = pessoa(Number(v.slice(2)));
    if (p && p.can_own_tasks) base.owner_id = p.id; else if (p) base.subjects = [p.id];
  }
  if (v.indexOf('proj:') === 0 && !r.project_id){
    var pr = projeto(Number(v.slice(5)));
    /* Num programa a captura rapida so herda a area: a tarefa tem de escolher
       um projeto, e o servidor recusa-a se ficar pendurada no programa. */
    if (pr && pr.tipo !== 'programa'){ base.project_id = pr.id; base.context_id = pr.context_id; }
    else if (pr){ base.context_id = pr.context_id; }
  }
  if (v.indexOf('tag:') === 0) r.tags.push(v.slice(4));
  var dados = {
    tipo: r.tipo || TF.tipo,
    amount: r.amount,
    title: r.title,
    due_on: r.due_on || base.due_on || null,
    due_time: r.due_time,
    priority: r.priority || 'normal',
    owner_id: r.owner_id || base.owner_id || null,
    subjects: r.subjects.length ? r.subjects : (base.subjects || []),
    project_id: r.project_id || base.project_id || null,
    context_id: r.context_id || base.context_id || tfContextoPorOmissao(),
    tags: r.tags,
    repeat_rule: r.repeat_rule,
    status: base.status || 'aberta',
    reminders: r.due_time ? [{ min: 0 }] : []
  };
  input.disabled = true;
  apiGestao('/api/gestao/tarefas', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados)
  }).then(function(d){
    G = d; input.value = ''; tfPrevisao('');
    renderGestao();
    toast('Tarefa adicionada.');
  }).catch(function(e){ toast(e.message || 'Não deu para gravar.'); })
    .then(function(){ input.disabled = false; input.focus(); });
}

function tfPrevisao(txt){
  var box = $('tfPrev');
  if (!box) return;
  clear(box);
  if (!txt.trim()) return;
  tfPerceber(txt).sinais.forEach(function(s){
    var c = el('span', 'pill accent');
    c.appendChild(tfIcone(s[0], 11));
    c.appendChild(document.createTextNode(' ' + s[1]));
    box.appendChild(c);
  });
}

/* ------------------------------------------------------------------ *
 * listas
 * ------------------------------------------------------------------ */

function tfAbertas(){
  return (G.tasks || []).filter(function(t){ return !tfFechada(t) && tfTipo(t) === TF.tipo; });
}

function tfFiltro(v){
  var h = tfISO(tfHoje()), am = tfISO(tfMais(tfHoje(), 1)), sem = tfISO(tfMais(tfHoje(), 7));
  if (v === 'hoje') return function(t){ return t.due_on && t.due_on <= h; };
  if (v === 'amanha') return function(t){ return t.due_on === am; };
  if (v === 'semana') return function(t){ return t.due_on && t.due_on <= sem; };
  if (v === 'atrasadas') return function(t){ return t.due_on && t.due_on < h; };
  if (v === 'semdata') return function(t){ return !t.due_on; };
  if (v === 'espera') return function(t){ return t.status === 'a_espera'; };
  if (v === 'execucao') return function(t){ return t.status === 'em_curso'; };
  if (v === 'rever') return function(t){ return t.due_on && t.due_on <= h; };
  if (v === 'mes') return function(t){ return t.due_on && t.due_on <= h.slice(0, 8) + '31'; };
  if (v.indexOf('p:') === 0){
    var id = Number(v.slice(2));
    return function(t){ return t.owner_id === id || (t.subjects || []).indexOf(id) >= 0; };
  }
  if (v.indexOf('proj:') === 0){
    var pid = Number(v.slice(5));
    /* Carregar no nome de um programa traz o que esta nos projetos dele: e
       isso que a pessoa quer dizer. O programa nao tem tarefas proprias. */
    var alvo = tfAlvosDoProjeto(pid);
    return function(t){ return alvo.indexOf(t.project_id) >= 0; };
  }
  if (v.indexOf('tag:') === 0){ var tg = v.slice(4); return function(t){ return (t.tags || []).indexOf(tg) >= 0; }; }
  return function(){ return true; };
}

function tfTituloVista(v){
  var M = { hoje: 'Hoje', amanha: 'Amanhã', semana: 'Próximos 7 dias', atrasadas: 'Atrasadas', todas: 'Por fazer',
            execucao: 'Em execução', semdata: 'Sem data', espera: 'À espera',
            concluidas: 'Concluídas', naofarei: 'Não farei', rever: 'Para rever' };
  if (TF.tipo === 'pagamento'){
    if (v === 'todas') return 'A pagar';
    if (v === 'atrasadas') return 'Em atraso';
    if (v === 'mes') return 'Este mês';
    if (v === 'semprova') return 'Sem comprovativo';
    if (v === 'concluidas') return 'Pagos';
  }
  if (TF.tipo === 'lembrete'){
    if (v === 'todas') return 'Lembretes';
    if (v === 'concluidas') return 'Já vistos';
  }
  if (TF.tipo === 'nota'){
    if (v === 'todas') return 'Notas';
    if (v === 'rever') return 'Para rever';
    if (v === 'semdata') return 'Sem data de revisão';
    if (v === 'concluidas') return 'Arquivadas';
  }
  if (M[v]) return M[v];
  if (v.indexOf('p:') === 0){ var p = pessoa(Number(v.slice(2))); return p ? p.name : 'Pessoa'; }
  if (v.indexOf('proj:') === 0){ var pr = projeto(Number(v.slice(5))); return pr ? pr.name : 'Projeto'; }
  if (v.indexOf('tag:') === 0) return '#' + v.slice(4);
  return 'Tarefas';
}

function tfOrdenar(a, b){
  var da = a.due_on || '9999', db = b.due_on || '9999';
  if (da !== db) return da < db ? -1 : 1;
  var ha = a.due_time || '', hb = b.due_time || '';
  if (ha !== hb) return ha < hb ? -1 : 1;
  var pa = TF_PRIO_ORD[a.priority] || 2, pb = TF_PRIO_ORD[b.priority] || 2;
  if (pa !== pb) return pa - pb;
  return (a.sort_order || 0) - (b.sort_order || 0);
}

/* Os grupos por prazo sao os mesmos do Hoje e dos ecras das areas - a mesma
   funcao, o hjPeriodos, para nao haver tres maneiras de arrumar as mesmas
   tarefas. O que passa do mes corrente junta-se todo em «Mais tarde». */
function tfBalde(t){
  if (!t.due_on) return 'semdata';
  if (typeof hjPeriodos === 'function'){
    var p = TF_QUANDO(t.due_on);
    if (p.ordem >= 10) return 'depois';
    return p.k === 'atraso' ? 'atrasadas' : p.k;
  }
  /* Sem o Hoje carregado, o que havia antes. */
  var h = tfISO(tfHoje());
  if (t.due_on < h) return 'atrasadas';
  if (t.due_on === h) return 'hoje';
  if (t.due_on === tfISO(tfMais(tfHoje(), 1))) return 'amanha';
  if (t.due_on <= tfISO(tfMais(tfHoje(), 7))) return 'semana';
  return 'depois';
}
/* O hjPeriodos calcula os limites da semana e do mes uma vez; aqui guarda-se
   essa funcao e refaz-se quando o dia muda. */
var TF_QUANDO = (function(){
  var dia = null, f = null;
  return function(iso){
    var hoje = tfISO(tfHoje());
    if (dia !== hoje){ dia = hoje; f = hjPeriodos(); }
    return f(iso);
  };
})();
var TF_BALDES = [['atrasadas', 'Em atraso'], ['hoje', 'Hoje'], ['amanha', 'Amanhã'],
                 ['semana', 'Esta semana'], ['proxima', 'Próxima semana'], ['mes', 'Este mês'],
                 ['depois', 'Mais tarde'], ['semdata', 'Sem data']];
var TF_BALDES_LEMBRETE = [['atrasadas', 'Já passaram'], ['hoje', 'Hoje'], ['amanha', 'Amanhã'],
                          ['semana', 'Esta semana'], ['proxima', 'Próxima semana'], ['mes', 'Este mês'],
                          ['depois', 'Mais tarde'], ['semdata', 'Sem data']];
var TF_BALDES_NOTA = [['atrasadas', 'Para rever'], ['hoje', 'Para rever hoje'], ['amanha', 'Amanhã'],
                      ['semana', 'A rever esta semana'], ['proxima', 'A rever na próxima semana'],
                      ['mes', 'A rever este mês'], ['depois', 'A rever mais tarde'],
                      ['semdata', 'Sem data de revisão']];
/* «Mais tarde» comeca recolhido: e o que nao e para agora. */
var TF_FECHADO_INICIO = { depois: true };

function tfGrupos(lista, v){
  if (v.indexOf('proj:') === 0){
    var secs = {}, ordem = [];
    lista.forEach(function(t){
      var s = t.section || 'Sem secção';
      if (!secs[s]){ secs[s] = []; ordem.push(s); }
      secs[s].push(t);
    });
    ordem.sort(function(a, b){ return a === 'Sem secção' ? 1 : (b === 'Sem secção' ? -1 : a.localeCompare(b, 'pt')); });
    return ordem.map(function(s){ return [s, s, secs[s]]; });
  }
  var baldes = TF.tipo === 'nota' ? TF_BALDES_NOTA : (TF.tipo === 'lembrete' ? TF_BALDES_LEMBRETE : TF_BALDES);
  return baldes.map(function(b){
    return [b[0], b[1], lista.filter(function(t){ return tfBalde(t) === b[0]; })];
  }).filter(function(g){ return g[2].length; });
}

/* ------------------------------------------------------------------ *
 * desenho
 * ------------------------------------------------------------------ */

function tfMontar(){
  if (TF.montado || !$('tf')) return;
  TF.montado = true;
  var st = document.createElement('style');
  st.textContent = TF_CSS;
  document.head.appendChild(st);

  var raiz = $('tf');
  raiz.className = 'tf sem-detalhe';
  var side = el('nav', 'tf-side'); side.id = 'tfSide';
  var main = el('div', 'card tf-main');
  var head = el('header');
  var h3 = el('h3'); h3.id = 'tfTitulo';
  var n = el('span', 'mono'); n.id = 'tfConta';
  head.appendChild(h3); head.appendChild(n);
  main.appendChild(head);

  var tipos = el('div', 'tf-tipos'); tipos.id = 'tfTipos';
  main.appendChild(tipos);

  var add = el('div', 'tf-add');
  add.innerHTML = tfSvg(TF_I.mais, 15);
  var inp = el('input'); inp.type = 'text'; inp.id = 'tfNova';
  inp.placeholder = 'Adicionar tarefa — ex.: pagar IMI amanhã 15h !alta #casa @Ana';
  inp.setAttribute('autocomplete', 'off');
  inp.addEventListener('input', function(){ tfPrevisao(inp.value); });
  inp.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); tfCriarRapido(inp); } });
  add.appendChild(inp);
  /* Uma linha chega para a maior parte. Para o resto - o local, quem vai por
     causa disto, o lembrete, um papel agarrado - a janela completa, levando o
     que ja se escreveu aqui. */
  var mais = el('button', 'tf-mais-campos', 'com todos os campos…');
  mais.type = 'button';
  mais.addEventListener('click', function(){
    if (typeof nvJanela !== 'function') return;
    var lido = inp.value.trim() ? tfPerceber(inp.value.trim()) : null;
    nvJanela(TF.tipo || 'tarefa', null, {
      title: lido ? lido.title : '',
      due_on: (lido && lido.due_on) || null,
      context_id: (lido && lido.context_id) || null,
      owner_id: (lido && lido.owner_id) || null
    });
  });
  add.appendChild(mais);
  var prev = el('div', 'tf-prev'); prev.id = 'tfPrev';
  add.appendChild(prev);
  main.appendChild(add);

  var lista = el('div'); lista.id = 'tfLista';
  main.appendChild(lista);

  var det = el('div', 'card tf-det'); det.id = 'tfDet'; det.hidden = true;
  raiz.appendChild(side); raiz.appendChild(main); raiz.appendChild(det);

  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape'){ tfFecharPop(); }
  });
  document.addEventListener('mousedown', function(e){
    var p = document.querySelector('.tf-pop, .tf-menu');
    if (p && !p.contains(e.target) && !e.target.closest('[data-tfpop]')) tfFecharPop();
  });
  tfAvisos();
}

function tfSideBtn(box, chave, icone, texto, n, extra){
  var b = el('button', TF.vista === chave ? 'on' : '');
  b.type = 'button';
  if (icone) b.appendChild(tfIcone(icone));
  if (extra) b.appendChild(extra);
  b.appendChild(document.createTextNode(texto));
  if (n !== null && n !== undefined){
    var c = el('span', 'n' + (chave === 'atrasadas' && n ? ' bad' : ''), n ? String(n) : '');
    b.appendChild(c);
  }
  b.addEventListener('click', function(){ tfIr(chave); });
  box.appendChild(b);
  return b;
}

/* Os projetos cujas tarefas contam para uma chave proj:<id>. Num projeto e
   ele proprio; num programa sao os projetos dele, que e onde o trabalho vive. */
function tfAlvosDoProjeto(id){
  var pr = projeto(id);
  if (pr && pr.tipo === 'programa'){
    return (G.projects || []).filter(function(f){ return f.parent_id === id; })
      .map(function(f){ return f.id; });
  }
  return [id];
}

function tfRenderTipos(){
  var box = $('tfTipos');
  if (!box) return;
  clear(box);
  var abertas = (G.tasks || []).filter(function(t){ return !tfFechada(t) && !t.parent_id; });
  TF_TIPOS.forEach(function(tp){
    var b = el('button', TF.tipo === tp[0] ? 'on' : '');
    b.type = 'button';
    b.title = tp[2];
    b.appendChild(document.createTextNode(tp[1]));
    var n = abertas.filter(function(t){ return tfTipo(t) === tp[0]; }).length;
    if (n) b.appendChild(el('span', 'n', String(n)));
    b.addEventListener('click', function(){
      if (TF.tipo === tp[0]) return;
      TF.tipo = tp[0];
      TF.aberta = null; TF.detalhe = null;
      var d = $('tfDet'); if (d){ d.hidden = true; clear(d); }
      $('tf').classList.add('sem-detalhe');
      /* Cada tipo tem a sua lista de entrada: as tarefas comecam no Hoje, os
         lembretes e as notas nao fazem sentido filtrados por atraso. */
      TF.vista = tp[0] === 'tarefa' ? 'hoje' : 'todas';
      tfIr(TF.vista);
    });
    box.appendChild(b);
  });
}

function tfRenderSide(){
  var box = $('tfSide');
  clear(box);
  var ab = tfAbertas();
  var conta = function(v){ var f = tfFiltro(v); return ab.filter(function(t){ return !t.parent_id && f(t); }).length; };
  if (TF.tipo === 'tarefa'){
    tfSideBtn(box, 'hoje', 'sol', 'Hoje', conta('hoje'));
    tfSideBtn(box, 'amanha', 'amanha', 'Amanhã', conta('amanha'));
    tfSideBtn(box, 'semana', 'semana', 'Próximos 7 dias', conta('semana'));
    tfSideBtn(box, 'atrasadas', 'atraso', 'Atrasadas', conta('atrasadas'));
    tfSideBtn(box, 'todas', 'todas', 'Por fazer', conta('todas'));
    tfSideBtn(box, 'execucao', 'curso', 'Em execução', conta('execucao'));
    tfSideBtn(box, 'semdata', 'semdata', 'Sem data', conta('semdata'));
    tfSideBtn(box, 'espera', 'espera', 'À espera', conta('espera'));
    tfSideBtn(box, 'concluidas', 'feito', 'Concluídas', null);
    tfSideBtn(box, 'naofarei', 'nao', 'Não farei', null);
  } else if (TF.tipo === 'pagamento'){
    tfSideBtn(box, 'todas', 'euro', 'A pagar', conta('todas'));
    tfSideBtn(box, 'atrasadas', 'atraso', 'Em atraso', conta('atrasadas'));
    tfSideBtn(box, 'semana', 'semana', 'Próximos 7 dias', conta('semana'));
    tfSideBtn(box, 'mes', 'sino', 'Este mês', conta('mes'));
    tfSideBtn(box, 'semprova', 'papel', 'Sem comprovativo', null);
    tfSideBtn(box, 'concluidas', 'feito', 'Pagos', null);
  } else if (TF.tipo === 'lembrete'){
    /* Um lembrete nao se atrasa: ou ja passou ou ainda vem. */
    tfSideBtn(box, 'todas', 'sino', 'Todos', conta('todas'));
    tfSideBtn(box, 'hoje', 'sol', 'Hoje', conta('hoje'));
    tfSideBtn(box, 'semana', 'semana', 'Próximos 7 dias', conta('semana'));
    tfSideBtn(box, 'semdata', 'semdata', 'Sem data', conta('semdata'));
    tfSideBtn(box, 'concluidas', 'feito', 'Já vistos', null);
  } else {
    tfSideBtn(box, 'todas', 'lista', 'Todas', conta('todas'));
    tfSideBtn(box, 'rever', 'atraso', 'Para rever', conta('rever'));
    tfSideBtn(box, 'semdata', 'semdata', 'Sem revisão', conta('semdata'));
    tfSideBtn(box, 'concluidas', 'feito', 'Arquivadas', null);
  }

  box.appendChild(el('div', 'tf-lbl', 'Pessoas'));
  (G.people || []).filter(function(p){ return p.active !== false; }).forEach(function(p){
    var i = el('i'); i.style.background = p.color || 'var(--c1)';
    tfSideBtn(box, 'p:' + p.id, null, p.name, conta('p:' + p.id), i);
  });

  var projs = (G.projects || []).filter(function(p){ return p.status !== 'concluido'; });
  if (projs.length){
    box.appendChild(el('div', 'tf-lbl', 'Projetos'));
    /* Primeiro cada programa, com os projetos dele indentados por baixo;
       depois os projetos que nao pertencem a programa nenhum. */
    projs.filter(function(p){ return p.tipo === 'programa'; }).forEach(function(prog){
      tfSideBtn(box, 'proj:' + prog.id, 'proj', prog.name, conta('proj:' + prog.id));
      projs.filter(function(f){ return f.parent_id === prog.id; }).forEach(function(f){
        var b = tfSideBtn(box, 'proj:' + f.id, null, f.name, conta('proj:' + f.id));
        if (b) b.style.paddingLeft = '26px';
      });
    });
    projs.filter(function(p){ return p.tipo !== 'programa' && !p.parent_id; })
      .forEach(function(p){ tfSideBtn(box, 'proj:' + p.id, 'proj', p.name, conta('proj:' + p.id)); });
  }

  var tags = {};
  ab.forEach(function(t){ (t.tags || []).forEach(function(tg){ tags[tg] = (tags[tg] || 0) + 1; }); });
  var nomes = Object.keys(tags).sort();
  if (nomes.length){
    box.appendChild(el('div', 'tf-lbl', 'Etiquetas'));
    nomes.forEach(function(tg){ tfSideBtn(box, 'tag:' + tg, 'tag', tg, tags[tg]); });
  }
}

function tfIr(v){
  TF.vista = v;
  if (v === 'concluidas' || v === 'naofarei' || v === 'semprova'){
    TF.historico = []; TF.histFim = false; TF.histVista = v; tfCarregarHistorico();
  }
  tfRender();
  var lista = $('tfLista');
  if (lista && lista.getBoundingClientRect().top < 0) window.scrollTo({ top: 0 });
}

function tfCarregarHistorico(){
  if (TF.vista === 'semprova'){
    var pedido = TF.vista;
    return apiGestao('/api/tarefas/pagamentos/sem-prova').then(function(rows){
      if (TF.vista !== pedido) return;
      TF.historico = rows; TF.histFim = true; tfRenderLista();
    }).catch(function(){ toast('Não deu para ler os pagamentos sem comprovativo.'); });
  }
  var ultimo = TF.historico[TF.historico.length - 1];
  var url = '/api/tarefas/historico?limite=60&tipo=' + TF.tipo +
    '&estado=' + (TF.vista === 'naofarei' ? 'cancelada' : 'concluida') +
    (ultimo && ultimo.completed_at ? '&antes=' + encodeURIComponent(ultimo.completed_at) : '');
  var pedido = TF.vista;
  return apiGestao(url).then(function(rows){
    if (TF.vista !== pedido) return;
    TF.historico = TF.historico.concat(rows);
    TF.histFim = rows.length < 60;
    tfRenderLista();
  }).catch(function(){ toast('Não deu para ler o histórico.'); });
}

function tfRender(){
  if (!$('tf')) return;
  tfMontar();
  tfRenderTipos();
  tfRenderSide();
  tfRenderLista();
  if (TF.aberta){
    var t = tfPorId(TF.aberta);
    if (t) tfRenderDetalhe(t); else tfFecharDetalhe();
  }
}

function tfPorId(id){
  var t = (G.tasks || []).filter(function(x){ return x.id === id; })[0];
  if (!t) t = TF.historico.filter(function(x){ return x.id === id; })[0];
  if (!t && TF.detalhe && TF.detalhe.id === id) t = TF.detalhe;
  return t || null;
}

function tfRenderLista(){
  var box = $('tfLista');
  if (!box) return;
  clear(box);
  var v = TF.vista;
  $('tfTitulo').textContent = tfTituloVista(v);
  var hist = v === 'concluidas' || v === 'naofarei' || v === 'semprova';
  $('tfNova').parentNode.hidden = hist;
  $('tfNova').placeholder = TF.tipo === 'pagamento'
    ? 'Novo pagamento — ex.: renda 1250€ dia 9 todos os meses #casa'
    : TF.tipo === 'nota'
    ? 'Guardar nota — ex.: horário da escola #família'
    : (TF.tipo === 'lembrete'
        ? 'Novo lembrete — ex.: anos da Olga 15/10 todos os anos'
        : 'Adicionar tarefa — ex.: pagar IMI amanhã 15h !alta #casa @Ana');

  var lista;
  if (hist) lista = TF.historico.slice();
  else {
    var f = tfFiltro(v);
    lista = tfAbertas().filter(f).sort(tfOrdenar);
  }
  var nome = TF.tipo === 'nota' ? ['nota', 'notas']
    : (TF.tipo === 'lembrete' ? ['lembrete', 'lembretes']
      : (TF.tipo === 'pagamento' ? ['pagamento', 'pagamentos'] : ['tarefa', 'tarefas']));
  var conta = lista.length + (hist && !TF.histFim ? '+' : '') + ' ' + (lista.length === 1 ? nome[0] : nome[1]);
  if (TF.tipo === 'pagamento'){
    /* Numa lista de pagamentos, o que interessa saber de relance e quanto e. */
    var soma = lista.reduce(function(a, t){ return a + Number((hist ? t.paid_amount : t.amount) || 0); }, 0);
    if (soma) conta += ' · ' + tfEuros(soma);
  }
  $('tfConta').textContent = conta;

  if (!lista.length){
    box.appendChild(el('div', 'tf-vazio', hist ? 'Nada por aqui.' : (v === 'hoje' ? 'Nada para hoje. Bom trabalho.' : 'Nada por fazer nesta lista.')));
    return;
  }

  if (hist){
    var g = el('div', 'tf-rows');
    lista.forEach(function(t){ g.appendChild(tfLinha(t, false)); });
    box.appendChild(g);
    if (!TF.histFim){
      var b = el('button', 'btn small tf-mais', 'Carregar mais');
      b.type = 'button';
      b.addEventListener('click', tfCarregarHistorico);
      box.appendChild(b);
    }
    return;
  }

  // subtarefas ficam debaixo da mae quando a mae esta na lista
  var ids = {};
  lista.forEach(function(t){ ids[t.id] = true; });
  var raizes = lista.filter(function(t){ return !t.parent_id || !ids[t.parent_id]; });
  var filhos = {};
  lista.forEach(function(t){ if (t.parent_id && ids[t.parent_id]) (filhos[t.parent_id] = filhos[t.parent_id] || []).push(t); });

  tfGrupos(raizes, v).forEach(function(gr){
    var chave = v + '|' + gr[0];
    var fechado = TF.fechados[chave] !== undefined ? Boolean(TF.fechados[chave]) : Boolean(TF_FECHADO_INICIO[gr[0]]);
    var grp = el('div', 'tf-grp' + (gr[0] === 'atrasadas' && TF.tipo === 'tarefa' ? ' late' : '') + (fechado ? ' fechado' : ''));
    var h = el('h4');
    h.appendChild(tfIcone('seta', 12));
    h.appendChild(document.createTextNode(gr[1]));
    h.appendChild(el('span', null, String(gr[2].length)));
    h.addEventListener('click', function(){
      fechado = !fechado;
      TF.fechados[chave] = fechado;
      grp.classList.toggle('fechado', fechado);
    });
    grp.appendChild(h);
    var rows = el('div', 'tf-rows');
    gr[2].forEach(function(t){
      rows.appendChild(tfLinha(t, false));
      (filhos[t.id] || []).sort(tfOrdenar).forEach(function(c){ rows.appendChild(tfLinha(c, true)); });
    });
    grp.appendChild(rows);
    box.appendChild(grp);
  });
}

function tfCaixa(t, onclick){
  var b = el('button', 'tf-box ' + (t.priority || '') + (t.status === 'concluida' ? ' on' : '') + (t.status === 'cancelada' ? ' x' : ''));
  b.type = 'button';
  b.innerHTML = tfSvg(TF_I.check, 11).replace('stroke-width="1.7"', 'stroke-width="3.2"');
  b.title = tfFechada(t) ? 'Reabrir' : 'Concluir';
  b.addEventListener('click', function(e){ e.stopPropagation(); onclick(); });
  return b;
}

/* O estado vive na linha: ve-se sem abrir nada e muda-se ali mesmo. */
/* O nome do estado muda com o tipo: um pagamento nao fica «concluido», fica
   pago - e dar por pago pede a janela do dinheiro, nao um clique seco. */
function tfNomeEstado(t, estado){
  var e = tfEstado(estado);
  if (tfTipo(t) === 'pagamento' && estado === 'concluida') return 'Pago';
  return e[1];
}

function tfEstadoEscolhido(t, estado, ancora){
  if (tfTipo(t) === 'pagamento' && estado === 'concluida' && !tfFechada(t)){
    return tfPopPagar(tfPorId(t.id) || t, ancora || $('tfLista') || document.body);
  }
  return tfMudarEstado(t, estado);
}

function tfEtiquetaEstado(t){
  var e = tfEstado(t.status);
  var b = el('button', 'tf-est' + (e[2] ? ' ' + e[2] : ''), tfNomeEstado(t, t.status));
  b.type = 'button';
  b.dataset.tfpop = '1';
  b.title = 'Mudar o estado';
  b.addEventListener('click', function(ev){
    ev.stopPropagation();
    var ops = TF_ESTADOS.concat(TF_ESTADOS_FIM).filter(function(x){ return x[0] !== t.status; })
      .map(function(x){
        return [tfNomeEstado(t, x[0]), function(){ tfEstadoEscolhido(t, x[0], b); }];
      });
    tfMenu(b, ops);
  });
  return b;
}

function tfLinha(t, sub){
  var li = el('div', 'tf-row' + (sub ? ' sub' : '') + (tfFechada(t) ? ' done' : '') + (TF.aberta === t.id ? ' sel' : ''));
  var nota = tfTipo(t) === 'nota';
  if (nota){
    /* Uma nota nao se conclui: arquiva-se quando deixar de interessar. */
    var ponto = el('span'); ponto.innerHTML = tfSvg(TF_I.lista, 14);
    ponto.style.cssText = 'flex:none;color:var(--faint);padding-top:2px';
    li.appendChild(ponto);
  } else {
    li.appendChild(tfCaixa(t, function(){ tfAlternar(t); }));
  }
  var corpo = el('div', 'tf-body');
  corpo.appendChild(el('span', 'tf-t', t.title));
  var m = el('div', 'tf-m');
  var dono = pessoa(t.owner_id);
  if (dono){
    var d = el('span'); var dot = el('i', 'dot'); dot.style.background = dono.color || 'var(--c1)';
    d.appendChild(dot); d.appendChild(document.createTextNode(dono.name)); m.appendChild(d);
  }
  (t.subjects || []).forEach(function(pid){ var p = pessoa(pid); if (p) m.appendChild(el('span', null, '→ ' + p.name)); });
  /* Um lembrete nao tem ciclo de vida: ou ja apareceu ou ainda vem. */
  if (tfTipo(t) === 'tarefa' || tfTipo(t) === 'pagamento') m.appendChild(tfEtiquetaEstado(t));
  if (t.tipo === 'pagamento' && t.payee) m.appendChild(el('span', null, t.payee));
  if (tfSemProva(t)) m.appendChild(pill('falta comprovativo', 'warn'));
  var pr = projeto(t.project_id);
  if (pr && TF.vista !== 'proj:' + pr.id) m.appendChild(el('span', null, pr.name));
  if ((t.items || []).length){
    var feitos = t.items.filter(function(i){ return i.done; }).length;
    var c = el('span'); c.innerHTML = tfSvg(TF_I.lista, 11); c.appendChild(document.createTextNode(feitos + '/' + t.items.length)); m.appendChild(c);
  }
  if (t.repeat_rule){ var r = el('span'); r.innerHTML = tfSvg(TF_I.rep, 11); r.title = t.repeat_label; m.appendChild(r); }
  if ((t.reminders || []).length && !tfFechada(t)){ var s = el('span'); s.innerHTML = tfSvg(TF_I.sino, 11); m.appendChild(s); }
  /* Onde e - como no evento, a linha diz o sitio sem se ter de abrir. */
  if (t.location) m.appendChild(el('span', null, t.location));
  if (t.comments){ var co = el('span'); co.innerHTML = tfSvg(TF_I.com, 11); co.appendChild(document.createTextNode(String(t.comments))); m.appendChild(co); }
  (t.tags || []).forEach(function(tg){ m.appendChild(el('span', 'tf-tag', tg)); });
  if (m.childNodes.length) corpo.appendChild(m);
  li.appendChild(corpo);
  if (t.tipo === 'pagamento' && (t.amount || t.paid_amount)){
    var val = el('div', 'tf-val', tfEuros(t.paid_on ? (t.paid_amount || t.amount) : t.amount));
    li.appendChild(val);
  }
  var dir;
  if (tfFechada(t) && t.completed_at){
    var cd = new Date(t.completed_at);
    dir = el('div', 'tf-r', cd.getDate() + ' ' + MESES[cd.getMonth()].slice(0, 3) + (cd.getFullYear() !== new Date().getFullYear() ? ' ' + cd.getFullYear() : ''));
  } else {
    dir = el('div', 'tf-r ' + (nota ? '' : tfNivelData(t)),
      (nota && t.due_on ? 'rever ' : '') + tfDataTxt(t.due_on, t.due_time));
  }
  li.appendChild(dir);
  li.addEventListener('click', function(){ tfAbrir(t.id); });
  return li;
}

/* ------------------------------------------------------------------ *
 * escrita
 * ------------------------------------------------------------------ */

function tfGravar(id, dados, msg){
  return apiGestao('/api/gestao/tarefas/' + id, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados)
  }).then(function(d){
    G = d;
    if (TF.detalhe && TF.detalhe.id === id){
      var nova = tfPorId(id);
      if (nova) Object.keys(nova).forEach(function(k){ TF.detalhe[k] = nova[k]; });
    }
    renderGestao();
    if (msg) toast(msg);
  }).catch(function(e){ toast(e.message || 'Não deu para gravar.'); throw e; });
}

/* Mudar o estado, venha de onde vier. Reabrir uma tarefa fechada tira-a do
   historico que estiver a ser mostrado. */
function tfMudarEstado(t, estado){
  if (estado === 'concluida' || estado === 'cancelada') return tfFechar(t, estado);
  if (!tfFechada(t)) return tfGravar(t.id, { status: estado });
  return tfGravar(t.id, { status: estado }, 'Tarefa reaberta.').then(function(){
    if (TF.vista === 'concluidas' || TF.vista === 'naofarei'){
      TF.historico = TF.historico.filter(function(x){ return x.id !== t.id; });
      tfRenderLista();
    }
  });
}

function tfAlternar(t){
  if (tfFechada(t)) return tfMudarEstado(t, 'aberta');
  /* Marcar um pagamento como feito e dizer quanto, quando e com que prova: a
     caixinha abre a janela em vez de fechar a seco. */
  if (tfTipo(t) === 'pagamento'){
    var alvo = document.querySelector('.tf-row.sel .tf-box') || document.querySelector('.tf-det .tf-box') || $('tfLista');
    tfAbrir(t.id);
    return setTimeout(function(){ tfPopPagar(tfPorId(t.id) || t, alvo); }, 60);
  }
  return tfFechar(t, 'concluida');
}

/* Fechar e sempre a mesma coisa, quer venha da caixinha quer da etiqueta do
   estado: numa rotina fica o registo e a tarefa anda para a proxima data. */
function tfFechar(t, estado){
  if (tfFechada(t)) return tfGravar(t.id, { status: estado });
  /* O que tem email a quem se manda trata do email antes de fechar, venha de
     onde vier o fecho - um pagamento ou uma tarefa, como a de mandar os
     ficheiros a contabilidade. «Nao farei» nao manda email nenhum. */
  if (estado === 'concluida' && (tfTipo(t) === 'pagamento' || tfTipo(t) === 'tarefa') &&
      typeof emAntesDeFechar === 'function' && !t.__emailVisto){
    return emAntesDeFechar(t.id, {}, { enviar: 'Enviar e concluir', sem: 'Concluir sem enviar' })
      .then(function(){ t.__emailVisto = true; return tfFechar(t, estado); },
            function(){ toast('Ficou por concluir.'); });
  }
  var rotina = Boolean(t.repeat_rule);
  var feita = estado === 'concluida';
  return tfGravar(t.id, { status: estado }).then(function(){
    tfDepoisDeFeita(t.id);
    if (rotina){
      var n = tfPorId(t.id);
      var prox = n && !tfFechada(n) ? ' Próxima: ' + tfDataTxt(n.due_on, n.due_time) + '.' : ' A rotina terminou.';
      toast((feita ? 'Feito.' : 'Esta vez fica por fazer.') + prox);
    } else {
      tfDesfazer(feita ? 'Tarefa concluída.' : 'Marcada como «não farei».',
        function(){ tfGravar(t.id, { status: 'aberta' }); });
    }
  });
}

/* Feita a tarefa que se abriu do Hoje (pagamento registado, email enviado,
   concluida): fecha-se o detalhe, volta-se ao Hoje e rele-se tudo, para ela
   ja nao aparecer na lista (30 dez 2026). */
function tfDepoisDeFeita(id){
  if (!TF.doHojeId || TF.doHojeId !== id) return;
  TF.doHojeId = null;
  tfFecharDetalhe();
  if (typeof show === 'function') show('hoje');
  if (typeof load === 'function') load();
}

function tfDesfazer(msg, fn){
  toast(msg);
  var t = $('toast');
  var b = el('button', null, 'Desfazer');
  b.type = 'button';
  b.style.cssText = 'margin-left:12px;border:0;background:none;color:inherit;font:inherit;font-weight:600;text-decoration:underline;cursor:pointer';
  b.addEventListener('click', function(){ t.classList.remove('show'); fn(); });
  t.appendChild(b);
}

/* ------------------------------------------------------------------ *
 * detalhe
 * ------------------------------------------------------------------ */

/* Abrir uma vez passada de uma rotina (ou voltar a rotina). As copias
   fechadas nao vivem em G.tasks: le-se a tarefa e guarda-se no historico em
   memoria para o tfAbrir a encontrar (30 dez 2026). */
function tfAbrirVez(id){
  if (tfPorId(id) && (G.tasks || []).some(function(x){ return x.id === id; })) return tfAbrir(id);
  apiGestao('/api/tarefas/' + id).then(function(x){
    if (!TF.historico.some(function(h){ return h.id === x.id; })) TF.historico.push(x);
    tfAbrir(x.id);
  }).catch(function(){ toast('Não deu para abrir essa vez.'); });
}

function tfAbrir(id){
  TF.aberta = id;
  var t = tfPorId(id);
  if (!t) return;
  TF.detalhe = JSON.parse(JSON.stringify(t));
  TF.detalhe.comentarios = null; TF.detalhe.historico = null;
  tfRenderDetalhe(TF.detalhe);
  tfRenderLista();
  apiGestao('/api/tarefas/' + id).then(function(x){
    if (TF.aberta !== id) return;
    TF.detalhe.comentarios = x.comentarios; TF.detalhe.historico = x.historico;
    tfRenderDetalhe(TF.detalhe);
  }).catch(function(){});
}

/* Vir de fora - do Hoje, de um ecra de area, de um projeto - e abrir esta
   tarefa aqui. Nao basta mostrar o detalhe: a lista ao lado tem de a conter,
   senao a pessoa chega as Tarefas e ve o detalhe de uma tarefa que nao esta em
   lado nenhum da lista. Escolhe-se o separador do tipo dela (um pagamento vive
   nos Pagamentos) e uma vista que a apanhe, e a linha fica marcada e a vista. */
function tfIrPara(id){
  show('tarefas');
  var t = tfPorId(id);
  if (!t) return false;
  TF.tipo = tfTipo(t);
  var fechada = tfFechada(t);
  TF.vista = fechada ? (t.status === 'cancelada' ? 'naofarei' : 'concluidas') : 'todas';
  if (fechada){
    TF.historico = []; TF.histFim = false; TF.histVista = TF.vista;
    tfCarregarHistorico();
  }
  tfRender();
  tfAbrir(id);
  setTimeout(function(){
    var sel = document.querySelector('#tfLista .tf-row.sel');
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'center' });
  }, 60);
  return true;
}

/* O estado como uma barra de tres, no topo da tarefa: por iniciar, em
   execucao, concluida (num pagamento, «Pago»). Carregar num deles muda o
   estado pelo mesmo caminho da etiqueta da lista - concluir um pagamento abre
   a janela de pagar, concluir algo com email a quem se manda passa pelo email.
   «A espera» conta como em execucao e diz-se por baixo; «nao farei» nao
   acende nenhum. */
function tfBarraEstado(det, t){
  var bar = el('div', 'tf-estbar');
  var atual = t.status === 'a_espera' ? 'em_curso' : t.status;
  [['aberta', 'Por iniciar'], ['em_curso', 'Em execução'], ['concluida', tfNomeEstado(t, 'concluida')]].forEach(function(x){
    var b = el('button', (x[0] === atual ? 'on' : '') + (x[0] === 'concluida' ? ' fim' : ''), x[1]);
    b.type = 'button';
    b.dataset.tfpop = '1';
    b.setAttribute('aria-pressed', x[0] === atual ? 'true' : 'false');
    b.addEventListener('click', function(ev){
      ev.stopPropagation();
      if (x[0] === t.status) return;
      tfEstadoEscolhido(t, x[0], b);
    });
    bar.appendChild(b);
  });
  det.appendChild(bar);
  if (t.status === 'a_espera') det.appendChild(el('div', 'tf-estbar-nota', 'À espera de alguém.'));
  if (t.status === 'cancelada') det.appendChild(el('div', 'tf-estbar-nota', 'Marcada como «não farei».'));
}

/* Abrir uma tarefa a partir do Hoje e pegar nela: o que esta por iniciar
   passa a em execucao (1 nov 2026). So para tarefas e pagamentos; um
   lembrete ou uma nota nao tem ciclo de vida. */
function tfComecar(id){
  var t = tfPorId(id);
  if (!t || t.status !== 'aberta') return;
  if (tfTipo(t) !== 'tarefa' && tfTipo(t) !== 'pagamento') return;
  tfGravar(id, { status: 'em_curso' }).catch(function(){});
}

function tfFecharDetalhe(){
  TF.aberta = null; TF.detalhe = null; TF.doHojeId = null;
  var d = $('tfDet'); if (d){ d.hidden = true; clear(d); }
  $('tf').classList.add('sem-detalhe');
  tfRenderLista();
}

function tfTextoAuto(no, guardar){
  var v0 = no.value;
  var ajusta = function(){ no.style.height = 'auto'; no.style.height = no.scrollHeight + 'px'; };
  no.addEventListener('input', ajusta);
  setTimeout(ajusta, 0);
  no.addEventListener('blur', function(){ if (no.value !== v0){ v0 = no.value; guardar(no.value); } });
}

function tfRenderDetalhe(base){
  var t = TF.detalhe && TF.detalhe.id === base.id ? TF.detalhe : base;
  /* O detalhe mora numa folha por cima do ecra (aviso.js), para nao roubar
     largura a lista nem aos cartoes de uma area. Pede-se aqui, e nao em cada
     sitio que abre uma tarefa, porque este e o unico caminho por onde todos
     passam. Sem a folha - um ecra onde ela nao se consiga montar - o painel
     fica na coluna de sempre. */
  var naFolha = typeof avFolhaGarantir === 'function' && avFolhaGarantir();
  var det = $('tfDet');
  var foco = document.activeElement && det.contains(document.activeElement) ? document.activeElement.dataset.tfk : null;
  clear(det);
  det.hidden = false;
  if (!naFolha) $('tf').classList.remove('sem-detalhe');
  var fechada = tfFechada(t);

  // barra de cima: concluir, data, prioridade, menu
  var ehNota = tfTipo(t) === 'nota';
  var top = el('div', 'tf-top');
  if (!ehNota) top.appendChild(tfCaixa(t, function(){ tfAlternar(t); }));
  var bData = el('button', 'tf-chipbtn ' + tfNivelData(t).replace('acc', ''));
  bData.type = 'button'; bData.dataset.tfpop = '1';
  bData.appendChild(tfIcone('semana', 13));
  bData.appendChild(document.createTextNode(t.due_on
    ? (ehNota ? 'rever ' : '') + tfDataTxt(t.due_on, t.due_time)
    : (ehNota ? 'Data de revisão' : 'Data')));
  if (t.repeat_rule){ bData.appendChild(tfIcone('rep', 12)); }
  bData.addEventListener('click', function(e){ e.stopPropagation(); tfPopData(t, bData); });
  top.appendChild(bData);
  if (tfTipo(t) === 'pagamento' && !fechada){
    var bPagar = el('button', 'btn small primary', t.paid_on ? 'Corrigir pagamento' : tfPorFechar(t) ? 'Fechar pagamento' : 'Pagar');
    bPagar.type = 'button';
    bPagar.style.marginLeft = '6px';
    bPagar.dataset.tfpop = '1';
    bPagar.addEventListener('click', function(e){ e.stopPropagation(); tfPopPagar(t, bPagar); });
    top.appendChild(bPagar);
  }
  top.appendChild(el('span', 'tf-sp'));
  var bPrio = el('button', 'tf-ico'); bPrio.type = 'button'; bPrio.dataset.tfpop = '1'; bPrio.title = 'Prioridade';
  bPrio.innerHTML = tfSvg(TF_I.bandeira, 16);
  bPrio.style.color = { alta: 'var(--bad)', media: 'var(--warn)', baixa: 'var(--accent)' }[t.priority] || '';
  bPrio.addEventListener('click', function(e){
    e.stopPropagation();
    tfMenu(bPrio, TF_PRIO.map(function(p){ return [p[1], function(){ tfGravar(t.id, { priority: p[0] }); }]; }));
  });
  top.appendChild(bPrio);
  var bMais = el('button', 'tf-ico'); bMais.type = 'button'; bMais.dataset.tfpop = '1'; bMais.title = 'Mais';
  bMais.innerHTML = tfSvg(TF_I.pontos, 16);
  bMais.addEventListener('click', function(e){
    e.stopPropagation();
    var ops = [];
    if (!fechada && ehNota) ops.push(['Arquivar', function(){ tfGravar(t.id, { status: 'concluida' }, 'Nota arquivada.'); }]);
    if (!fechada && !ehNota) ops.push(['Não farei', function(){ tfFechar(t, 'cancelada'); }]);
    ops.push(['Duplicar', function(){ tfDuplicar(t); }]);
    if (!t.parent_id) ops.push(['Adicionar subtarefa', function(){ var i = document.querySelector('[data-tfk=novasub]'); if (i) i.focus(); }]);
    /* A mesma janela em que se criou, para mexer em tudo de uma vez em vez de
       campo a campo. */
    if (typeof nvJanela === 'function'){
      ops.push(['Abrir a janela toda', function(){ nvJanela(tfTipo(t), t, {}); }]);
    }
    ops.push(['Apagar', function(){ tfApagar(t); }, 'danger']);
    tfMenu(bMais, ops);
  });
  top.appendChild(bMais);
  var bX = el('button', 'tf-ico tf-fechar'); bX.type = 'button'; bX.innerHTML = tfSvg(TF_I.x, 16); bX.title = 'Fechar';
  bX.addEventListener('click', tfFecharDetalhe);
  top.appendChild(bX);
  det.appendChild(top);
  if (tfTipo(t) === 'tarefa' || tfTipo(t) === 'pagamento') tfBarraEstado(det, t);

  if (t.parent_id){
    var mae = tfPorId(t.parent_id);
    if (mae){
      var lm = el('button', 'tf-chipbtn', '↑ ' + mae.title); lm.type = 'button'; lm.style.marginBottom = '6px';
      lm.addEventListener('click', function(){ tfAbrir(mae.id); });
      det.appendChild(lm);
    }
  }

  var tit = el('textarea', 'tf-titulo'); tit.rows = 1; tit.value = t.title; tit.dataset.tfk = 'titulo';
  tit.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); tit.blur(); } });
  tfTextoAuto(tit, function(v){ if (v.trim()) tfGravar(t.id, { title: v.trim() }); });
  det.appendChild(tit);

  var notas = el('textarea', 'tf-notas'); notas.placeholder = 'Notas…'; notas.value = t.notes || ''; notas.dataset.tfk = 'notas';
  tfTextoAuto(notas, function(v){ tfGravar(t.id, { notes: v.trim() || null }); });
  det.appendChild(notas);

  // passos
  var sp = el('div', 'tf-sec');
  var feitos = (t.items || []).filter(function(i){ return i.done; }).length;
  var comPapel = (t.items || []).filter(function(i){ return i.document_id; }).length;
  sp.appendChild(el('div', 'tf-lbl', 'Passos' + ((t.items || []).length ? ' · ' + feitos + '/' + t.items.length : '') +
    (comPapel ? ' · ' + comPapel + ' com papel' : '')));
  (t.items || []).forEach(function(it){
    var l = el('div', 'tf-it' + (it.done ? ' done' : ''));
    l.appendChild(tfCaixa({ status: it.done ? 'concluida' : 'aberta' }, function(){ tfItem('PATCH', it.id, { done: !it.done }); }));
    var i = el('input'); i.type = 'text'; i.value = it.title; i.dataset.tfk = 'item' + it.id;
    i.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); i.blur(); } });
    i.addEventListener('blur', function(){ if (i.value.trim() && i.value !== it.title) tfItem('PATCH', it.id, { title: i.value.trim() }); });
    l.appendChild(i);
    tfPassoDoc(t, it, l);
    var x = el('button', 'tf-ico'); x.type = 'button'; x.innerHTML = tfSvg(TF_I.x, 13); x.title = 'Tirar passo';
    x.addEventListener('click', function(){ tfItem('DELETE', it.id); });
    l.appendChild(x);
    sp.appendChild(l);
  });
  var ni = el('input', 'tf-novo'); ni.type = 'text'; ni.placeholder = '+ passo'; ni.dataset.tfk = 'novoitem';
  ni.addEventListener('keydown', function(e){
    if (e.key === 'Enter' && ni.value.trim()){ e.preventDefault(); tfItemNovo(t.id, ni.value.trim()); }
  });
  sp.appendChild(ni);
  det.appendChild(sp);

  // subtarefas
  if (!t.parent_id){
    var ss = el('div', 'tf-sec');
    var subs = (G.tasks || []).filter(function(x){ return x.parent_id === t.id; });
    ss.appendChild(el('div', 'tf-lbl', 'Subtarefas' + (subs.length ? ' · ' + subs.filter(tfFechada).length + '/' + subs.length : '')));
    subs.sort(tfOrdenar).forEach(function(c){
      var l = el('div', 'tf-it' + (tfFechada(c) ? ' done' : ''));
      l.appendChild(tfCaixa(c, function(){ tfAlternar(c); }));
      var a = el('button', 'tf-chipbtn', c.title); a.type = 'button'; a.style.cssText = 'border:0;padding:3px 0;flex:1;justify-content:flex-start;text-align:left';
      a.addEventListener('click', function(){ tfAbrir(c.id); });
      l.appendChild(a);
      if (c.due_on) l.appendChild(el('span', 'tf-r ' + tfNivelData(c), tfDataTxt(c.due_on, c.due_time)));
      ss.appendChild(l);
    });
    var ns = el('input', 'tf-novo'); ns.type = 'text'; ns.placeholder = '+ subtarefa'; ns.dataset.tfk = 'novasub';
    ns.addEventListener('keydown', function(e){
      if (e.key === 'Enter' && ns.value.trim()){
        e.preventDefault();
        apiGestao('/api/gestao/tarefas', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: ns.value.trim(), parent_id: t.id, context_id: t.context_id, project_id: t.project_id,
                                 owner_id: t.owner_id, section: t.section }) })
          .then(function(d){ G = d; renderGestao(); var q = document.querySelector('[data-tfk=novasub]'); if (q) q.focus(); })
          .catch(function(){ toast('Não deu para criar a subtarefa.'); });
      }
    });
    ss.appendChild(ns);
    det.appendChild(ss);
  }

  /* Documentos: seccao e nao campo. Um nome de ficheiro nao cabe na coluna
     estreita da grelha dos detalhes, e o que aparecia era «Docum...». O bloco
     e o mesmo aqui, no painel dos Projetos e na janela de um aviso: vive no
     anexos.js. */
  var sd = el('div', 'tf-sec');
  sd.appendChild(el('div', 'tf-lbl', 'Documentos' + ((t.documents || []).length ? ' \u00b7 ' + t.documents.length : '')));
  sd.appendChild(axBloco(t));
  det.appendChild(sd);

  /* Envio do extrato do cartão da empresa: as compras do período do extrato
     (28 do mês anterior a 27 do mês da tarefa), cada uma com o seu pé
     («Por apresentar» / «Apresentada»), para as marcar daqui (18 dez). */
  var mExt = /Envio de Extratos Cart[ãa]o de Cr[ée]dito\s+(\d{1,2})\/(\d{4})/i.exec(t.title || '');
  if (mExt) det.appendChild(tfDespesasDoExtrato(t, Number(mExt[1]), Number(mExt[2])));
  /* Reembolso de despesas do CA pagas do bolso (25 dez): as despesas do
     mês, o formulário do GAF preenchido e os talões, tudo daqui. */
  /* Pedido de reembolso ao CA: as despesas escolhidas vêm na nota
     ([movimentos:1,2]); as tarefas antigas, por mês, vêm do título. */
  var idsReemb = /\[movimentos:([\d,]+)\]/.exec(t.notes || '');
  var mReemb = /Reembolso de Despesas CA\s+(\d{1,2})\/(\d{4})/i.exec(t.title || '');
  if (idsReemb) det.appendChild(tfReembolsoCA(t, 0, 0, idsReemb[1]));
  else if (mReemb) det.appendChild(tfReembolsoCA(t, Number(mReemb[1]), Number(mReemb[2])));

  /* Um pagamento que junta faturas (o do senhorio): cada fatura com o seu
     valor, e o total e o que se transfere. O valor vem da fatura quando ela
     entra pela caixa; uma ligada a mao escreve-se aqui. */
  if (tfTipo(t) === 'pagamento' && t.junta_faturas){
    var sj = el('div', 'tf-sec');
    var fats = (t.papeis || []).filter(function(x){ return x.papel === 'fatura'; });
    sj.appendChild(el('div', 'tf-lbl', 'Faturas juntas' + (fats.length ? ' \u00b7 ' + fats.length : '')));
    var bj = el('div', 'tf-junta');
    if (!fats.length) bj.appendChild(el('p', null, 'Ainda n\u00e3o chegou nenhuma fatura de ' + t.junta_faturas + '.'));
    var soma = 0;
    fats.forEach(function(x){
      var d = ((window.D && D.documents) || []).filter(function(dd){ return dd.id === x.id; })[0];
      var lin = el('div');
      var nome = el('span', null, d ? d.name : 'documento ' + x.id);
      if (d && d.entity) nome.appendChild(el('small', null, d.entity));
      lin.appendChild(nome);
      var iv = el('input'); iv.type = 'text';
      iv.value = x.valor != null ? String(x.valor).replace('.', ',') : '';
      iv.placeholder = 'valor';
      iv.addEventListener('change', function(){
        var o = {}; o[x.id] = iv.value.trim() || null;
        tfGravar(t.id, { valores: o });
      });
      lin.appendChild(iv);
      bj.appendChild(lin);
      if (x.valor != null) soma += Number(x.valor);
    });
    if (fats.length){
      var tot = el('div', 'tot');
      tot.appendChild(el('span', null, 'A transferir'));
      tot.appendChild(el('b', null, tfEuros(soma)));
      bj.appendChild(tot);
    }
    sj.appendChild(bj);
    det.appendChild(sj);
  }

  /* Uma tarefa com nome de pagamento que ficou como Tarefa (veio assim do
     TickTick) nao tem valor, beneficiario nem email a quem se paga. Avisa-se
     e corrige-se com um clique (1 nov). */
  if (!fechada && tfTipo(t) === 'tarefa' && /^\s*(pagamento|pagar)\b/i.test(t.title || '')){
    var av = el('div', 'tf-sec');
    av.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--warn-soft);border-radius:8px;padding:10px 12px;font-size:.8125rem';
    var avT = el('span', null, 'Isto parece um pagamento mas está como Tarefa: não tem valor, beneficiário nem email a quem se paga.');
    avT.style.flex = '1 1 220px';
    var avB = el('button', 'btn small primary', 'Passar a pagamento');
    avB.type = 'button';
    avB.addEventListener('click', function(){
      avB.disabled = true;
      tfGravar(t.id, { tipo: 'pagamento' }, 'Passou a pagamento.').catch(function(){ avB.disabled = false; });
    });
    av.appendChild(avT); av.appendChild(avB);
    det.appendChild(av);
  }

  // campos
  var sc = el('div', 'tf-sec');
  sc.appendChild(el('div', 'tf-lbl', 'Detalhes'));
  var grid = el('div', 'tf-grid');
  function campo(rotulo, no){ grid.appendChild(el('span', null, rotulo)); grid.appendChild(no); }

  var sTipo = el('select');
  TF_TIPOS.forEach(function(tp){ sTipo.appendChild(new Option(tp[1].replace(/s$/, ''), tp[0])); });
  sTipo.value = tfTipo(t);
  sTipo.title = 'Tarefa pede acção · Lembrete só precisa de aparecer no dia · Nota é memória';
  sTipo.addEventListener('change', function(){
    var novo = sTipo.value;
    tfGravar(t.id, { tipo: novo }).then(function(){
      if (novo !== TF.tipo){ TF.tipo = novo; TF.vista = novo === 'tarefa' ? 'hoje' : 'todas'; tfRender(); }
    });
  });
  campo('Tipo', sTipo);

  if (!fechada && (tfTipo(t) === 'tarefa' || tfTipo(t) === 'pagamento')){
    var sEst = el('select');
    TF_ESTADOS.forEach(function(e){ sEst.appendChild(new Option(e[1], e[0])); });
    sEst.value = t.status;
    sEst.addEventListener('change', function(){ tfGravar(t.id, { status: sEst.value }); });
    campo('Estado', sEst);
  }

  if (tfTipo(t) === 'pagamento'){
    var iVal = el('input'); iVal.type = 'text'; iVal.value = t.amount != null ? String(t.amount).replace('.', ',') : '';
    iVal.placeholder = '0,00';
    iVal.addEventListener('change', function(){ tfGravar(t.id, { amount: iVal.value }); });
    campo('Valor', iVal);
    /* Pago em parte: ha comprovativos, mas ainda nao somam o valor. */
    if (tfPorFechar(t)){
      var pf = el('div');
      pf.appendChild(pill('pago ' + tfEuros(t.paid_amount), 'good'));
      if (t.payment_method) pf.appendChild(document.createTextNode(' \u00b7 ' + t.payment_method));
      pf.appendChild(document.createTextNode(' \u00b7 falta fechar'));
      campo('Comprovativo', pf);
    } else if (!t.paid_on && t.paid_amount != null && Number(t.paid_amount) > 0){
      var falta = t.amount != null ? Number(t.amount) - Number(t.paid_amount) : null;
      var pp = el('div');
      pp.appendChild(pill('pago ' + tfEuros(t.paid_amount) + (t.amount != null ? ' de ' + tfEuros(t.amount) : ''), 'warn'));
      if (falta !== null && falta > 0.005) pp.appendChild(document.createTextNode(' falta ' + tfEuros(falta)));
      campo('Pago em parte', pp);
    }

    var iQuem = el('input'); iQuem.type = 'text'; iQuem.value = t.payee || ''; iQuem.placeholder = 'a quem se paga';
    iQuem.addEventListener('change', function(){ tfGravar(t.id, { payee: iQuem.value.trim() || null }); });
    campo('A quem', iQuem);

    var iRef = el('input'); iRef.type = 'text'; iRef.value = t.payment_ref || '';
    iRef.placeholder = 'IBAN, entidade e referência…';
    iRef.addEventListener('change', function(){ tfGravar(t.id, { payment_ref: iRef.value.trim() || null }); });
    campo('Referência', iRef);

    var iJunta = el('input'); iJunta.type = 'text'; iJunta.value = t.junta_faturas || '';
    iJunta.placeholder = 'ex.: EDP, Vodafone, SMAS';
    iJunta.title = 'As faturas destas entidades juntam-se a este pagamento em vez de criarem pagamentos novos';
    iJunta.addEventListener('change', function(){ tfGravar(t.id, { junta_faturas: iJunta.value.trim() || null }); });
    campo('Junta faturas de', iJunta);

    if (t.paid_on){
      var pago = el('div');
      pago.appendChild(pill('pago a ' + tfDataTxt(t.paid_on), 'good'));
      if (t.paid_amount != null) pago.appendChild(document.createTextNode(' ' + tfEuros(t.paid_amount)));
      if (t.payment_method) pago.appendChild(document.createTextNode(' · ' + t.payment_method));
      if (t.expense_id) pago.appendChild(document.createTextNode(' · despesa registada'));
      if (tfSemProva(t)){
        pago.appendChild(document.createElement('br'));
        pago.appendChild(pill('falta comprovativo', 'warn'));
      }
      campo('Pagamento', pago);
    }
  }

  var sDono = el('select');
  sDono.appendChild(new Option('—', ''));
  (G.people || []).filter(function(p){ return p.can_own_tasks && p.active !== false; }).forEach(function(p){ sDono.appendChild(new Option(p.name, p.id)); });
  sDono.value = t.owner_id || '';
  sDono.addEventListener('change', function(){ tfGravar(t.id, { owner_id: sDono.value ? Number(sDono.value) : null }); });
  campo('Quem faz', sDono);

  var ch = el('div', 'tf-chips');
  (G.people || []).filter(function(p){ return p.active !== false; }).forEach(function(p){
    var b = el('button', 'chip'); b.type = 'button';
    var on = (t.subjects || []).indexOf(p.id) >= 0;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    var i = el('i'); i.style.background = p.color || 'var(--c1)'; b.appendChild(i);
    b.appendChild(document.createTextNode(p.name));
    b.addEventListener('click', function(){
      var s = (t.subjects || []).slice();
      if (on) s = s.filter(function(x){ return x !== p.id; }); else s.push(p.id);
      tfGravar(t.id, { subjects: s });
    });
    ch.appendChild(b);
  });
  campo('Por causa de', ch);

  var sArea = el('select'); sArea.id = 'tfArea' + t.id;
  sArea.appendChild(new Option('—', ''));
  (G.contextos || []).filter(function(c){ return !c.parent_id && c.active; }).forEach(function(area){
    var g = document.createElement('optgroup'); g.label = area.name;
    g.appendChild(new Option(area.name, area.id));
    G.contextos.filter(function(c){ return c.parent_id === area.id && c.active; })
      .forEach(function(sub){ g.appendChild(new Option('   ' + sub.name, sub.id)); });
    sArea.appendChild(g);
  });
  sArea.value = t.context_id || '';
  sArea.addEventListener('change', function(){ tfGravar(t.id, { context_id: sArea.value ? Number(sArea.value) : null }); });
  campo('Área', sArea);

  var sProj = el('select');
  sProj.appendChild(new Option('—', ''));
  (G.projects || []).forEach(function(p){ sProj.appendChild(new Option(p.name, p.id)); });
  sProj.value = t.project_id || '';
  sProj.addEventListener('change', function(){
    var pr = projeto(Number(sProj.value));
    var dados = { project_id: sProj.value ? Number(sProj.value) : null };
    if (pr && pr.context_id && !t.context_id) dados.context_id = pr.context_id;
    tfGravar(t.id, dados);
  });
  campo('Projeto', sProj);

  /* A quem se manda o que esta tarefa produz. Escolher aqui faz nascer o
     bloco do email mais abaixo: numa tarefa ele so aparece quando ha alguem
     para quem mandar. Num pagamento o bloco esta sempre la. */
  if (tfTipo(t) === 'tarefa' && window.EM && (EM.dest || []).length){
    var sDest = el('select');
    sDest.appendChild(new Option('— ninguém —', ''));
    EM.dest.filter(function(x){ return x.ativo; }).forEach(function(x){
      var o = new Option(x.nome + ' · ' + x.email, String(x.id));
      if (t.destinatario_id === x.id) o.selected = true;
      sDest.appendChild(o);
    });
    sDest.addEventListener('change', function(){
      tfGravar(t.id, { destinatario_id: sDest.value ? Number(sDest.value) : null });
    });
    campo('Mandar email a', sDest);
  }

  /* Onde e e quanto leva - o que veio da janela de criar. Editam-se aqui
     mesmo, como tudo o resto neste painel. */
  var iLoc = el('input'); iLoc.type = 'text'; iLoc.value = t.location || '';
  iLoc.placeholder = 'morada, sítio ou link';
  iLoc.addEventListener('change', function(){ tfGravar(t.id, { location: iLoc.value.trim() || null }); });
  var wLoc = el('div'); wLoc.appendChild(iLoc);
  if (t.location){
    var aLoc = el('a', null, /^https?:\/\//i.test(t.location) ? 'Abrir a ligação' : 'Ver no mapa');
    aLoc.href = /^https?:\/\//i.test(t.location) ? t.location
      : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(t.location);
    aLoc.target = '_blank'; aLoc.rel = 'noopener';
    aLoc.style.cssText = 'display:inline-block;margin-top:4px;font-size:.75rem';
    wLoc.appendChild(aLoc);
  }
  campo('Local', wLoc);

  if (tfTipo(t) !== 'nota' && tfTipo(t) !== 'lembrete'){
    var sDu = el('select');
    var opsDu = (typeof EVJ_DURACOES !== 'undefined' ? EVJ_DURACOES : [['', '—']]).filter(function(o){ return o[0] !== 'outra'; });
    if (t.duration_min && !opsDu.some(function(o){ return o[0] === String(t.duration_min); }))
      opsDu = opsDu.concat([[String(t.duration_min), typeof evjDurTxt === 'function' ? evjDurTxt(t.duration_min) : t.duration_min + ' min']])
        .sort(function(a, b){ return Number(a[0] || 0) - Number(b[0] || 0); });
    opsDu.forEach(function(o){ sDu.appendChild(new Option(o[1], o[0])); });
    sDu.value = t.duration_min ? String(t.duration_min) : '';
    sDu.addEventListener('change', function(){ tfGravar(t.id, { duration_min: sDu.value ? Number(sDu.value) : null }); });
    campo('Duração', sDu);
  }

  if (t.project_id){
    var iSec = el('input'); iSec.type = 'text'; iSec.value = t.section || ''; iSec.placeholder = 'ex.: Fase 2';
    var secs = {};
    (G.tasks || []).forEach(function(x){ if (x.project_id === t.project_id && x.section) secs[x.section] = true; });
    var dl = el('datalist'); dl.id = 'tfSecs'; Object.keys(secs).forEach(function(s){ dl.appendChild(new Option(s)); });
    iSec.setAttribute('list', 'tfSecs');
    iSec.addEventListener('change', function(){ tfGravar(t.id, { section: iSec.value.trim() || null }); });
    var wrap = el('div'); wrap.appendChild(iSec); wrap.appendChild(dl);
    campo('Secção', wrap);
  }

  var iTags = el('input'); iTags.type = 'text'; iTags.value = (t.tags || []).join(', '); iTags.placeholder = 'rotina, pagamentos…';
  iTags.addEventListener('change', function(){
    tfGravar(t.id, { tags: iTags.value.split(',').map(function(s){ return s.trim(); }).filter(Boolean) });
  });
  campo('Etiquetas', iTags);

  if ((t.reminders || []).length){
    campo('Lembretes', el('span', null, t.reminders.map(function(r){ return tfLembreteTxt(r.min, !t.due_time); }).join(' · ')));
  }
  if (t.repeat_rule){
    campo('Repete', el('span', null, t.repeat_label + (t.repeat_from === 'conclusao' ? ' (a contar da conclusão)' : '') +
      (t.repeat_until ? ' até ' + tfDataTxt(t.repeat_until) : '')));
  }
  sc.appendChild(grid);
  det.appendChild(sc);

  // uma vez passada de uma rotina: caminho de volta para a tarefa recorrente
  if (t.series_id){
    var sr = el('div', 'tf-sec');
    var lk = el('button', 'tf-hist-volta', '↩ Abrir a tarefa recorrente');
    lk.type = 'button';
    lk.addEventListener('click', function(ev){ ev.stopPropagation(); tfAbrirVez(t.series_id); });
    sr.appendChild(el('div', 'tf-lbl', 'Vez de uma rotina'));
    sr.appendChild(lk);
    det.appendChild(sr);
  }

  // historico da rotina
  if (t.historico && t.historico.length){
    var sh = el('div', 'tf-sec');
    sh.appendChild(el('div', 'tf-lbl', 'Últimas vezes'));
    var hb = el('div', 'tf-hist');
    t.historico.forEach(function(x){
      var dd = x.completed_at ? new Date(x.completed_at) : null;
      var p = pill((x.status === 'cancelada' ? '✕ ' : '✓ ') + (x.due_on ? tfDataTxt(x.due_on) : (dd ? dd.toLocaleDateString('pt-PT') : '')), x.status === 'cancelada' ? '' : 'good');
      p.title = (dd ? 'fechada a ' + dd.toLocaleDateString('pt-PT') + ' · ' : '') + 'abrir esta vez';
      // cada vez e uma tarefa propria (copia fechada da rotina): abre-a (30 dez 2026)
      p.classList.add('tf-hist-link');
      p.setAttribute('role', 'link'); p.tabIndex = 0;
      p.addEventListener('click', function(ev){ ev.stopPropagation(); tfAbrirVez(x.id, t.id); });
      p.addEventListener('keydown', function(ev){ if (ev.key === 'Enter'){ ev.preventDefault(); tfAbrirVez(x.id, t.id); } });
      hb.appendChild(p);
    });
    sh.appendChild(hb);
    det.appendChild(sh);
  }

  // comentarios
  var sk = el('div', 'tf-sec');
  sk.appendChild(el('div', 'tf-lbl', 'Comentários' + (t.comentarios && t.comentarios.length ? ' · ' + t.comentarios.length : '')));
  (t.comentarios || []).forEach(function(c){
    var cc = el('div', 'tf-com');
    var dd = new Date(c.created_at);
    cc.appendChild(el('small', null, (c.author || '—') + ' · ' + dd.toLocaleDateString('pt-PT') + ' ' + dd.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })));
    cc.appendChild(document.createTextNode(c.body));
    sk.appendChild(cc);
  });
  var nc = el('textarea', 'tf-novo'); nc.rows = 1; nc.placeholder = '+ comentário (Enter grava, Shift+Enter muda de linha)'; nc.dataset.tfk = 'novocom';
  nc.style.resize = 'vertical'; nc.style.paddingLeft = '0';
  nc.addEventListener('keydown', function(e){
    if (e.key === 'Enter' && !e.shiftKey && nc.value.trim()){
      e.preventDefault();
      apiGestao('/api/tarefas/' + t.id + '/comentarios', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: nc.value.trim() }) })
        .then(function(lista){ TF.detalhe.comentarios = lista; TF.detalhe.comments = lista.length; tfRenderDetalhe(TF.detalhe);
          var q = document.querySelector('[data-tfk=novocom]'); if (q) q.focus(); })
        .catch(function(){ toast('Não deu para gravar o comentário.'); });
    }
  });
  sk.appendChild(nc);
  det.appendChild(sk);

  var rod = el('div', 'mono');
  rod.style.cssText = 'margin-top:14px;color:var(--faint);font-size:.625rem';
  rod.textContent = 'criada a ' + new Date(t.created_at).toLocaleDateString('pt-PT') +
    (t.completed_at ? ' · fechada a ' + new Date(t.completed_at).toLocaleDateString('pt-PT') : '');
  det.appendChild(rod);

  if (foco){ var f = det.querySelector('[data-tfk="' + foco + '"]'); if (f) f.focus(); }
}

/* O papel de um passo (11 out 2026). No dossie da contabilidade cada passo e
   uma fatura: com papel, o nome aparece no passo e abre o ficheiro (ja esta
   no Farol, falta imprimir); sem papel, o clipe so aparece ao passar o rato
   e abre a escolha. Numa rotina o papel fica com o mes que se fechou. */
function tfPassoDoc(t, it, l){
  var doc = it.document_id ? axDoc(it.document_id) : null;
  if (it.document_id){
    var nome = doc ? doc.name : 'documento ' + it.document_id;
    var a;
    if (doc && doc.inbox_id){
      a = el('a', 'tf-pdoc'); a.href = '/api/inbox/' + doc.inbox_id + '/ficheiro'; a.target = '_blank'; a.rel = 'noopener';
      a.title = nome + ' — abrir o ficheiro';
    } else {
      a = el('span', 'tf-pdoc'); a.title = nome + ' — sem ficheiro no arquivo';
    }
    a.innerHTML = tfSvg(TF_I.papel, 11);
    a.appendChild(document.createTextNode(nome.replace(/^\d{8}\s+/, '')));
    l.appendChild(a);
  }
  var c = el('button', 'tf-pclip' + (it.document_id ? '' : ' vazio')); c.type = 'button';
  c.innerHTML = tfSvg(TF_I.papel, 13);
  c.title = it.document_id ? 'Trocar o documento deste passo' : 'Ligar um documento a este passo';
  c.addEventListener('click', function(ev){ ev.stopPropagation(); tfPopPassoDoc(t, it, c); });
  l.appendChild(c);
}
function tfPopPassoDoc(t, it, ancora){
  tfFecharPop();
  var p = el('div', 'tf-pop'); p.style.width = '360px';
  var cab = el('div', null, it.title);
  cab.style.cssText = 'font-weight:500;font-size:.8125rem;color:var(--ink);line-height:1.35';
  p.appendChild(cab);
  var esc = tfEscolherDoc('Documento do passo', it.document_id ? [it.document_id] : [], t);
  p.appendChild(esc);
  var ac = el('div', 'tf-acoes');
  if (it.document_id){
    var bD = el('button', 'btn small', 'Desligar'); bD.type = 'button';
    bD.addEventListener('click', function(){ tfFecharPop(); tfItem('PATCH', it.id, { document_id: null }); });
    ac.appendChild(bD);
  }
  var bC = el('button', 'btn small', 'Cancelar'); bC.type = 'button'; bC.addEventListener('click', tfFecharPop);
  var bOk = el('button', 'btn small primary', 'Ligar'); bOk.type = 'button';
  bOk.addEventListener('click', function(){
    var v = esc.valor();
    tfFecharPop();
    if (v !== (it.document_id || null)) tfItem('PATCH', it.id, { document_id: v });
  });
  ac.appendChild(bC); ac.appendChild(bOk);
  p.appendChild(ac);
  tfPosicionar(p, ancora);
}

function tfItem(metodo, id, dados){
  apiGestao('/api/tarefas/itens/' + id, {
    method: metodo, headers: { 'Content-Type': 'application/json' }, body: dados ? JSON.stringify(dados) : undefined
  }).then(tfTarefaVoltou).catch(function(){ toast('Não deu para gravar o passo.'); });
}
function tfItemNovo(taskId, titulo){
  apiGestao('/api/tarefas/' + taskId + '/itens', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: titulo })
  }).then(function(t){
    tfTarefaVoltou(t);
    /* O campo «+ passo» existe nos dois ecras; volta-se para aquele de onde o
       passo foi escrito, para se poder escrever o seguinte. */
    var q = document.querySelector('[data-tfk=novoitem]') || document.querySelector('[data-pjk=novopasso]');
    if (q) q.focus();
  }).catch(function(){ toast('Não deu para gravar o passo.'); });
}
function tfTarefaVoltou(t){
  if (!t) return;
  for (var i = 0; i < G.tasks.length; i++) if (G.tasks[i].id === t.id){ G.tasks[i] = t; break; }
  if (TF.detalhe && TF.detalhe.id === t.id){
    Object.keys(t).forEach(function(k){ TF.detalhe[k] = t[k]; });
    tfRenderDetalhe(TF.detalhe);
  }
  tfRenderLista();
  /* O painel dos Projetos mostra a mesma tarefa e tambem edita os passos: se
     ficasse com a copia antiga, a mesma tarefa dizia duas coisas em dois
     ecras. */
  if (typeof pjRender === 'function' && typeof PJ === 'object'
      && PJ && PJ.sel && PJ.sel.tipo === 'tarefa' && PJ.sel.id === t.id) pjRender();
}

function tfDuplicar(t){
  var dados = {};
  ['title', 'notes', 'context_id', 'project_id', 'owner_id', 'priority', 'due_on', 'due_time', 'repeat_rule', 'repeat_from',
   'repeat_until', 'reminders', 'tags', 'section', 'subjects', 'documents', 'parent_id'].forEach(function(k){ dados[k] = t[k]; });
  dados.items = (t.items || []).map(function(i){ return { title: i.title }; });
  dados.title = t.title + ' (cópia)';
  apiGestao('/api/gestao/tarefas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) })
    .then(function(d){ G = d; renderGestao(); toast('Tarefa duplicada.'); })
    .catch(function(){ toast('Não deu para duplicar.'); });
}

/* Apagar, venha de onde vier: a lista das Tarefas, a janela do aviso (Hoje,
   Agenda, ecras das areas) ou o painel dos Projetos. A pergunta diz o que se
   perde: numa rotina vai a rotina inteira - as vezes ja pagas ficam no
   historico, e para saltar so esta vez ha o «Não farei». Os documentos
   agarrados nao se apagam: soltam-se e ficam no arquivo. */
function tfApagarPergunta(t){
  var subs = (G.tasks || []).filter(function(x){ return x.parent_id === t.id; }).length;
  var oque = tfTipo(t) === 'pagamento' ? 'o pagamento' : (tfTipo(t) === 'lembrete' ? 'o lembrete' : (tfTipo(t) === 'nota' ? 'a nota' : 'a tarefa'));
  var txt = 'Apagar ' + oque + ' «' + t.title + '»' + (subs ? ' e as ' + subs + ' subtarefas' : '') + '?';
  if (t.repeat_rule) txt += '\n\nÉ uma rotina (' + (t.repeat_label || 'repete') + '): apaga-se a rotina inteira, não só esta vez. ' +
    'As vezes já feitas ficam no histórico. Para saltar só esta vez, usa «Não farei».';
  if ((t.papeis || []).length) txt += '\n\nOs documentos agarrados ficam nos Documentos.';
  txt += '\n\nNão dá para desfazer.';
  return txt;
}
function tfApagarJa(t, depois){
  if (!window.confirm(tfApagarPergunta(t))) return;
  var oque = tfTipo(t) === 'pagamento' ? 'Pagamento apagado.' : 'Tarefa apagada.';
  apiGestao('/api/gestao/tarefas/' + t.id, { method: 'DELETE' })
    .then(function(d){
      G = d;
      if (TF.detalhe && TF.detalhe.id === t.id) tfFecharDetalhe();
      if (depois) depois();
      renderGestao();
      toast(oque);
    })
    .catch(function(e){ toast((e && e.message) || 'Não deu para apagar.'); });
}
function tfApagar(t){ tfApagarJa(t); }

/* ------------------------------------------------------------------ *
 * janelinhas: menu e datas
 * ------------------------------------------------------------------ */

function tfFecharPop(){ document.querySelectorAll('.tf-pop, .tf-menu').forEach(function(p){ p.remove(); }); }

function tfPosicionar(p, ancora){
  document.body.appendChild(p);
  var r = ancora.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  var x = Math.min(r.left, window.innerWidth - w - 12), y = r.bottom + 6;
  if (y + h > window.innerHeight - 12) y = Math.max(12, r.top - h - 6);
  p.style.left = Math.max(12, x) + 'px'; p.style.top = y + 'px';
}

function tfMenu(ancora, ops){
  tfFecharPop();
  var m = el('div', 'tf-menu');
  ops.forEach(function(o){
    var b = el('button', o[2] || '', o[0]); b.type = 'button';
    b.addEventListener('click', function(){ tfFecharPop(); o[1](); });
    m.appendChild(b);
  });
  tfPosicionar(m, ancora);
}

function tfLerRegra(txt){
  var r = {};
  String(txt || '').split(';').forEach(function(p){ var kv = p.split('='); if (kv[0]) r[kv[0]] = kv[1]; });
  return r;
}

function tfPopData(t, ancora){
  tfFecharPop();
  var p = el('div', 'tf-pop');
  var st = { due_on: t.due_on || '', due_time: t.due_time || '', starts_on: t.starts_on || '',
             rule: t.repeat_rule || '', from: t.repeat_from || 'prazo', until: t.repeat_until || '',
             reminders: (t.reminders || []).map(function(r){ return r.min; }) };

  var rap = el('div', 'tf-rapidos');
  [['Hoje', 0], ['Amanhã', 1], ['+7 dias', 7], ['Sem data', null]].forEach(function(o){
    var b = el('button', null, o[0]); b.type = 'button';
    b.addEventListener('click', function(){
      if (o[1] === null){ iD.value = ''; iH.value = ''; } else iD.value = tfISO(tfMais(tfHoje(), o[1]));
      iD.dispatchEvent(new Event('change'));
    });
    rap.appendChild(b);
  });
  p.appendChild(rap);

  p.appendChild(el('label', null, tfTipo(t) === 'nota' ? 'Rever em' : (tfTipo(t) === 'lembrete' ? 'Aparece a' : 'Prazo')));
  var l1 = el('div', 'tf-linha');
  var iD = el('input'); iD.type = 'date'; iD.value = st.due_on;
  var iH = el('input'); iH.type = 'time'; iH.value = st.due_time; iH.style.maxWidth = '110px';
  l1.appendChild(iD); l1.appendChild(iH);
  p.appendChild(l1);

  /* Duracao e fim (16 nov 2026): andam juntos - mudar um acerta o outro.
     O fim so faz sentido com hora; sem hora fica so quanto tempo leva. */
  var semDur = tfTipo(t) === 'nota' || tfTipo(t) === 'lembrete';
  var durMin = t.duration_min || null;
  var sDur, iFD, iFH, lFim;
  if (!semDur){
    p.appendChild(el('label', null, 'Duração'));
    sDur = el('select');
    p.appendChild(sDur);
    lFim = el('div');
    lFim.appendChild(el('label', null, 'Termina'));
    var l2 = el('div', 'tf-linha');
    iFD = el('input'); iFD.type = 'date';
    iFH = el('input'); iFH.type = 'time'; iFH.style.maxWidth = '110px';
    l2.appendChild(iFD); l2.appendChild(iFH);
    lFim.appendChild(l2);
    p.appendChild(lFim);
    var minDe = function(d, h){
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '') || !/^\d{2}:\d{2}$/.test(h || '')) return null;
      return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), +h.slice(0, 2), +h.slice(3, 5)) / 60000;
    };
    var durOps = function(){
      clear(sDur);
      var ops = (typeof EVJ_DURACOES !== 'undefined' ? EVJ_DURACOES : [['', '—']]).filter(function(o){ return o[0] !== 'outra'; });
      if (durMin && !ops.some(function(o){ return o[0] === String(durMin); }))
        ops = ops.concat([[String(durMin), typeof evjDurTxt === 'function' ? evjDurTxt(durMin) : durMin + ' min']])
          .sort(function(a, b){ return Number(a[0] || 0) - Number(b[0] || 0); });
      ops.forEach(function(o){ sDur.appendChild(new Option(o[1], o[0])); });
      sDur.value = durMin ? String(durMin) : '';
    };
    var mostrarFim = function(){
      durOps();
      var ini = minDe(iD.value, iH.value);
      lFim.style.display = ini === null ? 'none' : '';
      iFD.style.borderColor = iFH.style.borderColor = '';
      if (ini === null) return;
      if (!durMin){ iFD.value = iD.value; iFH.value = ''; return; }
      var f = new Date((ini + durMin) * 60000);
      iFD.value = f.toISOString().slice(0, 10); iFH.value = f.toISOString().slice(11, 16);
    };
    var acertaDur = function(){
      var ini = minDe(iD.value, iH.value), fim = minDe(iFD.value, iFH.value);
      if (ini === null || fim === null) return;
      if (fim > ini && fim - ini <= 60 * 24 * 14){ durMin = fim - ini; durOps(); iFD.style.borderColor = iFH.style.borderColor = ''; }
      else iFD.style.borderColor = iFH.style.borderColor = 'var(--bad)';
    };
    sDur.addEventListener('change', function(){ durMin = sDur.value ? Number(sDur.value) : null; mostrarFim(); });
    iFD.addEventListener('change', acertaDur); iFH.addEventListener('change', acertaDur);
    iD.addEventListener('change', mostrarFim); iH.addEventListener('change', mostrarFim);
    mostrarFim();
  }

  p.appendChild(el('label', null, 'Começa (opcional)'));
  var iI = el('input'); iI.type = 'date'; iI.value = st.starts_on;
  p.appendChild(iI);

  // repeticao
  p.appendChild(el('label', null, 'Repete'));
  var r0 = tfLerRegra(st.rule);
  var sR = el('select');
  [['', 'Não repete'], ['DAILY', 'Todos os dias'], ['UTEIS', 'Dias úteis'], ['WEEKLY', 'Semanal'], ['MONTHLY', 'Mensal'], ['YEARLY', 'Anual']]
    .forEach(function(o){ sR.appendChild(new Option(o[1], o[0])); });
  var ehUteis = r0.FREQ === 'WEEKLY' && r0.BYDAY === 'MO,TU,WE,TH,FR';
  sR.value = ehUteis ? 'UTEIS' : (r0.FREQ || '');
  p.appendChild(sR);
  var opR = el('div'); p.appendChild(opR);
  var dias = (r0.BYDAY || '').split(',').filter(Boolean);
  var iInt, iMes, sFrom, iAte;
  function desenharRep(){
    clear(opR);
    var f = sR.value;
    if (!f) return;
    if (f !== 'UTEIS'){
      opR.appendChild(el('label', null, 'A cada'));
      var li = el('div', 'tf-linha');
      iInt = el('input'); iInt.type = 'number'; iInt.min = '1'; iInt.value = r0.INTERVAL || '1'; iInt.style.maxWidth = '70px';
      li.appendChild(iInt);
      li.appendChild(el('span', null, { DAILY: 'dia(s)', WEEKLY: 'semana(s)', MONTHLY: 'mês(es)', YEARLY: 'ano(s)' }[f]));
      opR.appendChild(li);
    }
    if (f === 'WEEKLY'){
      opR.appendChild(el('label', null, 'Nos dias'));
      var bd = el('div', 'tf-dias');
      ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'].forEach(function(c, k){
        var b = el('button', dias.indexOf(c) >= 0 ? 'on' : '', ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'][k]); b.type = 'button';
        b.title = TF_DIAS_SEM[TF_RRULE_DIAS.indexOf(c)];
        b.addEventListener('click', function(){
          if (dias.indexOf(c) >= 0) dias = dias.filter(function(x){ return x !== c; }); else dias.push(c);
          b.classList.toggle('on');
        });
        bd.appendChild(b);
      });
      opR.appendChild(bd);
    }
    if (f === 'MONTHLY'){
      opR.appendChild(el('label', null, 'Dia do mês (vazio = o do prazo)'));
      iMes = el('input'); iMes.type = 'number'; iMes.min = '1'; iMes.max = '31'; iMes.value = r0.BYMONTHDAY || '';
      opR.appendChild(iMes);
    }
    opR.appendChild(el('label', null, 'A próxima conta a partir'));
    sFrom = el('select');
    sFrom.appendChild(new Option('do prazo', 'prazo')); sFrom.appendChild(new Option('do dia em que se conclui', 'conclusao'));
    sFrom.value = st.from;
    opR.appendChild(sFrom);
    opR.appendChild(el('label', null, 'Termina (opcional)'));
    iAte = el('input'); iAte.type = 'date'; iAte.value = st.until;
    opR.appendChild(iAte);
  }
  sR.addEventListener('change', desenharRep);
  desenharRep();

  // lembretes
  p.appendChild(el('label', null, 'Lembretes'));
  var lbox = el('div', 'tf-chips');
  var OPS_H = [[0, 'Na hora'], [-15, '15 min antes'], [-60, '1 hora antes'], [-1440, '1 dia antes']];
  var OPS_D = [[540, 'No dia, 9:00'], [-900, 'Na véspera, 9:00'], [-2340, '2 dias antes, 9:00'], [-9540, '1 semana antes, 9:00']];
  function desenharLemb(){
    clear(lbox);
    (iH.value ? OPS_H : OPS_D).forEach(function(o){
      var b = el('button', 'chip'); b.type = 'button';
      b.setAttribute('aria-pressed', st.reminders.indexOf(o[0]) >= 0 ? 'true' : 'false');
      b.textContent = o[1];
      b.addEventListener('click', function(){
        if (st.reminders.indexOf(o[0]) >= 0) st.reminders = st.reminders.filter(function(x){ return x !== o[0]; });
        else st.reminders.push(o[0]);
        desenharLemb();
      });
      lbox.appendChild(b);
    });
    st.reminders.forEach(function(m){
      if ((iH.value ? OPS_H : OPS_D).some(function(o){ return o[0] === m; })) return;
      var b = el('button', 'chip', tfLembreteTxt(m, !iH.value)); b.type = 'button'; b.setAttribute('aria-pressed', 'true');
      b.addEventListener('click', function(){ st.reminders = st.reminders.filter(function(x){ return x !== m; }); desenharLemb(); });
      lbox.appendChild(b);
    });
  }
  iH.addEventListener('change', desenharLemb);
  desenharLemb();
  p.appendChild(lbox);

  var ac = el('div', 'tf-acoes');
  var bC = el('button', 'btn small', 'Cancelar'); bC.type = 'button'; bC.addEventListener('click', tfFecharPop);
  var bOk = el('button', 'btn small primary', 'Guardar'); bOk.type = 'button';
  bOk.addEventListener('click', function(){
    var f = sR.value, regra = null;
    if (f === 'UTEIS') regra = 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
    else if (f){
      regra = 'FREQ=' + f;
      if (iInt && Number(iInt.value) > 1) regra += ';INTERVAL=' + Number(iInt.value);
      if (f === 'WEEKLY' && dias.length) regra += ';BYDAY=' + dias.join(',');
      if (f === 'MONTHLY' && iMes && iMes.value) regra += ';BYMONTHDAY=' + Number(iMes.value);
    }
    if (regra && !iD.value){ toast('Uma rotina precisa de uma data.'); return; }
    tfFecharPop();
    tfGravar(t.id, {
      due_on: iD.value || null, due_time: iD.value ? (iH.value || null) : null, starts_on: iI.value || null,
      repeat_rule: regra, repeat_from: sFrom ? sFrom.value : 'prazo', repeat_until: regra && iAte ? (iAte.value || null) : null,
      reminders: iD.value ? st.reminders.map(function(m){ return { min: m }; }) : [],
      duration_min: semDur ? (t.duration_min || null) : durMin
    });
  });
  ac.appendChild(bC); ac.appendChild(bOk);
  p.appendChild(ac);
  tfPosicionar(p, ancora);
}

/* ------------------------------------------------------------------ *
 * pagar
 * ------------------------------------------------------------------ */

/* A que tarefas um documento ja esta agarrado. Vem do /api/bootstrap
   (d.tarefas, que inclui os pagamentos ja fechados); as tarefas que o ecra
   tem em memoria completam, para o caso de a lista ser mais velha. */
function tfUsosDoc(doc){
  var usos = (doc.tarefas || []).slice();
  var vistos = {};
  usos.forEach(function(u){ if (u.task_id) vistos[u.task_id] = true; });
  ((window.G && G.tasks) || []).forEach(function(x){
    (x.papeis || []).forEach(function(pp){
      if (pp.id === doc.id && !vistos[x.id]){
        vistos[x.id] = true;
        usos.push({ task_id: x.id, title: x.title, tipo: x.tipo, papel: pp.papel, paid_on: x.paid_on || null });
      }
    });
  });
  return usos;
}
function tfDataCurta(iso){
  if (!iso) return '';
  var d = parseDay(iso);
  return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3) + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
}
function tfUsoTxt(u){
  return (u.tipo === 'pagamento' ? 'pagamento' : 'tarefa') + ' «' + u.title + '»' +
    (u.papel && u.papel !== 'anexo' ? ' como ' + u.papel : '') +
    (u.paid_on ? ', pago a ' + tfDataCurta(u.paid_on) : '');
}

/* A prova de um pagamento escolhe-se entre os papeis do sitio a que ele
   pertence: primeiro os da sub-area (a Cupula Arejada paga com papeis da
   Cupula), depois os do resto da area, e so no fim os outros todos. Um papel
   que ja serviu outro pagamento diz-o, na lista e por baixo dela: pode ser
   de proposito (a fatura de origem de uma rotina), mas nao pode ser por
   engano. */
function tfEscolherDoc(rotulo, escolhidos, t){
  var box = el('div');
  box.appendChild(el('label', null, rotulo));
  var s = el('select');
  s.appendChild(new Option('— nenhum —', ''));

  var ctx = null, cs = (window.G && G.contextos) || [];
  cs.forEach(function(c){ if (t && c.id === t.context_id) ctx = c; });
  var areaId = ctx ? (ctx.parent_id || ctx.id) : null;
  var area = null;
  cs.forEach(function(c){ if (c.id === areaId) area = c; });
  var daArea = {};
  cs.forEach(function(c){ if (c.id === areaId || c.parent_id === areaId) daArea[c.id] = true; });

  var grupos = [];
  if (ctx && ctx.parent_id) grupos.push({ nome: ctx.name, docs: [], teste: function(d){ return d.context_id === ctx.id; } });
  if (area) grupos.push({ nome: ctx && ctx.parent_id ? 'Resto de ' + area.name : area.name, docs: [], teste: function(d){ return daArea[d.context_id]; } });
  grupos.push({ nome: grupos.length ? 'Outros documentos' : null, docs: [], teste: function(){ return true; } });

  var usosDe = {};
  ((window.D && D.documents) || []).forEach(function(doc){
    var outros = tfUsosDoc(doc).filter(function(u){ return !t || u.task_id !== t.id; });
    usosDe[doc.id] = outros;
    for (var i = 0; i < grupos.length; i++){
      if (grupos[i].teste(doc)){ grupos[i].docs.push(doc); break; }
    }
  });

  grupos.forEach(function(g){
    if (!g.docs.length) return;
    /* Os que ainda nao serviram nada primeiro: e ai que costuma estar a prova
       que falta. A ordem de dentro fica a do arquivo (mais recentes primeiro). */
    var livres = g.docs.filter(function(d){ return !usosDe[d.id].length; });
    var usados = g.docs.filter(function(d){ return usosDe[d.id].length; });
    var alvo = s;
    if (g.nome){ alvo = document.createElement('optgroup'); alvo.label = g.nome + ' (' + g.docs.length + ')'; s.appendChild(alvo); }
    livres.concat(usados).forEach(function(doc){
      var dono = pessoa(doc.person_id);
      var extra = [doc.entity, dono ? dono.name : null].filter(Boolean).join(', ');
      var u = usosDe[doc.id];
      var txt = doc.name + (extra ? ' (' + extra + ')' : '') + (u.length ? ' — já em «' + u[0].title + '»' : '');
      var o = new Option(txt, doc.id);
      if (u.length) o.title = 'Já associado a ' + u.map(tfUsoTxt).join('; ');
      alvo.appendChild(o);
    });
  });
  if (escolhidos && escolhidos.length) s.value = escolhidos[0];
  box.appendChild(s);

  var aviso = el('div');
  aviso.style.cssText = 'font-size:.7rem;line-height:1.45;margin-top:4px;color:var(--warn);background:var(--warn-soft);border-radius:6px;padding:5px 7px';
  function avisar(){
    var u = s.value ? (usosDe[Number(s.value)] || []) : [];
    aviso.hidden = !u.length;
    clear(aviso);
    if (!u.length) return;
    aviso.appendChild(document.createTextNode('Este documento já está associado a ' + tfUsoTxt(u[0]) +
      (u.length > 1 ? ' e a mais ' + (u.length - 1) : '') + '.'));
  }
  s.addEventListener('change', avisar);
  avisar();
  box.appendChild(aviso);

  box.valor = function(){ return s.value ? Number(s.value) : null; };
  return box;
}

function tfPopPagar(t, ancora){
  tfFecharPop();
  var p = el('div', 'tf-pop');
  p.style.width = '360px';

  /* A janela pode abrir fora das Tarefas (no ecra de uma area): diz de que
     pagamento se trata, para nao se pagar o que nao se queria. */
  var cab = el('div', null, t.title);
  cab.style.cssText = 'font-weight:500;font-size:.8125rem;color:var(--ink);line-height:1.35';
  p.appendChild(cab);
  var onde = [areaNome(t.context_id), t.payee].filter(Boolean).join(' · ');
  if (onde){
    var od = el('div', null, onde);
    od.style.cssText = 'font-size:.7rem;color:var(--muted);margin-top:2px';
    p.appendChild(od);
  }

  p.appendChild(el('label', null, 'Pago a'));
  var iD = el('input'); iD.type = 'date'; iD.value = t.paid_on || tfDataDoComprovativo(t) || tfISO(tfHoje());
  p.appendChild(iD);

  p.appendChild(el('label', null, 'Valor'));
  var linha = el('div', 'tf-linha');
  var iV = el('input'); iV.type = 'text';
  iV.value = (t.paid_amount != null ? t.paid_amount : (t.amount != null ? t.amount : '')).toString().replace('.', ',');
  iV.placeholder = '0,00';
  var sM = el('select');
  sM.appendChild(new Option('— método —', ''));
  TF_METODOS.forEach(function(m){ sM.appendChild(new Option(m, m)); });
  if (t.payment_method) sM.value = t.payment_method;
  linha.appendChild(iV); linha.appendChild(sM);
  p.appendChild(linha);

  /* Tres papeis por pagamento, cada um no seu campo: o que se pagou (a
     declaracao ou a fatura), a prova de que saiu o dinheiro (comprovativo) e
     a quitacao (recibo). Nos Documentos os tres ficam juntos, pendurados na
     fatura. Antes havia «Recibo ou fatura» num campo so, e uma fatura
     escolhida la ficava gravada como recibo. */
  var fat = tfEscolherDoc('Declaração ou fatura', tfPapel(t, 'fatura'), t);
  var comp = tfEscolherDoc('Comprovativo de pagamento', tfPapel(t, 'comprovativo'), t);
  var rec = tfEscolherDoc('Recibo', tfPapel(t, 'recibo'), t);
  p.appendChild(fat); p.appendChild(comp); p.appendChild(rec);
  var ajuda = el('div', null, 'Sem comprovativo nem recibo o pagamento fica pago na mesma, marcado como «falta comprovativo». Os ficheiros que chegam pela Caixa de entrada aparecem aqui depois de catalogados.');
  ajuda.style.cssText = 'font-size:.7rem;color:var(--muted);margin-top:6px;line-height:1.45';
  p.appendChild(ajuda);

  var lin2 = el('label');
  lin2.style.cssText = 'display:flex;gap:7px;align-items:center;margin-top:10px;color:var(--ink-2);font-size:.78rem';
  var cx = el('input'); cx.type = 'checkbox'; cx.checked = !t.expense_id;
  cx.style.cssText = 'width:15px;height:15px;accent-color:var(--accent)';
  lin2.appendChild(cx);
  lin2.appendChild(document.createTextNode(t.expense_id ? 'Registar outra despesa nas Finanças' : 'Registar a despesa nas Finanças'));
  p.appendChild(lin2);

  /* A mesma despesa pode ir para o Splitwise, no grupo certo, com quem pagou
     e a divisao a vista. O bloco vem do splitwise.js; sem ele, nada muda. */
  var sw = typeof swBlocoPagar === 'function'
    ? swBlocoPagar(t, function(){ return Number(String(iV.value).replace(',', '.')) || 0; }) : null;
  if (sw) p.appendChild(sw.no);

  var ac = el('div', 'tf-acoes');
  var bC = el('button', 'btn small', 'Cancelar'); bC.type = 'button'; bC.addEventListener('click', tfFecharPop);
  var bOk = el('button', 'btn small primary', 'Dar por pago'); bOk.type = 'button';
  bOk.addEventListener('click', function(){
    var docs = [];
    if (fat.valor()) docs.push({ id: fat.valor(), papel: 'fatura' });
    if (comp.valor() && comp.valor() !== fat.valor()) docs.push({ id: comp.valor(), papel: 'comprovativo' });
    if (rec.valor() && rec.valor() !== fat.valor() && rec.valor() !== comp.valor()) docs.push({ id: rec.valor(), papel: 'recibo' });
    var rotina = Boolean(t.repeat_rule);
    tfFecharPop();
    /* Se este pagamento tem email a quem se paga, a janela do email abre
       antes de o pagamento fechar, ja com a data, o valor e os papeis daqui.
       Quem nao tem destinatario segue direto, como sempre. */
    var v = { paid_on: iD.value || null, paid_amount: iV.value || null,
              payment_method: sM.value || null, criar_despesa: cx.checked, documentos: docs };
    var swPedido = sw ? sw.valor() : null;
    var porGravar = { paid_on: v.paid_on, paid_amount: v.paid_amount, documentos: docs };
    var pagar = function(){
      return tfPagarMesmo(t, v, rotina).then(function(){
        /* Depois de pago, e so depois: se o Splitwise falhar, o pagamento
           ficou registado na mesma. */
        if (swPedido && typeof swLancar === 'function'){
          swLancar(t.id, swPedido, {
            descricao: t.title, valor: Number(String(iV.value).replace(',', '.')) || Number(t.amount) || 0,
            data: v.paid_on, detalhe: v.payment_method ? 'Pago por ' + v.payment_method + ' · Farol' : 'Farol'
          });
          if (String(t.splitwise_grupo || '') !== String(swPedido.grupo)) tfGravar(t.id, { splitwise_grupo: swPedido.grupo });
        }
      });
    };
    if (typeof emAntesDeFechar === 'function'){
      emAntesDeFechar(t.id, porGravar, { enviar: 'Enviar e dar por pago', sem: 'Dar por pago sem enviar' })
        .then(pagar, function(){ toast('Ficou por pagar.'); });
    } else pagar();
  });
  ac.appendChild(bC); ac.appendChild(bOk);
  p.appendChild(ac);
  tfPosicionar(p, ancora);
}

/* O registo do pagamento em si, depois de tratado o email. */
function tfPagarMesmo(t, v, rotina){
    var docs = v.documentos || [];
    return apiGestao('/api/tarefas/' + t.id + '/pagar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(v)
    }).then(function(d){
      /* O documento passa a estar agarrado a este pagamento ja, sem esperar
         pelo proximo /api/bootstrap. Numa rotina a prova fica com a copia que
         se fechou, por isso o id nao e o desta tarefa. */
      docs.forEach(function(x){
        var doc = (window.D && D.documents || []).filter(function(y){ return y.id === x.id; })[0];
        if (!doc) return;
        doc.tarefas = (doc.tarefas || []).concat([{ task_id: rotina ? null : t.id, title: t.title, tipo: 'pagamento',
          papel: x.papel, paid_on: v.paid_on }]);
      });
      G = d;
      renderGestao();
      tfDepoisDeFeita(t.id);
      var n = tfPorId(t.id);
      var falta = !docs.some(function(x){ return x.papel !== 'fatura'; }) ? ' Falta o comprovativo.' : '';
      toast(rotina && n && !tfFechada(n)
        ? 'Pago. Próximo: ' + tfDataTxt(n.due_on) + '.' + falta
        : 'Pagamento registado.' + falta);
    }).catch(function(e){ toast(e.message || 'Não deu para registar o pagamento.'); });
}

/* ------------------------------------------------------------------ *
 * lembretes no browser, enquanto o Farol estiver aberto
 * ------------------------------------------------------------------ */

function tfAvisos(){
  if (!('Notification' in window)) return;
  setInterval(tfVerAvisos, 60000);
  setTimeout(tfVerAvisos, 5000);
}
function tfVerAvisos(){
  if (Notification.permission !== 'granted') return;
  var agora = Date.now();
  var dados;
  try { dados = JSON.parse(localStorage.getItem('tfAvisados') || '{}'); } catch (e){ dados = {}; }
  tfAbertas().forEach(function(t){
    if (!t.due_on || !(t.reminders || []).length) return;
    var d = parseDay(t.due_on);
    if (t.due_time){ var hm = t.due_time.split(':'); d.setHours(+hm[0], +hm[1]); }
    t.reminders.forEach(function(r){
      var quando = d.getTime() + r.min * 60000;
      var chave = t.id + '|' + t.due_on + '|' + r.min;
      if (quando <= agora && agora - quando < 6 * 3600000 && !dados[chave]){
        dados[chave] = agora;
        try { new Notification(t.title, { body: tfDataTxt(t.due_on, t.due_time), tag: chave }); } catch (e){}
      }
    });
  });
  try { localStorage.setItem('tfAvisados', JSON.stringify(dados)); } catch (e){}
}
function tfPedirAvisos(){
  if (!('Notification' in window)) return toast('Este browser não mostra avisos.');
  Notification.requestPermission().then(function(p){
    toast(p === 'granted' ? 'Avisos ligados: os lembretes aparecem enquanto o Farol estiver aberto.' : 'Avisos desligados.');
    tfRenderSide();
  });
}

var _tfSideOrig = tfRenderSide;
tfRenderSide = function(){
  _tfSideOrig();
  if ('Notification' in window && Notification.permission === 'default'){
    var b = el('button', null); b.type = 'button';
    b.appendChild(tfIcone('sino')); b.appendChild(document.createTextNode('Ligar avisos'));
    b.style.marginTop = '10px';
    b.addEventListener('click', tfPedirAvisos);
    $('tfSide').appendChild(b);
  }
};

if (window.G && G.tasks && G.tasks.length) tfRender();

/* As despesas do extrato do cartão da empresa, dentro da tarefa do envio. */
function tfReembolsoCA(t, mes, ano, ids){
  var sec = el('div', 'tf-sec');
  var lbl = el('div', 'tf-lbl', 'Despesas a reembolsar pelo CA');
  sec.appendChild(lbl);
  var caixa = el('div');
  caixa.appendChild(el('p', 'tf-ext-nota', 'A ler…'));
  sec.appendChild(caixa);
  var qs = ids ? 'ids=' + ids : 'ano=' + ano + '&mes=' + mes;
  var desenhar = function(){
    apiGestao('/api/financas/reembolso-ca?' + qs).then(function(d){
      clear(caixa);
      var ms = d.movimentos || [];
      lbl.textContent = 'Despesas a reembolsar pelo CA · ' + tfEuros(d.total || 0);
      caixa.appendChild(el('p', 'tf-ext-nota', (ids ? 'As despesas escolhidas para este pedido (Finanças › Movimentos › «Reembolso CA»). ' : 'Pagas do teu bolso com talões de ' + String(mes).padStart(2, '0') + '/' + ano + ' e marcadas como despesa de representação do Crédito Agrícola. ') +
        (d.documentos || []).length + ' talão(ões) agarrado(s).'));
      if (!ms.length) { caixa.appendChild(el('p', 'tf-ext-nota', 'Sem despesas neste mês.')); return; }
      ms.forEach(function(m){
        var ok = m.estado === 'apresentado';
        var l = el('div', 'tf-it tf-ext' + (ok ? ' done' : ''));
        l.appendChild(el('span', 'tf-ext-data', tfDataCurta(m.data)));
        l.appendChild(el('span', 'tf-ext-nome', m.nome + ' · ' + m.tipo));
        l.appendChild(el('span', 'tf-ext-val', tfEuros(m.valor_ca)));
        l.appendChild(el('span', 'tf-ext-pe ' + (ok ? 'ok' : ''), ok ? 'Apresentada' : 'Por apresentar'));
        caixa.appendChild(l);
      });
      var bar = el('div', 'tf-ext-bar');
      var ver = el('a', 'btn small', 'Ver formulário');
      ver.href = '/api/financas/reembolso-ca/formulario.pdf?' + qs; ver.target = '_blank'; ver.rel = 'noopener';
      bar.appendChild(ver);
      var prep = el('button', 'btn small primary', 'Anexar formulário e talões à tarefa');
      prep.type = 'button'; prep.style.marginLeft = '6px';
      prep.addEventListener('click', function(){
        prep.disabled = true;
        var nome = d.ficheiro || (ano + '.' + String(mes).padStart(2, '0') + ' Reembolso de Despesas - 1158 Marco Bastos.pdf');
        fetch('/api/financas/reembolso-ca/formulario.pdf?' + qs, { credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error(); return r.blob(); })
          .then(function(b){ var fd = new FormData(); fd.append('ficheiro', new File([b], nome, { type: 'application/pdf' })); fd.append('papel', 'anexo');
            return fetch('/api/tarefas/' + t.id + '/anexo', { method: 'POST', body: fd, credentials: 'same-origin' }); })
          .then(function(){ return Promise.all((d.documentos || []).map(function(doc){
            return apiGestao('/api/documentos/' + doc.id + '/relacionar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'tarefa', item_id: t.id, papel: 'fatura' }) }).catch(function(){}); })); })
          .then(function(){ toast('Formulário e ' + (d.documentos || []).length + ' talão(ões) anexados.'); if (typeof tfAbrir === 'function') tfAbrir(t.id); })
          .catch(function(){ prep.disabled = false; toast('Não deu para anexar.'); });
      });
      bar.appendChild(prep);
      var falta = ms.filter(function(m){ return m.estado !== 'apresentado'; }).map(function(m){ return m.id; });
      if (falta.length) {
        var bt = el('button', 'btn small', 'Marcar como apresentadas (' + falta.length + ')');
        bt.type = 'button'; bt.style.marginLeft = '6px';
        bt.addEventListener('click', function(){ bt.disabled = true;
          apiGestao('/api/financas/movimentos/reembolsar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: falta, empresa_id: d.empresa, estado: 'apresentado' }) })
            .then(function(){ toast('Despesas marcadas como apresentadas.'); desenhar(); }, function(){ bt.disabled = false; toast('Não deu para mudar o estado.'); }); });
        bar.appendChild(bt);
      }
      caixa.appendChild(bar);
    }).catch(function(){ clear(caixa); caixa.appendChild(el('p', 'tf-ext-nota', 'Não foi possível ler as despesas.')); });
  };
  desenhar();
  return sec;
}
function tfDespesasDoExtrato(t, mes, ano){
  var sec = el('div', 'tf-sec');
  var lbl = el('div', 'tf-lbl', 'Despesas do extrato');
  sec.appendChild(lbl);
  var caixa = el('div');
  caixa.appendChild(el('p', 'tf-ext-nota', 'A ler…'));
  sec.appendChild(caixa);
  var p2 = function(n){ return String(n).padStart(2, '0'); };
  var ant = mes === 1 ? [ano - 1, 12] : [ano, mes - 1];
  var de = ant[0] + '-' + p2(ant[1]) + '-28', ate = ano + '-' + p2(mes) + '-27';
  var desenhar = function(){
    apiGestao('/api/financas/base').then(function(b){
      /* O cartão da empresa: uma conta-cartão com empresa (o MC Corporate). */
      var cs = (b.contas || []).filter(function(c){ return c.empresa_id && c.ativo && /cart/i.test((c.tipo || '') + ' ' + (c.nome || '')); });
      if (!cs.length) { clear(caixa); caixa.appendChild(el('p', 'tf-ext-nota', 'Não encontrei a conta do cartão da empresa no Farol.')); return null; }
      var c = cs[0];
      return apiGestao('/api/financas/movimentos?conta=' + c.id + '&de=' + de + '&ate=' + ate + '&limite=500&ambito=tudo').then(function(r){
        var ms = (r.movimentos || []).filter(function(m){ return Number(m.valor) < 0; })
          .sort(function(a, b2){ return a.data < b2.data ? -1 : a.data > b2.data ? 1 : a.id - b2.id; });
        clear(caixa);
        var feitas = ms.filter(function(m){ return m.repres_estado === 'apresentada'; }).length;
        var soma = ms.reduce(function(s2, m){ return s2 + Math.abs(Number(m.valor)); }, 0);
        lbl.textContent = 'Despesas do extrato · ' + feitas + '/' + ms.length + ' apresentadas';
        caixa.appendChild(el('p', 'tf-ext-nota', c.nome + ' · ' + tfDataCurta(de) + ' a ' + tfDataCurta(ate) + ' · ' + tfEuros(soma)));
        if (!ms.length) { caixa.appendChild(el('p', 'tf-ext-nota', 'Sem compras neste período.')); return; }
        var mudar = function(ids, estado, btn){
          if (btn) btn.disabled = true;
          return apiGestao('/api/financas/movimentos/reembolsar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: ids, empresa_id: c.empresa_id, estado: estado }) })
            .then(function(){ toast(ids.length + (ids.length === 1 ? ' despesa' : ' despesas') + (estado === 'apresentada' ? ' apresentada' + (ids.length === 1 ? '' : 's') : ' por apresentar') + '.'); desenhar(); })
            .catch(function(){ if (btn) btn.disabled = false; toast('Não deu para mudar o estado.'); });
        };
        ms.forEach(function(m){
          var ok = m.repres_estado === 'apresentada';
          var l = el('div', 'tf-it tf-ext' + (ok ? ' done' : ''));
          l.appendChild(tfCaixa({ status: ok ? 'concluida' : 'aberta' }, function(){ mudar([m.id], ok ? 'registada' : 'apresentada'); }));
          var nome = el('span', 'tf-ext-nome', (m.titulo || m.descricao || '').replace(/\s*\d{7}\/\d+\s*$/, ''));
          l.appendChild(el('span', 'tf-ext-data', tfDataCurta(m.data)));
          l.appendChild(nome);
          l.appendChild(el('span', 'tf-ext-val', tfEuros(Math.abs(Number(m.valor)))));
          l.appendChild(el('span', 'tf-ext-pe ' + (ok ? 'ok' : ''), ok ? 'Apresentada' : 'Por apresentar'));
          caixa.appendChild(l);
        });
        var falta = ms.filter(function(m){ return m.repres_estado !== 'apresentada'; }).map(function(m){ return m.id; });
        var bar = el('div', 'tf-ext-bar');
        if (falta.length) {
          var bt = el('button', 'btn small primary', 'Marcar todas como apresentadas (' + falta.length + ')');
          bt.type = 'button';
          bt.addEventListener('click', function(){ mudar(falta, 'apresentada', bt); });
          bar.appendChild(bt);
        } else bar.appendChild(el('span', 'tf-ext-nota', 'Todas apresentadas.'));
        caixa.appendChild(bar);
      });
    }).catch(function(){ clear(caixa); caixa.appendChild(el('p', 'tf-ext-nota', 'Não foi possível ler as despesas.')); });
  };
  desenhar();
  if (!document.getElementById('tf-ext-css')) {
    var st = document.createElement('style'); st.id = 'tf-ext-css';
    st.textContent = '.tf-ext{gap:8px;align-items:center;font-size:.8125rem}.tf-ext-data{font-family:var(--mono);color:var(--muted);min-width:52px}' +
      '.tf-ext-nome{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tf-ext-val{font-family:var(--mono);min-width:72px;text-align:right}' +
      '.tf-ext-pe{font-size:.6875rem;padding:2px 8px;border-radius:999px;background:var(--warn-soft);white-space:nowrap}.tf-ext-pe.ok{background:var(--good-soft,#e3f3ea)}' +
      '.tf-ext-ok{color:var(--good,#2e7d4f)}.tf-ext-falta{color:var(--bad,#b3261e)}.tf-ext-nota{font-size:.75rem;color:var(--muted);margin:2px 0 6px}' +
      '.tf-ext-bar{margin-top:8px}.tf-it.tf-ext.done .tf-ext-nome{text-decoration:none;opacity:.7}';
    document.head.appendChild(st);
  }
  return sec;
}
