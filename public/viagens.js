'use strict';
/* Farol - as viagens (25 dez 2026).
 *
 * Viagens e lazer ganha um separador proprio, a seguir a Visao geral:
 *
 *   Viagens - uma viagem de cada vez: capa, contagem, numeros e cinco paginas
 *             (Roteiro, Reservas, Despesas, Listas, Contactos).
 *
 * Roteiro: dia a dia, com horas, fotografias, mapa e um visto no que ja se
 * fez. Cada dia mostra a previsao do tempo (Open-Meteo) nos sitios da viagem e
 * troca-se com outro dia num toque. Pagar uma reserva lanca a despesa.
 *
 * No Hoje aparece um aviso quando a viagem esta a menos de uma semana.
 *
 * Embrulha o aeRenderArea como o emergencia.js e usa as janelas dele
 * (seJanela, seCampo, seBotao). Dados em /api/viagens (src/viagens.js).
 */

var VG = { d: null, aLer: false, id: null, pag: 'roteiro', dia: null, aba: undefined, tempo: {}, a: null, erro: null };
var VG_PAGS = [['roteiro', 'Roteiro'], ['reservas', 'Reservas'], ['despesas', 'Despesas'], ['listas', 'Listas'], ['contactos', 'Contactos']];
var VG_EST = { a_tratar: ['A tratar', 'mau'], pedida: ['À espera', 'meio'], confirmada: ['Confirmada', 'ok'], nao_precisa: ['Não é preciso', 'neutro'] };
var VG_RES = [['voo', 'Voo'], ['hotel', 'Alojamento'], ['carro', 'Carro'], ['transfer', 'Transfer'], ['seguro', 'Seguro'], ['atividade', 'Atividade'], ['restaurante', 'Restaurante'], ['outro', 'Outro']];
var VG_DESP = ['Refeições', 'Carro e combustível', 'Transportes', 'Atividades', 'Compras', 'Alojamento', 'Voos', 'Seguro', 'Outros'];
var VG_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
var VG_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

var VG_CSS = [
  '.vg{display:flex;flex-direction:column;gap:14px}',
  '.vg-quais{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
  '.vg-chip{font:inherit;font-size:.8rem;font-weight:600;min-height:36px;padding:0 13px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer;white-space:nowrap}',
  '.vg-chip.on{background:var(--ink);border-color:var(--ink);color:var(--surface)}',
  '.vg-chip small{font-weight:500;opacity:.75;margin-left:5px}',
  '.vg-capa{position:relative;border-radius:14px;overflow:hidden;min-height:230px;display:flex;align-items:flex-end;background:#14213D center/cover no-repeat;color:#fff}',
  '.vg-capa::before{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(10,18,36,.88) 0,rgba(10,18,36,.45) 55%,rgba(10,18,36,.1) 100%)}',
  '.vg-capa > div{position:relative;padding:18px 20px;width:100%;display:flex;flex-wrap:wrap;gap:10px 20px;align-items:flex-end;justify-content:space-between}',
  '.vg-capa h2{font-size:1.6rem;font-weight:700;color:#fff;margin:0}',
  '.vg-capa p{margin:2px 0 0;font-size:.9rem;color:#E6EAF2}',
  '.vg-capa .vg-falta{font-size:1.05rem;font-weight:700;background:#F3C27A;color:#3D2503;border-radius:999px;padding:6px 14px;white-space:nowrap}',
  '.vg-capa .vg-ed{font:inherit;font-size:.8rem;font-weight:600;min-height:36px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.5);background:rgba(10,18,36,.45);color:#fff;cursor:pointer}',
  '.vg-capa .vg-cred{position:absolute;top:8px;right:12px;padding:2px 7px;width:auto;display:block;font-size:.68rem;color:#fff;background:rgba(10,18,36,.6);border-radius:6px}',
  '.vg-lado{display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
  '.vg-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}',
  '.vg-kpis button.se-kpi{font:inherit;text-align:left;cursor:pointer;color:inherit}',
  '.vg-kpis button.se-kpi:hover{border-color:var(--accent)}',
  '.vg-kpis .se-kpi b{font-size:1.3rem}',
  '.vg-aviso{border:1px solid #F1C9A6;background:var(--surface);border-radius:12px;padding:12px 16px}',
  '.vg-aviso > b{display:block;font-size:.88rem;margin-bottom:4px}',
  '.vg-aviso button{display:flex;gap:10px;justify-content:space-between;width:100%;font:inherit;font-size:.84rem;text-align:left;padding:7px 0;border:0;border-top:1px solid var(--line-soft);background:none;color:var(--ink);cursor:pointer}',
  '.vg-aviso button span{color:var(--warn);font-weight:600;white-space:nowrap}',
  '.vg-pags{display:flex;gap:4px;overflow-x:auto;border-bottom:1px solid var(--line);scrollbar-width:none}',
  '.vg-pags button{font:inherit;font-size:.875rem;font-weight:600;color:var(--muted);min-height:44px;padding:0 14px;border:0;border-bottom:2px solid transparent;background:none;cursor:pointer;white-space:nowrap}',
  '.vg-pags button.on{color:var(--ink);border-bottom-color:var(--ink)}',
  '.vg-fila{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:thin}',
  '.vg-fila .vg-chip{min-height:40px;flex:none}',
  '.vg-dia{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden}',
  '.vg-dia.hoje{border-color:#F3C27A;box-shadow:0 0 0 1px #F3C27A}',
  '.vg-dia > header{padding:14px 16px 12px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;border-bottom:1px solid var(--line-soft)}',
  '.vg-dia h3{margin:0;font-size:1.05rem;font-weight:700}',
  '.vg-dia .q{font-size:.76rem;font-weight:600;color:var(--muted)}',
  '.vg-dia .tit{flex:1 1 200px;min-width:0}',
  '.vg-dia .ac{display:flex;gap:6px}',
  '.vg-dia .ac button{font:inherit;font-size:.78rem;font-weight:600;min-height:36px;padding:0 11px;border-radius:9px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}',
  '.vg-tempo{display:flex;gap:6px;flex-wrap:wrap}',
  '.vg-tempo span{font-size:.76rem;background:var(--surface-2);border:1px solid var(--line-soft);border-radius:8px;padding:4px 8px;white-space:nowrap}',
  '.vg-tempo span.mau{background:var(--warn-soft);color:var(--warn);border-color:transparent}',
  '.vg-nota{margin:0;padding:10px 16px;font-size:.82rem;line-height:1.5;background:var(--surface-2);border-bottom:1px solid var(--line-soft);white-space:pre-line;color:var(--ink-2)}',
  '.vg-i{display:grid;grid-template-columns:44px 52px minmax(0,1fr) auto;gap:4px 8px;padding:12px 16px 12px 8px;border-top:1px solid var(--line-soft);align-items:start}',
  '.vg-dia > header + .vg-i,.vg-nota + .vg-i{border-top:0}',
  '.vg-i.prox{background:var(--warn-soft)}',
  '.vg-v{width:44px;height:44px;display:flex;align-items:center;justify-content:center;margin:-10px 0 0;cursor:pointer}',
  '.vg-v input{width:22px;height:22px;margin:0;accent-color:#2F7D4F;cursor:pointer}',
  '.vg-h{font-variant-numeric:tabular-nums;font-weight:700;font-size:.86rem;padding-top:2px}',
  '.vg-t{min-width:0}',
  '.vg-t b{display:block;font-size:.94rem;font-weight:600;line-height:1.35;overflow-wrap:anywhere}',
  '.vg-t p{margin:3px 0 0;font-size:.82rem;line-height:1.5;color:var(--muted);white-space:pre-line;overflow-wrap:anywhere}',
  '.vg-t .m{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:4px;font-size:.8rem}',
  '.vg-t .m a{color:var(--accent-ink);font-weight:600;text-decoration:underline;text-underline-offset:2px;padding:4px 0}',
  '.vg-t .m span{color:var(--muted);padding:4px 0}',
  '.vg:not(.passada) .vg-i.feito .vg-t b{text-decoration:line-through;text-decoration-thickness:1px}',
  '.vg:not(.passada) .vg-i.feito .vg-t,.vg:not(.passada) .vg-i.feito .vg-h,.vg:not(.passada) .vg-i.feito .vg-foto{opacity:.55}',
  '.vg-dir{display:flex;gap:4px;align-items:flex-start}',
  '.vg-foto{margin:0;width:190px}',
  '.vg-foto img{display:block;width:190px;height:120px;object-fit:cover;border-radius:10px;background:var(--line-soft)}',
  '.vg-foto a.c{display:block;font-size:.66rem;color:var(--muted);margin-top:3px;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.vg-mais{font:inherit;width:40px;height:40px;margin-top:-8px;border-radius:9px;border:1px solid transparent;background:none;color:var(--muted);font-size:1.15rem;cursor:pointer;flex:none}',
  '.vg-mais:hover{border-color:var(--line);color:var(--ink)}',
  '.vg-cx{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden}',
  '.vg-cx > header{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 16px;border-bottom:1px solid var(--line-soft)}',
  '.vg-cx > header h4{margin:0;font-size:.95rem;font-weight:700}',
  '.vg-cx > header small{color:var(--muted);font-size:.78rem}',
  '.vg-l{display:flex;gap:10px;align-items:center;padding:10px 8px 10px 16px;border-top:1px solid var(--line-soft)}',
  '.vg-cx > header + .vg-l{border-top:0}',
  '.vg-l .vg-t{flex:1 1 auto}',
  '.vg-l .vg-mais{margin-top:0}',
  '.vg-cal{font:inherit;font-size:.82rem;font-weight:600;color:#fff;background:none;border:0;padding:8px 0 0;min-height:36px;cursor:pointer;text-align:left;text-decoration:underline;text-underline-offset:3px}',
  '.vg-l .val{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;font-size:.92rem}',
  '.vg-l .vg-v{flex:none;margin:-6px -4px -6px -12px}',
  '.vg-l.feito .vg-t b{text-decoration:line-through;opacity:.55}',
  '.vg-res{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto 40px;gap:8px 12px;align-items:center;padding:12px 8px 12px 16px;border-top:1px solid var(--line-soft)}',
  '.vg-cx > header + .vg-res{border-top:0}',
  '.vg-res select{font:inherit;font-size:.76rem;font-weight:700;min-height:36px;border-radius:999px;border:1px solid transparent;padding:0 10px;cursor:pointer}',
  '.vg-res select.ok{background:#DDF1E5;color:#1F6440}.vg-res select.meio{background:#FBEFD9;color:#7A5A1E}.vg-res select.mau{background:#FBE1E1;color:#9B1C1C}.vg-res select.neutro{background:#EEEBE4;color:#5B6478}',
  '.vg-res .val{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right;min-width:66px}',
  '.vg-pago{display:inline-flex;gap:6px;align-items:center;font-size:.8rem;min-height:36px;cursor:pointer;white-space:nowrap}',
  '.vg-pago input{width:18px;height:18px;margin:0;accent-color:#2F7D4F}',
  '.vg-novo{display:grid;grid-template-columns:110px minmax(0,1fr) 170px 150px auto;gap:8px;padding:14px 16px;background:var(--surface);border:1px solid var(--line);border-radius:14px}',
  '.vg-novo.um{grid-template-columns:minmax(0,1fr) auto;border:0;border-top:1px solid var(--line-soft);border-radius:0;padding:10px 16px}',
  '.vg-novo input,.vg-novo select{font:inherit;font-size:.9rem;min-height:42px;padding:0 11px;border-radius:10px;border:1px solid var(--line);background:var(--ground);color:var(--ink);min-width:0;width:100%;box-sizing:border-box}',
  '.vg-dois{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}',
  '.vg-cat{padding:9px 16px;border-top:1px solid var(--line-soft);font-size:.84rem}',
  '.vg-cat div:first-child{display:flex;justify-content:space-between;margin-bottom:5px}',
  '.vg-quem-r{font-size:.8125rem;color:var(--muted);margin-bottom:6px}',
  '.vg-acoes{display:flex;flex-wrap:wrap;gap:8px}',
  '.se-dlg.vg-larga{width:min(40rem,calc(100vw - 16px))}',
  '.vg-sug{max-height:min(60vh,520px);overflow:auto;margin:0 -4px;padding:0 4px}',
  '.se-dlg .vg-sug-l{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:10px;align-items:center;flex-direction:row;padding:9px 0;border-top:1px solid var(--line-soft);cursor:pointer;color:var(--ink);font-weight:400}',
  '.se-dlg .vg-sug-l input{width:18px;height:18px;min-height:0;margin:0;padding:0;accent-color:#2F7D4F}',
  '.vg-sug-l b{display:block;font-size:.875rem;font-weight:600;overflow-wrap:anywhere}.vg-sug-l small{display:block;font-size:.75rem;color:var(--muted)}',
  '.vg-sug-l .val{font-size:.875rem;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}',
  '.vg-sug summary{padding:12px 0 8px;font-size:.8125rem;font-weight:600;cursor:pointer;color:var(--muted)}',
  '.vg-vazio{margin:0;padding:18px 16px;color:var(--muted);font-size:.875rem;line-height:1.5}',
  '.vg-rod{margin:0;color:var(--muted);font-size:.76rem;line-height:1.5}',
  '.vg-hoje{display:flex;align-items:center;justify-content:space-between;gap:14px;background:var(--surface);border:1px solid #F3C27A;border-radius:12px;padding:12px 16px;margin:0 0 14px}',
  '.vg-hoje b{display:block;font-size:.92rem}.vg-hoje span{font-size:.82rem;color:var(--muted)}',
  '@media (max-width:900px){.vg-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.vg-dois{grid-template-columns:1fr}',
  '  .vg-novo:not(.um){grid-template-columns:1fr 1fr}.vg-novo:not(.um) .larg{grid-column:1 / -1}}',
  '@media (max-width:640px){',
  '  .vg-capa{min-height:200px}.vg-capa h2{font-size:1.3rem}',
  '  .vg-i{grid-template-columns:40px 46px minmax(0,1fr) 40px;padding:12px 8px 12px 2px}',
  '  .vg-dir{display:contents}.vg-foto{grid-column:3 / 5;grid-row:2;width:auto;padding-right:8px}',
  '  .vg-foto img{width:100%;height:170px}.vg-dir .vg-mais{grid-column:4;grid-row:1}',
  '  .vg-res{grid-template-columns:auto auto 1fr 40px}.vg-res .vg-t{grid-column:1 / 4}.vg-res .vg-mais{grid-column:4;grid-row:1}.vg-res .val{grid-column:3 / 5;padding-right:8px}',
  '}'
].join('\n');

