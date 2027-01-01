'use strict';
/* Farol - notificacoes no computador (1 jan 2027).
 *
 * O Marco: «no computador, fazer o mesmo esquema: abrir o computador e ter
 * uma notificacao de que tenho uma tarefa para realizar hoje».
 *
 * As notificacoes ja existiam (telemovel.js + src/notificacoes.js), mas so se
 * ligavam em Areas › Definicoes, que so existe no telemovel. Aqui:
 *
 *   - um sino no cabecalho, so no computador, que abre a mesma caixa das
 *     notificacoes (mpNotificacoes, do mapa.js) num painel pequeno;
 *   - enquanto este computador nao estiver subscrito, o sino leva um ponto
 *     ambar e o Hoje mostra uma linha a convidar a ligar (fecha-se com
 *     «Agora não» e nao volta neste browser).
 *
 * O aviso chega pelo browser mesmo com o Farol fechado; com o computador
 * desligado, espera e aparece quando ele acorda.
 */
(function(){
  if (typeof tmPushEstado !== 'function' || typeof mpNotificacoes !== 'function') return;

  var css =
    '#pcSino{position:relative;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border-radius:10px}' +
    '#pcSino svg{width:18px;height:18px}' +
    '#pcSino.falta::after{content:"";position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:var(--accent,#F3C27A);box-shadow:0 0 0 2px var(--surface,#fff)}' +
    '#pcPainel{position:fixed;z-index:60;width:340px;max-width:calc(100vw - 24px);background:var(--surface,#fff);color:var(--ink,#1d2433);' +
      'border:1px solid var(--line,#ddd);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:14px}' +
    '#pcPainel .mp-def{display:flex;flex-direction:column;gap:10px;font-weight:600}' +
    '#pcPainel .mp-info{font-weight:400;color:var(--muted);font-size:.8125rem}' +
    '#pcPainel .mp-erro{color:var(--bad);font-weight:500}' +
    '#pcPainel .mp-form{display:flex;flex-direction:column;gap:8px}' +
    '#pcPainel .mp-chk{font-weight:500;font-size:.875rem;display:flex;align-items:flex-start;gap:6px}' +
    '#pcPainel .mp-acoes{display:flex;flex-wrap:wrap;gap:8px}' +
    '#pcConvite{display:flex;align-items:center;gap:12px;margin-bottom:12px;padding:10px 14px;border-radius:12px;' +
      'border:1px solid var(--line,#ddd);background:var(--surface,#fff);font-size:.8125rem}' +
    '#pcConvite b{display:block}' +
    '#pcConvite > div{flex:1;min-width:0}' +
    '#pcConvite .btn{flex:none}' +
    '@media (max-width:900px){#pcSino,#pcPainel,#pcConvite{display:none !important}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var SINO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';

  var direita = document.querySelector('.topbar .right');
  if (!direita) return;
  var sino = document.createElement('button');
  sino.type = 'button'; sino.id = 'pcSino'; sino.className = 'btn';
  sino.title = 'Notificações neste computador'; sino.setAttribute('aria-label', 'Notificações neste computador');
  sino.innerHTML = SINO;
  direita.insertBefore(sino, direita.firstChild);

  var painel = null;
  function fechar(){ if (painel){ painel.remove(); painel = null; } }
  function desenhar(){
    if (!painel) return;
    while (painel.firstChild) painel.removeChild(painel.firstChild);
    painel.appendChild(mpNotificacoes(function(){ desenhar(); ver(); }));
  }
  function abrir(){
    if (painel) return fechar();
    painel = document.createElement('div'); painel.id = 'pcPainel';
    var r = sino.getBoundingClientRect();
    painel.style.top = (r.bottom + 8) + 'px';
    painel.style.right = Math.max(12, window.innerWidth - r.right) + 'px';
    document.body.appendChild(painel);
    desenhar();
  }
  sino.addEventListener('click', function(e){ e.stopPropagation(); abrir(); });
  document.addEventListener('click', function(e){ if (painel && !painel.contains(e.target)) fechar(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') fechar(); });

  /* O convite no Hoje, enquanto este computador nao recebe avisos. */
  function calado(){ try { return localStorage.getItem('pcAvisosNao') === '1'; } catch (e) { return false; } }
  function convite(mostrar){
    var velho = document.getElementById('pcConvite');
    if (!mostrar || calado()){ if (velho) velho.remove(); return; }
    if (velho) return;
    var hoje = document.getElementById('view-hoje');
    if (!hoje) return;
    var c = document.createElement('div'); c.id = 'pcConvite';
    var t = document.createElement('div');
    var b = document.createElement('b'); b.textContent = 'Recebe as tarefas de hoje neste computador';
    var s = document.createElement('span'); s.textContent = 'Um aviso à hora de cada tarefa, a lista do dia às 9h e o que falta fechar às 18h — mesmo com o Farol fechado.';
    t.appendChild(b); t.appendChild(s);
    var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn primary'; ok.textContent = 'Ligar';
    ok.addEventListener('click', function(e){ e.stopPropagation(); if (!painel) abrir(); });
    var nao = document.createElement('button'); nao.type = 'button'; nao.className = 'btn'; nao.textContent = 'Agora não';
    nao.addEventListener('click', function(){ try { localStorage.setItem('pcAvisosNao', '1'); } catch (e) {} c.remove(); });
    c.appendChild(t); c.appendChild(ok); c.appendChild(nao);
    hoje.insertBefore(c, hoje.firstChild);
  }
  function ver(){
    tmPushEstado().then(function(e){
      var falta = !!(e.suportado && e.servidor !== false && !e.subscrito && e.permissao !== 'denied');
      sino.classList.toggle('falta', falta);
      sino.hidden = !e.suportado;
      convite(falta);
    }).catch(function(){});
  }
  ver();
})();
