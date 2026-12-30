/* Conversa com o servidor e fila de gravação da pessoa mentorada. */
(function () {
  'use strict';
  P.demo = !P.API_URL || /[?&]demo\b/.test(location.search);

  P.api = async (acao, dados) => {
    const pedido = Object.assign({ acao }, dados);
    if (P.demo) { await new Promise(r => setTimeout(r, 30)); const r = JSON.parse(JSON.stringify(window.api(JSON.parse(JSON.stringify(pedido))))); return abrir(r); }
    let resp;
    try {
      const corta = new AbortController(), t = setTimeout(() => corta.abort(), 45000);
      resp = await fetch(P.API_URL, { method: 'POST', body: JSON.stringify(pedido), signal: corta.signal, redirect: 'follow' }); clearTimeout(t);
      resp = await resp.json();
    } catch (e) { const x = new Error('Não consegui falar com o servidor. Confira sua internet e tente de novo.'); x.codigo = 'REDE'; throw x; }
    return abrir(resp);
  };
  function abrir(r) { if (r.ok) return r.dados; const e = new Error(r.erro || 'Algo deu errado.'); e.codigo = r.codigo; throw e; }

  /* Painel: guarda a sessão e volta pra porta quando ela termina */
  P.adm = async (acao, dados) => {
    try { return await P.api('admin.' + acao, Object.assign({ sessao: P.guarda.ler('polvo_adm') }, dados)); } catch (e) {
      if (e.codigo === 'SESSAO') { P.guarda.tirar('polvo_adm'); P.ir({ quem: 'admin' }); }
      throw e;
    }
  };
  /* Roda uma ação com aviso de erro. Devolve undefined se falhar. */
  P.tenta = async (f, el) => { if (el) el.disabled = true; try { return await f(); } catch (e) { P.toast(e.message); console.warn(e); return undefined; } finally { if (el) el.disabled = false; } };

  /* Fila: cada mudança aparece na hora, fica guardada no aparelho e sobe em lote */
  let fila = {}, relogio, subindo = false, chave = '';
  P.fila = {
    iniciar(token) { chave = 'polvo_fila_' + token.slice(0, 12); fila = P.guarda.ler(chave) || {}; return fila; },
    por(k, muda) { fila[k] = Object.assign(fila[k] || {}, muda); P.guarda.por(chave, fila); mostrar('Salvando'); clearTimeout(relogio); relogio = setTimeout(P.fila.subir, 900); },
    async subir() {
      clearTimeout(relogio); if (subindo || !Object.keys(fila).length) return;
      const lote = fila; fila = {}; subindo = true;
      try { await P.api('cliente.estado', { token: P.C.token, lote }); P.guarda.por(chave, fila); mostrar('Salvo'); } catch (e) {
        Object.keys(fila).forEach(k => { lote[k] = Object.assign(lote[k] || {}, fila[k]); }); fila = lote; P.guarda.por(chave, fila);
        mostrar(e.codigo === 'REDE' ? 'Sem conexão, guardado aqui' : 'Não salvou'); if (e.codigo !== 'REDE') P.toast(e.message); else relogio = setTimeout(P.fila.subir, 15000);
      }
      subindo = false; if (Object.keys(fila).length) { clearTimeout(relogio); relogio = setTimeout(P.fila.subir, P.salvoTxt.indexOf('Sem') === 0 ? 15000 : 900); }
    }
  };
  P.salvoTxt = '';
  function mostrar(t) { P.salvoTxt = t; document.querySelectorAll('.salvo').forEach(e => { e.textContent = t; }); }
  addEventListener('online', () => P.C && P.fila.subir());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && P.C && !P.C.previa) P.fila.subir(); });
})();