function vgEstilo(){
  if (typeof seEstilo === 'function') seEstilo();
  if (document.getElementById('vgCss')) return;
  var st = document.createElement('style'); st.id = 'vgCss'; st.textContent = VG_CSS;
  document.head.appendChild(st);
}

/* ------------------------------ pequenas ajudas ------------------------------ */
function vgHoje(){ return iso(new Date()); }
function vgCurta(d){ var x = parseDay(d); return x.getDate() + ' ' + VG_MESES[x.getMonth()]; }
function vgSemana(d){ return VG_DIAS[parseDay(d).getDay()]; }
function vgEur(n){ return Number(n || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
function vgDiasDe(v){
  var r = [], d = parseDay(v.inicio);
  for (var n = 0; n < 120 && iso(d) <= v.fim; n++){ r.push(iso(d)); d = addDays(d, 1); }
  return r;
}
function vgDe(v, tipo){ return v.itens.filter(function(i){ return i.tipo === tipo; }); }
function vgSoma(l){ return l.reduce(function(s, i){ return s + Number(i.valor || 0); }, 0); }
function vgBtn(txt, cls, fn){ var b = el('button', cls, txt); b.type = 'button'; b.addEventListener('click', fn); return b; }
function vgViagem(){
  var vs = (VG.d && VG.d.viagens) || [];
  return vs.filter(function(v){ return v.id === VG.id; })[0] || null;
}
/* A viagem que interessa: a que decorre, a proxima, ou a ultima. */
function vgEscolher(){
  var h = vgHoje(), vs = (VG.d && VG.d.viagens) || [];
  if (vgViagem()) return;
  var vivas = vs.filter(function(v){ return v.fim >= h; }).sort(function(a, b){ return a.inicio < b.inicio ? -1 : 1; });
  VG.id = (vivas[0] || vs[0] || {}).id || null;
  vgDiaInicial();
}
function vgDiaInicial(){
  var v = vgViagem(), h = vgHoje();
  VG.dia = v && h >= v.inicio && h <= v.fim ? h : null;
}

/* ------------------------------ os dados ------------------------------ */
function vgAceitar(d){
  VG.d = d; VG.erro = null; VG.lidoEm = Date.now();
  vgEventoNoEcra(d);
  if (d.id) { VG.id = d.id; vgDiaInicial(); }
  vgEscolher();
  vgAviso();
  vgRender();
}
/* O evento da viagem mudou no servidor: a Agenda do ecra fica igual. */
function vgEventoNoEcra(d){
  var sai = d.evento_apagado || (d.evento && d.evento.id);
  if (!sai || !window.D) return;
  D.events = (D.events || []).filter(function(x){ return x.id !== sai; }).concat(d.evento ? [d.evento] : []);
  D.events.sort(function(x, y){ return x.day < y.day ? -1 : x.day > y.day ? 1 : String(x.at || '').localeCompare(String(y.at || '')); });
  if (typeof renderAll === 'function') { try { renderAll(); } catch (e) { console.error('[farol] viagens agenda', e); } }
}
function vgNomes(ids){
  var ps = typeof evjPessoas === 'function' ? evjPessoas() : [];
  var l = (ids || []).map(function(id){ var p = ps.filter(function(x){ return x.id === id; })[0]; return p ? p.name : null; }).filter(Boolean);
  return l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0] || '';
}
function vgAbrirEvento(v){
  if (typeof evAbrirId === 'function') evAbrirId(v.evento.id);
}
/* Os movimentos do evento, nas Financas. */
function vgVerMovimentos(v){
  if (!window.FN) return;
  FN.aba.financas = 'movimentos'; FN.mov.evento = String(v.evento.id); FN.mov.eventoNome = v.evento.title; FN.mov.periodo = 'tudo'; FN.mov.estado = '';
  show('financas'); if (window.fnRender) fnRender('financas');
}
function vgCarregar(){
  if (VG.aLer) return;
  VG.aLer = true;
  apiGestao('/api/viagens').then(function(d){
    var primeira = !VG.d;
    VG.aLer = false;
    vgAceitar(d);
    if (primeira && VG.a && typeof aeRenderArea === 'function') aeRenderArea(VG.a);
  }).catch(function(e){
    VG.aLer = false; VG.erro = e.message || 'Não foi possível ler as viagens.';
    vgRender();
  });
}
function vgPedir(url, corpo, metodo){
  return apiGestao(url, { method: metodo || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) })
    .then(function(d){ vgAceitar(d); return d; });
}
function vgFalhou(e){ toast(e.message || 'Não foi possível gravar.'); vgRender(); }
function vgMudar(i, corpo){ return vgPedir('/api/viagens/itens/' + i.id, corpo, 'PATCH').catch(vgFalhou); }

