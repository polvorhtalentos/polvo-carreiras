/* Casca do app da pessoa mentorada. */
(function () {
  'use strict';
  const { esc, ic } = P;
  P.PAGINAS = {
    inicio: { n: 'Início' }, vagas: { n: 'Vagas', d: 'Acompanhe cada processo' }, diagnostico: { n: 'Diagnóstico', d: 'O que ajustar e por quê' }, perfil: { n: 'Textos do perfil', c: 'Textos', d: 'Prontos pra copiar' }, imagem: { n: 'Foto e banner', d: 'Sua imagem no LinkedIn' }, plano: { n: 'Plano 30-60-90', c: 'Plano', d: 'O que fazer em cada fase' }, pdi: { n: 'PDI', d: 'O que desenvolver' },
    trilha: { n: 'Trilha', d: 'Seu caminho no longo prazo' }, salarios: { n: 'Cargos e salários', d: 'Onde mirar e quanto pedir' }, rede: { n: 'Rede', d: 'Convites e buscas' }, entrevista: { n: 'Entrevista', d: 'Treine e guarde histórias' }, testes: { n: 'Testes', d: 'DISC e Roda da carreira' }, sessoes: { n: 'Sessões', d: 'Combinados das conversas' }, recados: { n: 'Recados', d: 'Fale com a POLVO RH' }
  };
  P.paginasVivas = () => Object.keys(P.PAGINAS).filter(p => ['inicio', 'vagas', 'entrevista', 'recados'].includes(p) || (p === 'testes' ? P.C.d.testes.length : p === 'pdi' ? P.C.d.conteudo.pdi || P.C.d.testes.some(t => t.tipo === 'roda' && t.resultado) : P.C.d.conteudo[p]));
  const conta = p => (p === 'vagas' ? P.C.d.vagas.filter(P.vagaNova).length : p === 'recados' ? P.C.d.recados.filter(r => r.autor === 'polvo' && !r.lido).length : p === 'testes' ? P.C.d.testes.filter(t => t.status !== 'respondido').length : 0);
  const bola = n => (n ? `<span class="bola" aria-label="${n} pra ver">${n}</span>` : '');

  P.entrarCliente = async (token, op) => {
    const o = op || {}; P.admin = false;
    P.C = { token, previa: !!o.previa, filtro: P.filtroVazio(), pag: o.pag || 'inicio' };
    document.getElementById('app').innerHTML = '<main><p class="suave">Abrindo sua mentoria…</p></main>';
    try { P.C.d = await P.api('cliente.abrir', { token, previa: P.C.previa }); } catch (e) {
      const t = e.codigo === 'PAUSADO' ? 'Seu acesso está em pausa' : e.codigo === 'LINK' ? 'Este link não vale mais' : 'Não consegui abrir agora';
      P.C = null; P.porta(`<h1>${t}</h1><p>${esc(e.message)}</p>${e.codigo === 'LINK' || e.codigo === 'PAUSADO' ? '' : '<button class="bt" style="justify-self:start" data-a="recarregar">Tentar de novo</button>'}`); return;
    }
    if (!P.C.previa) { const f = P.fila.iniciar(token); Object.keys(f).forEach(k => { const e = P.C.d.estado[k] = P.C.d.estado[k] || {}; Object.keys(f[k]).forEach(x => { if (f[k][x] === null) delete e[x]; else e[x] = f[k][x]; }); }); P.fila.subir(); }
    P.pintar();
  };
  P.acoes.recarregar = () => location.reload();

  P.pintarCliente = () => {
    const c = P.C, vivas = P.paginasVivas(); if (!vivas.includes(c.pag)) c.pag = 'inicio';
    const at = p => (p === c.pag ? ' aria-current="page"' : ''), bt = p => `<button data-a="ir" data-p="${p}"${at(p)}>${ic(p)}${P.PAGINAS[p].n}${bola(conta(p))}</button>`;
    const fixas = ['inicio', 'vagas', ...['perfil', 'plano', 'entrevista', 'testes', 'recados'].filter(p => vivas.includes(p))].slice(0, 4), resto = vivas.filter(p => !fixas.includes(p)), pend = resto.reduce((s, p) => s + conta(p), 0);
    return `${c.previa ? `<div class="faixa-demo"><span>Prévia do que ${esc(P.nome1(c.d.cliente.nome))} vê. Nada é salvo.</span><button class="elo" data-a="sair-previa">Voltar ao painel</button></div>` : P.demo ? P.faixaDemo('cliente') : ''}
      <div class="casca"><aside class="lado escuro"><img class="logo" src="img/logo-branco-e-turquesa.svg" alt="POLVO RH"><nav aria-label="Blocos">${vivas.map(bt).join('')}</nav><p class="pe"><span class="salvo" role="status">${esc(P.salvoTxt)}</span></p></aside>
      <div><div class="topo escuro"><img src="img/logo-branco-e-turquesa.svg" alt="POLVO RH"><span class="fim salvo">${esc(P.salvoTxt)}</span></div><main id="conteudo" tabindex="-1" class="${c.pag === 'vagas' ? 'larga' : ''}" style="outline:0">${P.blocos[c.pag]()}</main></div>
      <nav class="baixo" aria-label="Principal">${fixas.map(p => `<button data-a="ir" data-p="${p}"${at(p)}>${ic(p)}${P.PAGINAS[p].c || P.PAGINAS[p].n}${bola(conta(p))}</button>`).join('')}<button data-a="mais"${resto.includes(c.pag) ? ' aria-current="page"' : ''}>${ic('mais')}Mais${bola(pend)}</button></nav></div>`;
  };
  P.acoes.mais = () => { const f = ['inicio', 'vagas', 'perfil', 'plano', 'entrevista', 'testes', 'recados'].filter(p => P.paginasVivas().includes(p)).slice(0, 4); P.abrir('Todos os blocos', () => `<div class="grade" style="gap:10px">${P.paginasVivas().filter(p => !f.includes(p)).map(p => `<button class="bloco-c" data-a="ir" data-p="${p}">${ic(p)}<b>${P.PAGINAS[p].n} ${bola(conta(p))}</b><span class="peq suave">${P.PAGINAS[p].d}</span></button>`).join('')}</div>`); };
  P.acoes.ir = el => { P.fechar(); const c = P.C; c.pag = el.dataset.p; c.verTeste = null; c.editando = null; if (c.teste) { P.guarda.por('polvo_t_' + c.teste.id, c.teste.r); c.teste = null; } P.marcarRota(true); P.pintar(); scrollTo(0, 0); const m = document.getElementById('conteudo'); if (m) m.focus({ preventScroll: true }); if (el.dataset.vaga) P.abrirVaga(el.dataset.vaga); };
  P.acoes['sair-previa'] = () => { const id = P.C.previaDe; P.C = null; P.ir({ quem: 'admin', pag: 'pessoa', id }); };
})();
