/* Rotas e desenho da tela. */
(function () {
  'use strict';
  const app = () => document.getElementById('app'), T_CHAVE = 'polvo_link';
  P.R = { quem: 'porta' };

  P.porta = miolo => { app().innerHTML = `<div class="porta"><div class="miolo"><img src="img/logo-lilas-e-turquesa.svg" alt="POLVO RH">${miolo}</div><div class="arte"></div></div>`; };
  P.faixaDemo = quem => `<div class="faixa-demo"><span>Demonstração com pessoas fictícias. O que você mudar fica só neste navegador.</span><button class="elo" data-a="demo-troca" data-v="${quem === 'admin' ? 'cliente' : 'admin'}">${quem === 'admin' ? 'Ver como cliente' : 'Ver como admin'}</button><button class="elo" data-a="demo-zera">Recomeçar</button></div>`;

  /* Redesenha mantendo foco, cursor e rolagem horizontal */
  P.pintar = () => {
    const f = document.activeElement, id = f && app().contains(f) ? f.id : '', sel = id && 'selectionStart' in f ? (() => { try { return [f.selectionStart, f.selectionEnd]; } catch (e) { return null; } })() : null;
    const y = scrollY, rol = Array.from(document.querySelectorAll('.quadro,.rola'), e => e.scrollLeft);
    if (P.C) app().innerHTML = P.pintarCliente(); else if (P.admin && P.A.d && P.guarda.ler('polvo_adm')) { if (P.R.pag === 'pessoa' && !P.A.x) return; app().innerHTML = P.pintarAdmin(); } else return;
    document.querySelectorAll('.quadro,.rola').forEach((e, i) => { if (rol[i]) e.scrollLeft = rol[i]; });
    if (id) { const e = document.getElementById(id); if (e) { e.focus({ preventScroll: true }); if (sel && sel[0] !== null) try { e.setSelectionRange(sel[0], sel[1]); } catch (x) { /* campo sem cursor */ } } }
    scrollTo(0, y); if (P.C) { const d = P.depois[P.C.pag]; if (d) d(); } else if (P.depoisAdmin) P.depoisAdmin();
  };

  function escrever(hash, novo) { try { if (location.hash === hash) return; history[novo ? 'pushState' : 'replaceState'](null, '', hash); } catch (e) { /* visualização embutida */ } }
  P.marcarRota = novo => { if (!P.C || P.C.previa) return; escrever(P.demo ? '#demo-' + P.C.pag : '#c=' + P.C.token + '&p=' + P.C.pag, novo); };
  P.ir = r => { P.R = r; if (r.quem === 'admin') { P.C = null; P.admin = true; if (P.A.x && r.id !== P.A.x.cliente.id) P.A.x = null; P.A.verTeste = null; P.A.sel = {}; if (r.aba !== 'conteudo') { P.A.bloco = ''; P.A.ed = null; } escrever('#admin' + (r.pag ? '-' + [r.pag, r.id, r.aba].filter(Boolean).join('-') : ''), true); P.entrarAdmin(); } };

  function ler() {
    let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { /* fica como está */ }
    if (h.startsWith('admin')) { const [, pag, id, aba] = h.split('-'); return { quem: 'admin', pag, id, aba }; }
    if (P.demo) return h.startsWith('demo') ? { quem: 'demo', pag: h.split('-')[1] } : { quem: 'porta' };
    const q = new URLSearchParams(h); if (q.get('c')) return { quem: 'cliente', token: q.get('c'), pag: q.get('p') };
    const g = P.guarda.ler(T_CHAVE); return g ? { quem: 'cliente', token: g, pag: '' } : { quem: 'porta' };
  }
  async function abrir() {
    P.fechar(); const r = ler();
    if (r.quem === 'admin') { P.C = null; if (P.A.x && r.id !== P.A.x.cliente.id) P.A.x = null; P.R = r; return P.entrarAdmin(); }
    if (r.quem === 'demo') { r.token = P.demoToken(); r.quem = 'cliente'; }
    if (r.quem === 'cliente') {
      if (P.C && !P.C.previa && P.C.token === r.token) { P.C.pag = r.pag || 'inicio'; P.C.verTeste = null; P.pintar(); return; }
      if (P.C && !P.C.previa) await P.fila.subir();
      P.R = r; await P.entrarCliente(r.token, { pag: r.pag }); if (P.C) { if (!P.demo) P.guarda.por(T_CHAVE, r.token); P.marcarRota(false); } else if (!location.hash) P.guarda.tirar(T_CHAVE); return;
    }
    P.C = null; P.admin = false;
    P.porta(P.demo ? '<h1>Mentoria POLVO RH</h1><p>Esta é a demonstração do app, com pessoas e vagas fictícias. Escolha por onde quer entrar.</p><div class="fila"><button class="bt" data-a="demo-troca" data-v="cliente">Ver como cliente</button><button class="bt cla" data-a="demo-troca" data-v="admin">Ver como admin</button></div>' : '<h1>Seu espaço da mentoria abre com um link só seu</h1><p>Abra a mensagem que você recebeu da POLVO RH e toque no link. Se não encontrar, peça um novo.</p><p><button class="elo" data-a="ir-admin">Entrar no painel</button></p>');
  }
  P.acoes['ir-admin'] = () => P.ir({ quem: 'admin' });
  P.acoes['demo-troca'] = async el => { P.fechar(); P.A.d = P.A.x = null; P.A.sujo = false; if (el.dataset.v === 'admin') { P.C = null; await P.demoAdmin(); P.ir({ quem: 'admin', pag: 'pessoas' }); } else { P.C = null; P.R = { quem: 'cliente' }; await P.entrarCliente(P.demoToken()); P.marcarRota(true); } scrollTo(0, 0); };
  P.acoes['demo-zera'] = () => P.confirmar('Recomeçar a demonstração?', 'Tudo o que você mudou aqui volta ao começo.', 'Recomeçar', async () => { P.demoZera(); P.A.d = P.A.x = null; P.A.sujo = false; const a = P.admin; P.C = null; if (a) { await P.demoAdmin(); P.ir({ quem: 'admin', pag: 'pessoas' }); } else await P.entrarCliente(P.demoToken()); });
  addEventListener('hashchange', abrir); addEventListener('popstate', () => { if (!('onhashchange' in window)) abrir(); });

  (async () => {
    try { if (P.demo) await P.prepararDemo(); await abrir(); } catch (e) { console.error(e); P.porta('<h1>Não consegui abrir</h1><p>Atualize a página. Se continuar, avise quem conduz sua mentoria.</p>'); }
  })();
})();