/* A previsao do tempo, direta da Open-Meteo: 16 dias, sem chave. */
function vgLerTempo(v){
  if (!v.pontos || !v.pontos.length || v.fim < vgHoje()) return;
  var t = VG.tempo[v.id];
  if (t && (t.aLer || Date.now() - t.quando < 30 * 60000)) return;
  VG.tempo[v.id] = { aLer: true, quando: Date.now(), dias: t ? t.dias : null };
  var u = 'https://api.open-meteo.com/v1/forecast?latitude=' + v.pontos.map(function(p){ return p.lat; }).join(',') +
    '&longitude=' + v.pontos.map(function(p){ return p.lon; }).join(',') +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max&timezone=auto&forecast_days=16';
  fetch(u).then(function(r){ if (!r.ok) throw new Error('tempo ' + r.status); return r.json(); }).then(function(d){
    var l = Array.isArray(d) ? d : [d], dias = {};
    l.forEach(function(x, k){
      x.daily.time.forEach(function(dia, n){
        (dias[dia] = dias[dia] || []).push({
          nome: v.pontos[k].nome, cod: x.daily.weather_code[n], max: x.daily.temperature_2m_max[n], min: x.daily.temperature_2m_min[n],
          chuva: x.daily.precipitation_probability_max[n], raj: x.daily.wind_gusts_10m_max[n]
        });
      });
    });
    VG.tempo[v.id] = { aLer: false, quando: Date.now(), dias: dias };
    vgRender();
  }).catch(function(e){ VG.tempo[v.id] = { aLer: false, quando: Date.now(), dias: t ? t.dias : null }; console.warn('[farol] tempo', e); });
}
function vgCeu(c){
  return c <= 1 ? '☀️' : c === 2 ? '⛅' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 57 ? '🌦️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️';
}

/* ------------------------------ a pagina ------------------------------ */
/* Redesenha sem mexer no sitio onde se estava: marcar um visto a meio do
   roteiro nao pode atirar a pagina para o topo. */
function vgRender(){
  var card = document.querySelector('#view-viagens .vg');
  if (!card) return;
  var y = window.scrollY, x = {};
  ['.vg-pags', '.vg-fila'].forEach(function(q){ var n = card.querySelector(q); if (n) x[q] = n.scrollLeft; });
  card.style.minHeight = card.offsetHeight + 'px';
  vgDesenhar(card);
  card.style.minHeight = '';
  Object.keys(x).forEach(function(q){ var n = card.querySelector(q); if (n) n.scrollLeft = x[q]; });
  if (window.scrollY !== y) window.scrollTo(0, y);
}
function vgDesenhar(card){
  clear(card);
  card.classList.remove('passada');
  if (!VG.d){
    card.appendChild(el('p', 'mo-vazio', VG.erro || 'A ler as viagens…'));
    if (VG.erro) card.appendChild(vgBtn('Tentar outra vez', 'btn', function(){ VG.erro = null; vgCarregar(); vgRender(); }));
    return;
  }
  var quais = el('div', 'vg-quais');
  VG.d.viagens.forEach(function(v){
    var b = vgBtn(v.nome, 'vg-chip' + (v.id === VG.id ? ' on' : ''), function(){ VG.id = v.id; VG.pag = 'roteiro'; vgDiaInicial(); vgRender(); });
    b.appendChild(el('small', null, v.inicio.slice(0, 4)));
    b.setAttribute('aria-pressed', v.id === VG.id ? 'true' : 'false');
    quais.appendChild(b);
  });
  quais.appendChild(vgBtn('+ Nova viagem', 'vg-chip', function(){ vgEditarViagem(null); }));
  card.appendChild(quais);
  var v = vgViagem();
  if (!v){
    var vz = el('div', 'vg-cx');
    vz.appendChild(el('p', 'vg-vazio', 'Ainda não há viagens. Cria a primeira: já vem com as reservas do costume e uma lista para a mala.'));
    card.appendChild(vz);
    return;
  }
  /* Uma viagem que acabou e uma recordacao: o que se fez nao aparece riscado. */
  card.classList.toggle('passada', v.fim < vgHoje());
  vgLerTempo(v);
  vgCapa(card, v);
  vgNumeros(card, v);
  vgATratar(card, v);
  var pags = el('div', 'vg-pags'); pags.setAttribute('role', 'tablist');
  VG_PAGS.forEach(function(p){
    var b = vgBtn(p[1], VG.pag === p[0] ? 'on' : '', function(){ VG.pag = p[0]; vgRender(); });
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', VG.pag === p[0] ? 'true' : 'false');
    pags.appendChild(b);
  });
  card.appendChild(pags);
  ({ roteiro: vgRoteiro, reservas: vgReservas, despesas: vgDespesas, listas: vgListas, contactos: vgContactos })[VG.pag](card, v);
}

function vgFalta(v){
  var a = diasAte(v.inicio), b = diasAte(v.fim);
  if (a > 1) return 'Faltam ' + a + ' dias';
  if (a === 1) return 'É amanhã';
  if (b >= 0) return 'Dia ' + (1 - a) + ' de ' + (b - a + 1);
  return 'Concluída';
}
function vgCapa(card, v){
  var c = el('section', 'vg-capa');
  if (v.foto) c.style.backgroundImage = 'url("' + v.foto.replace(/["\\\n]/g, encodeURIComponent) + '")';
  var d = el('div');
  var t = el('div');
  t.appendChild(el('h2', null, v.nome));
  t.appendChild(el('p', null, vgSemana(v.inicio) + ' ' + vgCurta(v.inicio) + ' → ' + vgSemana(v.fim) + ' ' + vgCurta(v.fim) + ' ' + v.fim.slice(0, 4) +
    (v.destino ? ' · ' + v.destino : '') + ' · ' + v.pessoas + (v.pessoas === 1 ? ' pessoa' : ' pessoas')));
  var nomes = v.evento ? vgNomes(v.evento.pessoas) : '';
  t.appendChild(vgBtn(v.evento ? 'No calendário' + (nomes ? ' de ' + nomes : ', sem pessoas') + ' →' : 'Pôr no calendário →', 'vg-cal',
    function(){ if (v.evento) vgAbrirEvento(v); else vgEditarViagem(v, true); }));
  d.appendChild(t);
  var l = el('div', 'vg-lado');
  l.appendChild(el('span', 'vg-falta', vgFalta(v)));
  l.appendChild(vgBtn('Editar', 'vg-ed', function(){ vgEditarViagem(v); }));
  d.appendChild(l);
  c.appendChild(d);
  if (v.foto_credito) c.appendChild(el('div', 'vg-cred', 'Foto: ' + v.foto_credito));
  card.appendChild(c);
}

function vgNumeros(card, v){
  var pl = vgDe(v, 'plano'), fe = pl.filter(function(i){ return i.feito; }).length;
  var re = vgDe(v, 'reserva').filter(function(i){ return i.estado !== 'nao_precisa'; });
  var ok = re.filter(function(i){ return i.estado === 'confirmada'; }).length;
  var gasto = vgSoma(vgDe(v, 'despesa'));
  var porPagar = vgSoma(re.filter(function(i){ return !i.pago; }));
  var li = vgDe(v, 'lista'), lf = li.filter(function(i){ return i.feito; }).length;
  var g = el('div', 'vg-kpis');
  function kpi(rot, val, sub, pct, pag){
    var b = vgBtn(null, 'se-kpi', function(){ VG.pag = pag; vgRender(); });
    b.appendChild(el('span', null, rot)); b.appendChild(el('b', null, val));
    if (pct != null) b.appendChild(seBarra(pct));
    b.appendChild(el('small', null, sub));
    g.appendChild(b);
  }
  kpi('Roteiro', fe + ' de ' + pl.length, 'já feito', pl.length ? fe / pl.length * 100 : 0, 'roteiro');
  kpi('Reservas', ok + ' de ' + re.length, 'confirmadas' + (porPagar ? ' · ' + vgEur(porPagar) + ' por pagar' : ''), re.length ? ok / re.length * 100 : 0, 'reservas');
  kpi('Gasto', vgEur(gasto), v.orcamento ? 'de ' + vgEur(v.orcamento) + ' de orçamento' : 'sem orçamento definido', v.orcamento ? gasto / v.orcamento * 100 : null, 'despesas');
  kpi('Listas', lf + ' de ' + li.length, 'prontas', li.length ? lf / li.length * 100 : 0, 'listas');
  card.appendChild(g);
}

/* O que tem prazo e ainda nao esta tratado. */
function vgPendentes(v){
  return v.itens.filter(function(i){
    if (!i.limite) return false;
    return i.tipo === 'reserva' ? (i.estado === 'a_tratar' || i.estado === 'pedida') : i.tipo === 'lista' && !i.feito;
  }).sort(function(a, b){ return a.limite < b.limite ? -1 : 1; });
}
function vgATratar(card, v){
  if (v.fim < vgHoje()) return;
  var l = vgPendentes(v);
  if (!l.length) return;
  var b = el('section', 'vg-aviso');
  b.appendChild(el('b', null, 'A tratar · ' + l.length));
  (VG.tratarTudo ? l : l.slice(0, 3)).forEach(function(i){
    var n = diasAte(i.limite);
    var x = vgBtn(i.titulo, '', function(){ VG.pag = i.tipo === 'lista' ? 'listas' : 'reservas'; vgRender(); });
    x.appendChild(el('span', null, n < 0 ? 'passou a ' + vgCurta(i.limite) : n === 0 ? 'até hoje' : n === 1 ? 'até amanhã' : 'até ' + vgCurta(i.limite)));
    b.appendChild(x);
  });
  if (l.length > 3) b.appendChild(vgBtn(VG.tratarTudo ? 'Mostrar menos' : 'Ver as outras ' + (l.length - 3), '', function(){ VG.tratarTudo = !VG.tratarTudo; vgRender(); }));
  card.appendChild(b);
}

/* ------------------------------ Roteiro ------------------------------ */
function vgRoteiro(card, v){
  var dias = vgDiasDe(v), h = vgHoje();
  if (VG.dia && dias.indexOf(VG.dia) < 0) VG.dia = null;
  var f = el('div', 'vg-fila');
  [null].concat(dias).forEach(function(d){
    var its = vgDe(v, 'plano').filter(function(i){ return i.dia === d; });
    var tudo = d && its.length && its.every(function(i){ return i.feito; });
    var b = vgBtn(d ? (d === h ? 'Hoje, ' : '') + vgSemana(d) + ' ' + parseDay(d).getDate() + (tudo ? ' ✓' : '') : 'Todos os dias',
      'vg-chip' + (VG.dia === d ? ' on' : ''), function(){ VG.dia = d; vgRender(); });
    b.setAttribute('aria-pressed', VG.dia === d ? 'true' : 'false');
    f.appendChild(b);
  });
  card.appendChild(f);
  dias.filter(function(d){ return !VG.dia || VG.dia === d; }).forEach(function(d){ vgDiaCaixa(card, v, d); });
  if (v.pontos && v.pontos.length && v.fim >= h) card.appendChild(el('p', 'vg-rod', 'Previsão: Open-Meteo.com, máxima e probabilidade de chuva. A previsão a mais de três dias ainda muda.'));
}
function vgDiaCaixa(card, v, d){
  var info = v.dias.filter(function(x){ return x.dia === d; })[0] || {};
  var its = vgDe(v, 'plano').filter(function(i){ return i.dia === d; });
  var s = el('section', 'vg-dia' + (d === vgHoje() ? ' hoje' : ''));
  var hd = el('header');
  var t = el('div', 'tit');
  t.appendChild(el('div', 'q', DIAS[(parseDay(d).getDay() + 6) % 7] + ', ' + vgCurta(d)));
  t.appendChild(el('h3', null, info.titulo || 'Sem título'));
  hd.appendChild(t);
  var tp = VG.tempo[v.id] && VG.tempo[v.id].dias && VG.tempo[v.id].dias[d];
  if (tp){
    var bx = el('div', 'vg-tempo');
    tp.forEach(function(x){
      if (x.max == null) return;
      var c = el('span', (x.chuva >= 50 || x.raj >= 60) ? 'mau' : '', vgCeu(x.cod) + ' ' + x.nome + ' ' + Math.round(x.max) + '°' + (x.chuva != null ? ' · 💧' + x.chuva + '%' : ''));
      c.title = x.nome + ': ' + Math.round(x.min) + '° a ' + Math.round(x.max) + '°, chuva ' + x.chuva + '%, rajadas até ' + Math.round(x.raj) + ' km/h';
      bx.appendChild(c);
    });
    hd.appendChild(bx);
  }
  var ac = el('div', 'ac');
  ac.appendChild(vgBtn('Trocar dia', '', function(){ vgTrocar(v, d); }));
  ac.appendChild(vgBtn('Editar', '', function(){ vgEditarDia(v, d, info); }));
  ac.appendChild(vgBtn('+ Passeio', '', function(){ vgEditar(v, 'plano', { dia: d }); }));
  hd.appendChild(ac);
  s.appendChild(hd);
  if (info.nota) s.appendChild(el('p', 'vg-nota', info.nota));
  if (!its.length) s.appendChild(el('p', 'vg-vazio', 'Dia livre.'));
  var prox = d === vgHoje() ? its.filter(function(i){ return !i.feito; })[0] : null;
  its.forEach(function(i){ s.appendChild(vgPasseio(v, i, i === prox)); });
  card.appendChild(s);
}
function vgVisto(i){
  var l = el('label', 'vg-v'), c = el('input');
  c.type = 'checkbox'; c.checked = i.feito;
  c.setAttribute('aria-label', 'Feito: ' + i.titulo);
  c.addEventListener('change', function(){ vgMudar(i, { feito: c.checked }); });
  l.appendChild(c); return l;
}
function vgLinks(i){
  var m = el('div', 'm');
  function a(txt, href){ var x = el('a', null, txt); x.href = href; if (!/^tel:/.test(href)) { x.target = '_blank'; x.rel = 'noopener noreferrer'; } m.appendChild(x); }
  if (i.local) a('Mapa', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(i.local));
  if (i.telefone) a(i.telefone, 'tel:' + i.telefone.replace(/[^\d+]/g, ''));
  if (i.url) a('Abrir site', i.url);
  if (i.tipo === 'plano' && i.valor != null) m.appendChild(el('span', null, '≈ ' + vgEur(i.valor)));
  return m.childNodes.length ? m : null;
}
function vgTexto(i, extra){
  var t = el('div', 'vg-t');
  t.appendChild(el('b', null, i.titulo));
  if (extra) t.appendChild(el('p', null, extra));
  if (i.nota) t.appendChild(el('p', null, i.nota));
  var m = vgLinks(i); if (m) t.appendChild(m);
  return t;
}
function vgPontos(v, i){
  var b = vgBtn('⋯', 'vg-mais', function(){ vgEditar(v, i.tipo, i); });
  b.setAttribute('aria-label', 'Editar ' + i.titulo); return b;
}
function vgPasseio(v, i, prox){
  var r = el('article', 'vg-i' + (i.feito ? ' feito' : '') + (prox ? ' prox' : ''));
  r.appendChild(vgVisto(i));
  r.appendChild(el('div', 'vg-h', i.hora || ''));
  r.appendChild(vgTexto(i));
  var d = el('div', 'vg-dir');
  if (i.foto){
    var f = el('figure', 'vg-foto'), im = el('img');
    im.src = i.foto; im.alt = i.titulo; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer';
    im.addEventListener('error', function(){ f.remove(); });
    f.appendChild(im);
    if (i.foto_credito){
      var c = el('a', 'c', 'Foto: ' + i.foto_credito);
      if (i.foto_pagina) { c.href = i.foto_pagina; c.target = '_blank'; c.rel = 'noopener noreferrer'; }
      f.appendChild(c);
    }
    d.appendChild(f);
  }
  d.appendChild(vgPontos(v, i));
  r.appendChild(d);
  return r;
}

/* ------------------------------ Reservas ------------------------------ */
function vgReservas(card, v){
  var l = vgDe(v, 'reserva');
  var cx = el('section', 'vg-cx'), h = el('header');
  h.appendChild(el('h4', null, 'Reservas'));
  h.appendChild(vgBtn('+ Reserva', 'btn primary', function(){ vgEditar(v, 'reserva', {}); }));
  cx.appendChild(h);
  if (!l.length) cx.appendChild(el('p', 'vg-vazio', 'Nenhuma reserva.'));
  l.forEach(function(i){
    var r = el('div', 'vg-res');
    var tipo = (VG_RES.filter(function(x){ return x[0] === i.categoria; })[0] || ['', 'Outro'])[1];
    r.appendChild(vgTexto(i, [tipo, i.dia ? vgSemana(i.dia) + ' ' + vgCurta(i.dia) + (i.hora ? ' às ' + i.hora : '') : null, i.referencia ? 'ref. ' + i.referencia : null].filter(Boolean).join(' · ')));
    var s = el('select', (VG_EST[i.estado] || VG_EST.a_tratar)[1]);
    s.setAttribute('aria-label', 'Estado de ' + i.titulo);
    Object.keys(VG_EST).forEach(function(k){ var o = el('option', null, VG_EST[k][0]); o.value = k; s.appendChild(o); });
    s.value = i.estado || 'a_tratar';
    s.addEventListener('change', function(){ vgMudar(i, { estado: s.value }); });
    r.appendChild(s);
    var p = el('label', 'vg-pago'), c = el('input');
    c.type = 'checkbox'; c.checked = i.pago;
    c.addEventListener('change', function(){
      if (c.checked && i.valor == null) toast('Sem valor: acrescenta-o para contar nas despesas.');
      vgMudar(i, { pago: c.checked });
    });
    p.appendChild(c); p.appendChild(document.createTextNode('Pago'));
    r.appendChild(p);
    r.appendChild(el('div', 'val', i.valor != null ? vgEur(i.valor) : '—'));
    r.appendChild(vgPontos(v, i));
    cx.appendChild(r);
  });
  card.appendChild(cx);
  card.appendChild(el('p', 'vg-rod', 'Marcar «Pago» numa reserva com valor lança-a nas despesas. Desmarcar tira-a.'));
}

/* ------------------------------ Despesas ------------------------------ */
function vgSelect(ops, val){
  var s = el('select');
  ops.forEach(function(o){ var p = el('option', null, Array.isArray(o) ? o[1] : o); p.value = Array.isArray(o) ? o[0] : o; s.appendChild(p); });
  if (val != null) s.value = val;
  return s;
}
/* ------------------------------ os movimentos que parecem da viagem ------------------------------ */
/* Le-se ao abrir as despesas; o aviso so aparece ate dois meses depois do
   regresso, para uma viagem antiga nao andar sempre a pedir contas. */
function vgLerSugestoes(v, forcar){
  VG.sug = VG.sug || {};
  var s = VG.sug[v.id];
  if (!v.evento || (!forcar && s && (s.aLer || Date.now() - s.quando < 5 * 60000))) return Promise.resolve(s && s.l || []);
  VG.sug[v.id] = { aLer: true, quando: Date.now(), l: s ? s.l : [] };
  return apiGestao('/api/viagens/' + v.id + '/sugestoes').then(function(d){
    VG.sug[v.id] = { quando: Date.now(), l: d.sugestoes };
    if (!forcar) vgRender();
    return d.sugestoes;
  }, function(e){ VG.sug[v.id] = { quando: Date.now(), l: [] }; if (forcar) throw e; return []; });
}
function vgAvisoSugestoes(card, v){
  if (!v.evento || diasAte(v.fim) < -60) return;
  vgLerSugestoes(v);
  var l = (VG.sug[v.id].l || []).filter(function(x){ return x.provavel; });
  if (!l.length) return;
  var b = el('section', 'vg-hoje'), t = el('div');
  t.appendChild(el('b', null, l.length === 1 ? '1 movimento do banco parece ser desta viagem' : l.length + ' movimentos do banco parecem ser desta viagem'));
  t.appendChild(el('span', null, vgEur(vgSoma(l)) + ' · confirma e liga de uma vez'));
  b.appendChild(t); b.appendChild(vgBtn('Ver e ligar', 'btn primary', function(){ vgLigar(v, VG.sug[v.id].l); }));
  card.appendChild(b);
}
function vgProcurar(v){
  vgLerSugestoes(v, true).then(function(l){
    if (l.length) vgLigar(v, l); else toast('Não há mais movimentos do banco por ligar nestes dias.');
  }).catch(function(e){ toast(e.message || 'Não foi possível procurar os movimentos.'); });
}
function vgLigar(v, l){
  var sim = {}, box = el('div', 'vg-sug'), ok;
  function conta(){
    var e = l.filter(function(x){ return sim[x.id]; });
    var haProv = l.some(function(x){ return x.provavel; });
    ok.textContent = e.length ? 'Ligar ' + e.length + ' · ' + vgEur(vgSoma(e)) : haProv ? 'Nenhum é da viagem' : 'Ligar';
    ok.disabled = !e.length && !haProv;
  }
  function linha(x, pai){
    var r = el('label', 'vg-sug-l'), c = el('input'), t = el('span', 'vg-t');
    c.type = 'checkbox'; c.checked = sim[x.id] = x.provavel;
    c.addEventListener('change', function(){ sim[x.id] = c.checked; conta(); });
    t.appendChild(el('b', null, x.titulo));
    t.appendChild(el('small', null, [vgCurta(x.data), x.categoria || 'sem categoria', x.conta, x.porque].filter(Boolean).join(' · ')));
    r.appendChild(c); r.appendChild(t); r.appendChild(el('span', 'val', vgEur(x.valor)));
    pai.appendChild(r);
  }
  var prov = l.filter(function(x){ return x.provavel; }), outros = l.filter(function(x){ return !x.provavel; });
  prov.forEach(function(x){ linha(x, box); });
  if (outros.length){
    var d = el('details'), s = el('summary', null, 'Outros movimentos (' + outros.length + ')');
    d.open = !prov.length; d.appendChild(s); outros.forEach(function(x){ linha(x, d); }); box.appendChild(d);
  }
  var dlg;
  ok = seBotao('', 'primary', function(){
    ok.disabled = true;
    vgPedir('/api/viagens/' + v.id + '/movimentos', {
      ligar: l.filter(function(x){ return sim[x.id]; }).map(function(x){ return x.id; }),
      nao: prov.filter(function(x){ return !sim[x.id]; }).map(function(x){ return x.id; })
    }).then(function(r){
      dlg.close(); delete VG.sug[v.id]; vgRender();
      toast(r.ligados ? (r.ligados === 1 ? '1 movimento ligado.' : r.ligados + ' movimentos ligados.') : 'Está bem, não volto a sugerir estes.');
    }).catch(function(e){ ok.disabled = false; toast(e.message || 'Não foi possível ligar.'); });
  });
  dlg = seJanela('Movimentos de «' + v.nome + '»', prov.length ? 'Desmarca o que não for da viagem: não volta a ser sugerido.' : 'Nenhum parece ser da viagem, mas podes escolher.',
    [box], [seBotao('Cancelar', '', function(){ dlg.close(); }), ok]);
  dlg.classList.add('vg-larga');
  conta();
}

function vgDespesas(card, v){
  vgAvisoSugestoes(card, v);
  var l = vgDe(v, 'despesa'), total = vgSoma(l), h = vgHoje();
  var f = el('form', 'vg-novo');
  var iv = el('input'); iv.inputMode = 'decimal'; iv.placeholder = '0,00 €'; iv.setAttribute('aria-label', 'Valor'); iv.required = true;
  var it = el('input', 'larg'); it.placeholder = 'Em quê? (ex.: almoço)'; it.setAttribute('aria-label', 'Descrição'); it.required = true;
  var ic = vgSelect(VG_DESP, 'Refeições'); ic.setAttribute('aria-label', 'Categoria');
  var idd = el('input'); idd.type = 'date'; idd.value = h; idd.setAttribute('aria-label', 'Dia');
  var ok = el('button', 'btn primary', 'Juntar'); ok.type = 'submit';
  [iv, it, ic, idd, ok].forEach(function(x){ f.appendChild(x); });
  f.addEventListener('submit', function(e){
    e.preventDefault(); ok.disabled = true;
    vgPedir('/api/viagens/' + v.id + '/itens', { tipo: 'despesa', titulo: it.value, valor: iv.value, categoria: ic.value, dia: idd.value })
      .then(function(){ toast('Despesa guardada.'); })
      .catch(function(er){ ok.disabled = false; toast(er.message || 'Não foi possível gravar.'); });
  });
  card.appendChild(f);

  var g = el('div', 'vg-dois');
  var c1 = el('section', 'vg-cx'), h1 = el('header');
  h1.appendChild(el('h4', null, 'O que se gastou')); h1.appendChild(el('small', null, vgEur(total)));
  c1.appendChild(h1);
  if (!l.length) c1.appendChild(el('p', 'vg-vazio', 'Ainda nada. O que fores pagando entra aqui em cima.'));
  l.slice().sort(function(a, b){ return (b.dia || '') < (a.dia || '') ? -1 : (b.dia || '') > (a.dia || '') ? 1 : b.id - a.id; }).forEach(function(i){
    var r = el('div', 'vg-l');
    r.appendChild(vgTexto(i, [i.dia ? vgCurta(i.dia) : null, i.categoria, i.quem ? 'pagou ' + i.quem : null, i.reserva_id ? 'da reserva' : null, i.movimento_id ? 'no banco' : null].filter(Boolean).join(' · ')));
    r.appendChild(el('span', 'val', vgEur(i.valor)));
    if (i.reserva_id || i.banco) { var e = el('span', 'vg-mais'); e.setAttribute('aria-hidden', 'true'); r.appendChild(e); }
    else r.appendChild(vgPontos(v, i));
    c1.appendChild(r);
  });
  g.appendChild(c1);

  var c2 = el('section', 'vg-cx'), h2 = el('header');
  h2.appendChild(el('h4', null, 'Contas'));
  h2.appendChild(vgBtn(v.orcamento ? 'Mudar orçamento' : 'Definir orçamento', 'btn', function(){ vgEditarViagem(v); }));
  c2.appendChild(h2);
  function lin(rot, val, pct){
    var x = el('div', 'vg-cat'), y = el('div');
    y.appendChild(el('span', null, rot)); y.appendChild(el('b', null, val)); x.appendChild(y);
    if (pct != null) x.appendChild(seBarra(pct));
    c2.appendChild(x);
  }
  var porPagar = vgSoma(vgDe(v, 'reserva').filter(function(i){ return !i.pago && i.estado !== 'nao_precisa'; }));
  lin('Por pessoa', vgEur(total / v.pessoas));
  lin('Reservas ainda por pagar', vgEur(porPagar));
  if (v.orcamento){
    var resta = v.orcamento - total - porPagar;
    lin(resta < 0 ? 'Acima do orçamento' : 'Ainda disponível', vgEur(Math.abs(resta)), (total + porPagar) / v.orcamento * 100);
    var dias = vgDiasDe(v).filter(function(d){ return d >= h; }).length;
    if (resta > 0 && dias) lin('Por dia, até ao regresso', vgEur(resta / dias));
  }
  var cats = {};
  l.forEach(function(i){ var k = i.categoria || 'Outros'; cats[k] = (cats[k] || 0) + Number(i.valor || 0); });
  Object.keys(cats).sort(function(a, b){ return cats[b] - cats[a]; }).forEach(function(k){ lin(k, vgEur(cats[k]), total ? cats[k] / total * 100 : 0); });
  g.appendChild(c2);
  card.appendChild(g);
  if (v.evento){
    card.appendChild(el('p', 'vg-rod', 'Os movimentos do banco ligados ao evento «' + v.evento.title + '» aparecem aqui sozinhos. O que lanças à mão junta-se ao movimento do mesmo valor quando ele chega, e conta uma vez só.'));
    var vm = vgBtn('Ver os movimentos nas Finanças', 'btn', function(){ vgVerMovimentos(v); });
    var ac = el('div', 'vg-acoes');
    ac.appendChild(vgBtn('Procurar movimentos do banco', 'btn', function(){ vgProcurar(v); })); ac.appendChild(vm);
    card.appendChild(ac);
  } else card.appendChild(el('p', 'vg-rod', 'Põe a viagem no calendário para juntar aqui os movimentos do banco.'));
}

/* ------------------------------ Listas e contactos ------------------------------ */
function vgListas(card, v){
  var l = vgDe(v, 'lista'), cats = [];
  l.forEach(function(i){ var k = i.categoria || 'Outros'; if (cats.indexOf(k) < 0) cats.push(k); });
  if (!cats.length) cats = ['Antes de sair', 'Documentos', 'Mala'];
  var g = el('div', 'vg-dois');
  cats.forEach(function(k){
    var its = l.filter(function(i){ return (i.categoria || 'Outros') === k; });
    var c = el('section', 'vg-cx'), h = el('header');
    h.appendChild(el('h4', null, k));
    h.appendChild(el('small', null, its.filter(function(i){ return i.feito; }).length + ' de ' + its.length));
    c.appendChild(h);
    its.forEach(function(i){
      var r = el('div', 'vg-l' + (i.feito ? ' feito' : ''));
      r.appendChild(vgVisto(i));
      r.appendChild(vgTexto(i, i.limite ? 'até ' + vgCurta(i.limite) : null));
      r.appendChild(vgPontos(v, i));
      c.appendChild(r);
    });
    var f = el('form', 'vg-novo um'), t = el('input');
    t.placeholder = 'Juntar a ' + k + '…'; t.setAttribute('aria-label', 'Juntar a ' + k);
    var b = el('button', 'btn', 'Juntar'); b.type = 'submit';
    f.appendChild(t); f.appendChild(b);
    f.addEventListener('submit', function(e){
      e.preventDefault();
      if (!t.value.trim() || b.disabled) return;
      b.disabled = true;
      vgPedir('/api/viagens/' + v.id + '/itens', { tipo: 'lista', categoria: k, titulo: t.value, ordem: 999 }).catch(vgFalhou);
    });
    c.appendChild(f);
    g.appendChild(c);
  });
  card.appendChild(g);
}
function vgContactos(card, v){
  var c = el('section', 'vg-cx'), h = el('header');
  h.appendChild(el('h4', null, 'Contactos e moradas'));
  h.appendChild(vgBtn('+ Contacto', 'btn primary', function(){ vgEditar(v, 'contacto', {}); }));
  c.appendChild(h);
  var l = vgDe(v, 'contacto');
  if (!l.length) c.appendChild(el('p', 'vg-vazio', 'Hotel, rent-a-car, seguro: o que se quer à mão sem procurar no email.'));
  l.forEach(function(i){
    var r = el('div', 'vg-l');
    r.appendChild(vgTexto(i)); r.appendChild(vgPontos(v, i));
    c.appendChild(r);
  });
  card.appendChild(c);
  var n = el('section', 'vg-cx'), hn = el('header');
  hn.appendChild(el('h4', null, 'Notas da viagem'));
  hn.appendChild(vgBtn('Editar', 'btn', function(){ vgEditarViagem(v); }));
  n.appendChild(hn);
  var p = el('p', 'vg-vazio', v.notas || 'Sem notas.'); p.style.whiteSpace = 'pre-line';
  n.appendChild(p);
  card.appendChild(n);
}

/* ------------------------------ janelas ------------------------------ */
function vgPar(a, b){ var d = el('div', 'dois'); d.appendChild(a); d.appendChild(b); return d; }
function vgJanela(titulo, nota, campos, gravar, apagar){
  var dlg, bs = [];
  if (apagar) bs.push(seBotao('Apagar', 'apagar', function(){
    if (!confirm(apagar.pergunta)) return;
    apagar.fn().then(function(){ dlg.close(); toast('Apagado.'); }).catch(function(e){ toast(e.message || 'Não foi possível apagar.'); });
  }));
  bs.push(seBotao('Cancelar', '', function(){ dlg.close(); }));
  var ok = seBotao('Gravar', 'primary', function(){
    ok.disabled = true;
    gravar().then(function(){ dlg.close(); toast('Gravado.'); }).catch(function(e){ ok.disabled = false; toast(e.message || 'Não foi possível gravar.'); });
  });
  bs.push(ok);
  dlg = seJanela(titulo, nota, campos, bs);
  dlg.querySelector('form').addEventListener('submit', function(e){ e.preventDefault(); if (!ok.disabled) ok.click(); });
  return dlg;
}
var VG_NOMES = { plano: 'Passeio', reserva: 'Reserva', despesa: 'Despesa', lista: 'Artigo da lista', contacto: 'Contacto' };
function vgEditar(v, tipo, i){
  var novo = !i.id, c = {}, campos = [];
  function campo(k, rot, t, ops){ c[k] = seCampo(rot, t || 'text', i[k], ops); return c[k]; }
  var dias = [['', 'Sem dia']].concat(vgDiasDe(v).map(function(d){ return [d, vgSemana(d) + ' ' + vgCurta(d)]; }));
  campos.push(campo('titulo', tipo === 'contacto' ? 'Nome' : 'O quê'));
  if (tipo === 'plano'){
    campos.push(vgPar(campo('dia', 'Dia', 'select', dias), campo('hora', 'Hora', 'time')));
    campos.push(campo('nota', 'Notas', 'textarea'), campo('local', 'Local (para o mapa)'));
    campos.push(vgPar(campo('valor', 'Custo previsto (€)', 'number'), campo('telefone', 'Telefone', 'tel')));
    campos.push(campo('url', 'Site', 'url'), campo('foto', 'Fotografia (endereço da imagem)', 'url'));
  } else if (tipo === 'reserva'){
    campos.push(vgPar(campo('categoria', 'Tipo', 'select', VG_RES), campo('estado', 'Estado', 'select', Object.keys(VG_EST).map(function(k){ return [k, VG_EST[k][0]]; }))));
    campos.push(vgPar(campo('referencia', 'Referência'), campo('valor', 'Valor (€)', 'number')));
    campos.push(vgPar(campo('dia', 'Dia', 'date'), campo('hora', 'Hora', 'time')));
    campos.push(vgPar(campo('limite', 'Tratar até', 'date'), campo('telefone', 'Telefone', 'tel')));
    campos.push(campo('nota', 'Notas', 'textarea'), campo('url', 'Site', 'url'));
  } else if (tipo === 'despesa'){
    campos.push(vgPar(campo('valor', 'Valor (€)', 'number'), campo('dia', 'Dia', 'date')));
    campos.push(vgPar(campo('categoria', 'Categoria', 'select', VG_DESP.map(function(x){ return [x, x]; })), campo('quem', 'Quem pagou')));
    campos.push(campo('nota', 'Notas', 'textarea'));
  } else if (tipo === 'lista'){
    campos.push(vgPar(campo('categoria', 'Lista'), campo('limite', 'Até', 'date')), campo('nota', 'Notas', 'textarea'));
  } else {
    campos.push(campo('telefone', 'Telefone', 'tel'), campo('local', 'Morada (para o mapa)'), campo('url', 'Site', 'url'), campo('nota', 'Notas', 'textarea'));
  }
  var dlg = vgJanela(novo ? VG_NOMES[tipo] + ' — novo' : i.titulo, null, campos, function(){
    var o = {};
    Object.keys(c).forEach(function(k){ o[k] = c[k].input.value; });
    /* outra fotografia: o credito da antiga ja nao vale */
    if (c.foto && !novo && (o.foto || '') !== (i.foto || '')) { o.foto_credito = ''; o.foto_pagina = ''; }
    if (novo) { o.tipo = tipo; return vgPedir('/api/viagens/' + v.id + '/itens', o); }
    return vgPedir('/api/viagens/itens/' + i.id, o, 'PATCH');
  }, novo ? null : { pergunta: 'Apagar «' + i.titulo + '»?', fn: function(){ return vgPedir('/api/viagens/itens/' + i.id, {}, 'DELETE'); } });
  if (novo) c.titulo.input.focus();
  return dlg;
}
function vgEditarDia(v, d, info){
  var t = seCampo('Título do dia', 'text', info.titulo), n = seCampo('Notas e plano B', 'textarea', info.nota);
  vgJanela(DIAS[(parseDay(d).getDay() + 6) % 7] + ', ' + vgCurta(d), null, [t, n], function(){
    return vgPedir('/api/viagens/' + v.id + '/dias/' + d, { titulo: t.input.value, nota: n.input.value }, 'PUT');
  });
}
function vgTrocar(v, d){
  var ops = vgDiasDe(v).filter(function(x){ return x !== d; }).map(function(x){
    var i = v.dias.filter(function(y){ return y.dia === x; })[0];
    return [x, vgSemana(x) + ' ' + vgCurta(x) + (i && i.titulo ? ' — ' + i.titulo : '')];
  });
  if (!ops.length) { toast('A viagem só tem um dia.'); return; }
  var s = seCampo('Trocar com', 'select', ops[0][0], ops);
  vgJanela('Trocar ' + vgSemana(d) + ' ' + vgCurta(d), 'Os passeios dos dois dias trocam de lugar. Voos, transfers e a entrega do carro ficam onde estão. As reservas com dia marcado (percursos, bilhetes) têm de ser mudadas por ti.', [s], function(){
    return vgPedir('/api/viagens/' + v.id + '/trocar', { a: d, b: s.input.value });
  });
}
/* Quem vai: os mesmos botoes da janela do evento. */
function vgQuemVai(ids, mudou){
  if (typeof evjEstilo === 'function') evjEstilo();
  var w = el('div', 'vg-quem'), quem = {}, box = el('div', 'evj-pes');
  (ids || []).forEach(function(id){ quem[id] = true; });
  w.appendChild(el('div', 'vg-quem-r', 'Quem vai (fica no calendário de cada um)'));
  evjPessoas().forEach(function(p){
    var b = vgBtn(null, quem[p.id] ? 'on' : '', function(){
      quem[p.id] = !quem[p.id];
      b.classList.toggle('on', quem[p.id]); b.setAttribute('aria-pressed', quem[p.id] ? 'true' : 'false');
      mudou(w.ids().length);
    });
    var av = el('span', 'evj-av', p.initials || (p.name || '?').slice(0, 1)); av.style.background = p.color || 'var(--accent)';
    b.appendChild(av); b.appendChild(document.createTextNode(p.name));
    b.setAttribute('aria-pressed', quem[p.id] ? 'true' : 'false');
    box.appendChild(b);
  });
  w.appendChild(box);
  w.ids = function(){ return Object.keys(quem).filter(function(k){ return quem[k]; }).map(Number); };
  return w;
}
/* Os eventos da Agenda que apanham estas datas e ainda nao sao de uma viagem. */
function vgEventosLivres(v){
  var seus = {}; ((VG.d && VG.d.viagens) || []).forEach(function(x){ if (x.event_id) seus[x.event_id] = true; });
  return ((window.D && D.events) || []).filter(function(e){
    return e.origin === 'real' && !e.repete && !e.nao_util && !seus[e.id] && e.ends_on && e.day <= v.fim && e.ends_on >= v.inicio;
  }).map(function(e){ return [String(e.id), 'Ligar a «' + e.title + '»']; });
}
function vgEditarViagem(v, porNoCalendario){
  var novo = !v; v = v || { pessoas: 2 };
  var c = {
    nome: seCampo('Nome', 'text', v.nome), destino: seCampo('Destino', 'text', v.destino),
    inicio: seCampo('Partida', 'date', v.inicio), fim: seCampo('Regresso', 'date', v.fim),
    pessoas: seCampo('Pessoas', 'number', v.pessoas), orcamento: seCampo('Orçamento (€)', 'number', v.orcamento),
    foto: seCampo('Fotografia da capa (endereço da imagem)', 'url', v.foto), notas: seCampo('Notas', 'textarea', v.notas)
  };
  var quem = vgQuemVai(v.evento ? v.evento.pessoas : [], function(n){ if (n) c.pessoas.input.value = n; });
  var sEv = !novo && !v.evento ? seCampo('Evento no calendário', 'select', porNoCalendario ? 'novo' : '',
    [['', 'Sem evento'], ['novo', 'Criar um evento novo']].concat(vgEventosLivres(v))) : null;
  vgJanela(novo ? 'Nova viagem' : 'Editar a viagem', novo ? 'Começa com as reservas do costume (voos, hotel, carro, seguro…) e as listas da mala e dos documentos.' : null,
    [c.nome, c.destino, vgPar(c.inicio, c.fim), quem].concat(sEv ? [sEv] : [], [vgPar(c.pessoas, c.orcamento), c.foto, c.notas]), function(){
      var o = {};
      Object.keys(c).forEach(function(k){ o[k] = c[k].input.value; });
      if (!novo && (o.foto || '') !== (v.foto || '')) o.foto_credito = '';
      var ids = quem.ids();
      if (novo || (v.evento && ids.join() !== (v.evento.pessoas || []).slice().sort(function(a, b){ return a - b; }).join())) o.person_ids = ids;
      if (sEv && sEv.input.value) { o.event_id = sEv.input.value; o.person_ids = ids; }
      function dizer(d){ if (d.google && typeof evjGoogleTxt === 'function') { var t = evjGoogleTxt(d.google); if (t) setTimeout(function(){ toast('Viagem no calendário.' + t); }, 50); } return d; }
      if (novo) { o.modelo = true; VG.pag = 'reservas'; return vgPedir('/api/viagens', o).then(dizer); }
      return vgPedir('/api/viagens/' + v.id, o, 'PATCH').then(dizer);
    }, novo ? null : { pergunta: 'Apagar a viagem «' + v.nome + '» com o roteiro, as reservas e as despesas?\n\nO evento criado com ela também sai do calendário, a não ser que já tenha movimentos do banco.', fn: function(){ return vgPedir('/api/viagens/' + v.id, {}, 'DELETE'); } });
}

/* ------------------------------ o aviso no Hoje ------------------------------ */
function vgAviso(){
  var view = document.getElementById('view-hoje');
  if (!view) return;
  var ban = view.querySelector('.vg-hoje'), h = vgHoje();
  var v = ((VG.d && VG.d.viagens) || []).filter(function(x){ return x.fim >= h && diasAte(x.inicio) <= 7; })
    .sort(function(a, b){ return a.inicio < b.inicio ? -1 : 1; })[0];
  if (!v) { if (ban) ban.remove(); return; }
  vgEstilo();
  if (!ban) { ban = el('div', 'vg-hoje'); view.insertBefore(ban, view.firstChild); }
  clear(ban);
  var t = el('div'), n = vgPendentes(v).length;
  t.appendChild(el('b', null, v.nome + ' · ' + vgFalta(v)));
  var prox = vgDe(v, 'plano').filter(function(i){ return i.dia === h && !i.feito; })[0];
  t.appendChild(el('span', null, prox ? 'A seguir: ' + (prox.hora ? prox.hora + ' ' : '') + prox.titulo : n ? n + (n === 1 ? ' coisa a tratar' : ' coisas a tratar') : 'Roteiro, reservas e listas'));
  ban.appendChild(t);
  ban.appendChild(vgBtn('Abrir', 'btn primary', function(){ VG.id = v.id; VG.pag = 'roteiro'; vgDiaInicial(); vgAbrir(); }));
}
function vgAbrir(){
  var a = (window.AE_AREAS || []).filter(function(x){ return x.view === 'viagens'; })[0];
  VG.aba = 'viagens';
  if (window.MO) MO.pag.viagens = null;
  if (AE.pagina && AE.pagina.viagens) { AE.pagina.viagens = null; if (typeof aeDevolverTudo === 'function') aeDevolverTudo(); }
  show('viagens');
  if (a) aeRenderArea(a);
  window.scrollTo({ top: 0 });
}
window.vgAbrir = vgAbrir;
/* Para a janela do evento: de que viagem e, se for de alguma. */
window.vgDoEvento = function(id, fn){
  var v = ((VG.d && VG.d.viagens) || []).filter(function(x){ return x.event_id === id; })[0];
  if (v) fn(v);
};
window.vgIrPara = function(id){ VG.id = id; VG.pag = 'roteiro'; vgDiaInicial(); vgAbrir(); };

/* ------------------------------ o embrulho ------------------------------ */
function vgSeparador(bar, a, ativo){
  if (!bar || bar.querySelector('[data-vg]')) return;
  var geral = bar.querySelector('button[role=tab]');
  if (ativo) [].forEach.call(bar.querySelectorAll('button[role=tab]'), function(b){ b.classList.remove('on'); b.setAttribute('aria-selected', 'false'); });
  var b = vgBtn('Viagens', ativo ? 'on' : '', function(e){ e.stopPropagation(); vgAbrir(); });
  b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', ativo ? 'true' : 'false'); b.dataset.vg = '1';
  bar.insertBefore(b, geral ? geral.nextSibling : bar.firstChild);
  bar.addEventListener('click', function(e){
    var x = e.target.closest && e.target.closest('button[role=tab]');
    if (x && !x.dataset.vg) VG.aba = 'outra';
  }, true);
}
function vgEmbrulhar(){
  var atual = window.aeRenderArea;
  if (typeof atual !== 'function' || !atual.moEmbrulhado) return false;
  var novo = function(a){
    if (!a || a.view !== 'viagens' || !document.body.classList.contains('mn-on')) return atual.apply(this, arguments);
    VG.a = a;
    vgEstilo();
    var box = typeof aeCaixa === 'function' ? aeCaixa(a) : null;
    var livre = !(window.MO && MO.pag.viagens) && !(AE.pagina && AE.pagina.viagens);
    /* Sem escolha feita, abre nas viagens quando ha uma a decorrer ou a chegar. */
    if (VG.aba === undefined && VG.d && VG.d.viagens.some(function(v){ return v.fim >= vgHoje(); })) VG.aba = 'viagens';
    if (box && livre && VG.aba === 'viagens'){
      try {
        clear(box);
        var bar = moTabs(a, 'x');
        vgSeparador(bar, a, true);
        box.appendChild(bar);
        box.appendChild(el('div', 'vg'));
        /* Reler ao entrar: o que se ligou ou tirou do evento nas Financas tem de
           aparecer logo nas despesas da viagem (31 dez 2026). */
        if (!VG.d || Date.now() - (VG.lidoEm || 0) > 10000) vgCarregar();
        vgRender();
        if (typeof moTitulo === 'function') moTitulo(a);
      } catch (e) { console.error('[farol] viagens', e); }
      return;
    }
    var r = atual.apply(this, arguments);
    try { if (box) vgSeparador(box.querySelector('.mo-tabs'), a, false); } catch (e) { console.error('[farol] viagens tabs', e); }
    return r;
  };
  for (var k in atual) if (Object.prototype.hasOwnProperty.call(atual, k)) novo[k] = atual[k];
  novo.vgEmbrulhado = true;
  window.aeRenderArea = novo;
  return true;
}

(function vgEsperar(n){
  if (typeof aeRenderArea === 'function' && aeRenderArea.moEmbrulhado && typeof seJanela === 'function' && typeof apiGestao === 'function' && window.G && G.contextos && G.contextos.length){
    if (vgEmbrulhar() && typeof aeRender === 'function'){ try { aeRender(); } catch (e) { console.error('[farol] viagens: redesenhar', e); } }
    vgCarregar();
    document.addEventListener('click', function(e){
      if (e.target.closest && e.target.closest('nav button')) setTimeout(vgAviso, 50);
    }, true);
    /* Quem volta ao separador ve o que o outro telemovel marcou - mas nunca
       por cima do que se esta a escrever. */
    document.addEventListener('visibilitychange', function(){
      if (document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return;
      var f = document.activeElement;
      if (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) return;
      vgCarregar();
    });
    return;
  }
  if (n < 120) setTimeout(function(){ vgEsperar(n + 1); }, 250);
})(0);
