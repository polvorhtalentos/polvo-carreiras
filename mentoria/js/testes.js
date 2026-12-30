/* Teste DISC e Roda da carreira: aplicação e resultado. A pontuação é feita no servidor. */
(function () {
  'use strict';
  const { esc, par, ic, mi } = P;
  P.TESTES = {
    disc: { n: 'Teste DISC', tempo: 'Cerca de 12 minutos', d: 'Mostra como você costuma agir no trabalho, sob pressão, e o que motiva você.' },
    roda: { n: 'Roda da carreira', tempo: 'Cerca de 10 minutos', d: 'Você avalia dez áreas da sua vida profissional e recebe uma direção com plano de 90 dias.' }
  };
  const NOMES = { D: 'Executor', I: 'Comunicador', S: 'Planejador', C: 'Analista' }, FN = { D: 'Dominância', I: 'Influência', S: 'Estabilidade', C: 'Conformidade' };

  P.blocos.testes = () => {
    const l = P.C.d.testes; if (P.C.teste) return aplicar();
    if (P.C.verTeste) { const t = l.filter(x => x.id === P.C.verTeste)[0]; if (t && t.resultado) return `<div><button class="elo" data-a="teste-fecha">${mi('volta')} Voltar</button></div>` + P.resultado(t, P.nome1(P.C.d.cliente.nome)); }
    return P.cab('Testes', 'Não existe resposta certa. Responda pensando em como você é, não em como gostaria de ser.') + (l.length ? `<div class="grade g2">${l.map(t => { const i = P.TESTES[t.tipo], ok = t.status === 'respondido'; return `<section class="cartao">${ic(t.tipo === 'disc' ? 'diagnostico' : 'testes')}<h2>${i.n}</h2><p>${i.d}</p>${ok ? `<p class="suave">Respondido em ${P.data(t.respondido_em)}.</p>${t.resultado ? `<button class="bt" style="justify-self:start" data-a="teste-ver" data-id="${t.id}">Ver resultado</button>` : '<p><b>Tudo certo por aqui.</b> A leitura do resultado vem na sua próxima conversa.</p>'}` : `<p class="suave">${i.tempo}. Dá pra parar e continuar depois.</p><button class="bt tur" style="justify-self:start" data-a="teste-abrir" data-id="${t.id}">${t.status === 'andamento' ? 'Continuar' : 'Começar'}</button>`}</section>`; }).join('')}</div>` : '<div class="vazio"><p>Nenhum teste liberado agora.</p></div>');
  };
  P.acoes['teste-ver'] = el => { P.C.verTeste = el.dataset.id; P.pintar(); scrollTo(0, 0); };
  P.acoes['teste-fecha'] = () => { P.C.verTeste = null; P.C.teste = null; P.pintar(); scrollTo(0, 0); };

  /* ---------- aplicação ---------- */
  const T = () => P.C.d.testes.filter(t => t.id === P.C.teste.id)[0];
  P.acoes['teste-abrir'] = el => {
    if (P.C.previa) return P.toast('Você está na prévia. O teste só abre pra pessoa mentorada.');
    const t = P.C.d.testes.filter(x => x.id === el.dataset.id)[0], r = Object.assign({}, t.rascunho || {}, P.guarda.ler('polvo_t_' + t.id) || {});
    P.C.teste = { id: t.id, r, desde: Date.now(), tela: r.tela || 0 }; P.pintar(); scrollTo(0, 0);
  };
  function telas(t) {
    const q = t.perguntas; if (t.tipo === 'disc') { const b = []; for (let i = 0; i < q.blocos.length; i += 4) b.push(i); return ['abre', 'eu', 'meio', ...b.map(i => 'b' + i)]; }
    return ['abre', 'voce', ...q.areas.map(a => 'a:' + a.k), 'direcao', 'prioridade'];
  }
  const ESC5 = ['Nada a ver comigo', 'Pouco', 'Mais ou menos', 'Bastante', 'Tudo a ver comigo'];
  const escala = (k, v) => `<div class="escala" role="group">${ESC5.map((t, i) => `<button data-a="t-nota" data-k="${esc(k)}" data-v="${i}" aria-pressed="${v === i}">${t}</button>`).join('')}</div>`;
  function aplicar() {
    const t = T(), q = t.perguntas, r = P.C.teste.r, ts = telas(t), n = P.C.teste.tela, tela = ts[n]; let corpo = '';
    if (tela === 'abre') corpo = `<h1>${P.TESTES[t.tipo].n}</h1><p>${P.TESTES[t.tipo].d}</p><section class="cartao"><ul><li>${P.TESTES[t.tipo].tempo}, num lugar tranquilo.</li><li>Vá pela primeira impressão. Não tem certo nem errado.</li><li>Se precisar parar, suas respostas ficam guardadas.</li></ul></section>
      <section class="cartao"><h3>Seus dados</h3><p>Suas respostas e o resultado são usados só na sua mentoria, por quem conduz o processo com você. Você pode pedir a exclusão quando quiser. ${t.tipo === 'disc' ? 'O DISC descreve preferências de comportamento. Ele não mede competência nem caráter e não é uma avaliação psicológica.' : 'Esta é uma ferramenta de reflexão sobre carreira. Ela não é uma avaliação clínica nem psicológica.'}</p><label class="feito"><input type="checkbox" data-m="t-aceite"${r.aceite ? ' checked' : ''}><span style="text-decoration:none;color:inherit">Li e concordo com o uso das minhas respostas na mentoria.</span></label></section>`;
    if (tela === 'eu' || tela === 'meio') { const s = r[tela] || []; corpo = `<h1>${tela === 'eu' ? 'Quais palavras descrevem como você é?' : 'E como as pessoas esperam que você seja?'}</h1><p>${tela === 'eu' ? 'Pense em você no dia a dia.' : 'Pense no que o trabalho ou o momento atual exige de você.'} Escolha de ${q.minimo} a ${q.maximo}. <b class="num">${P.pl(s.length, 'escolhida', 'escolhidas')}</b></p><div class="palavras">${q.palavras.map((p, i) => `<button class="chip" data-a="t-palavra" data-k="${tela}" data-v="${i}" aria-pressed="${s.includes(i)}">${esc(p)}</button>`).join('')}</div>`; }
    if (/^b\d/.test(tela)) { const i0 = Number(tela.slice(1)), nomes = { comportamento: 'No dia a dia', 'pressão': 'Sob pressão', motivadores: 'O que motiva você' }; corpo = `<h1>${nomes[q.blocos[i0].s] || ''}</h1><p>Em cada situação, marque a frase que <b>mais</b> combina com você e a que <b>menos</b> combina.</p>` + q.blocos.slice(i0, i0 + 4).map((b, j) => { const k = i0 + j, v = (r.blocos || {})[k] || []; return `<section class="cartao" id="bl-${k}"><h2 style="font-size:20px">${esc(b.q)}</h2><div>${b.o.map((o, m) => `<div class="frase"><span>${esc(o)}</span><button class="chip mais" data-a="t-frase" data-k="${k}" data-l="0" data-v="${m}" aria-pressed="${v[0] === m}" aria-label="Mais: ${esc(o)}">Mais</button><button class="chip" data-a="t-frase" data-k="${k}" data-l="1" data-v="${m}" aria-pressed="${v[1] === m}" aria-label="Menos: ${esc(o)}">Menos</button></div>`).join('')}</div></section>`; }).join(''); }
    if (tela === 'voce') corpo = `<h1>Primeiro, o seu momento</h1><section class="cartao"><h3>O que mais parece com você hoje?</h3><div class="chips">${Object.keys(q.momentos).map(k => `<button class="chip" style="white-space:normal" data-a="t-uma" data-k="momento" data-v="${k}" aria-pressed="${r.momento === k}">${esc(q.momentos[k])}</button>`).join('')}</div></section><section class="cartao"><h3>Quanto tempo por semana cabe pra cuidar da carreira?</h3><div class="chips">${Object.keys(q.horas).map(k => `<button class="chip" data-a="t-uma" data-k="horas" data-v="${k}" aria-pressed="${r.horas === k}">${esc(q.horas[k])}</button>`).join('')}</div></section><section class="cartao">${P.campo('Se tudo der certo, como está sua vida profissional daqui a 12 meses?', `<textarea data-i="t-sonho" maxlength="1500">${esc(r.sonho || '')}</textarea>`, 'Opcional')}</section>`;
    if (tela.startsWith('a:')) { const a = q.areas.filter(x => 'a:' + x.k === tela)[0], v = (r.areas || {})[a.k] || []; corpo = `<h1>${esc(a.n)}</h1><p>Quanto cada frase tem a ver com você hoje?</p>${a.frases.map((f, i) => `<section class="cartao"><h3>${esc(f)}</h3>${escala('areas.' + a.k + '.' + i, v[i])}</section>`).join('')}`; }
    if (tela === 'direcao') corpo = `<h1>Pra onde você quer ir</h1><p>Quanto cada frase tem a ver com você hoje?</p>${q.direcao.map(d => `<section class="cartao"><h3>${esc(d.t)}</h3>${escala('direcao.' + d.id, (r.direcao || {})[d.id])}</section>`).join('')}`;
    if (tela === 'prioridade') { const s = r.prioridades || []; corpo = `<h1>O que você quer melhorar primeiro?</h1><p>Escolha até três áreas. Elas pesam mais no seu plano. <b>${P.pl(s.length, 'escolhida', 'escolhidas')}</b></p><div class="palavras">${q.areas.map(a => `<button class="chip" data-a="t-prio" data-v="${a.k}" aria-pressed="${s.includes(a.k)}">${esc(a.n)}</button>`).join('')}</div>`; }
    const fim = n === ts.length - 1;
    return `<div class="teste"><div class="fila entre"><button class="elo" data-a="t-sair">${mi('volta')} Sair e continuar depois</button><span class="peq num">${n + 1} de ${ts.length}</span></div>${P.barra((n + 1) / ts.length * 100, 't')}${corpo}<div class="fixo fila entre">${n ? '<button class="bt cla" data-a="t-passo" data-v="-1">Voltar</button>' : '<span></span>'}<button class="bt" data-a="${fim ? 't-enviar' : 't-passo'}" data-v="1">${fim ? 'Ver resultado' : n ? 'Continuar' : 'Começar'}</button></div></div>`;
  }
  const guarda = () => { P.C.teste.r.tela = P.C.teste.tela; P.guarda.por('polvo_t_' + P.C.teste.id, P.C.teste.r); };
  const fica = () => { guarda(); P.pintar(); };
  function pendente() {
    const t = T(), q = t.perguntas, r = P.C.teste.r, tela = telas(t)[P.C.teste.tela];
    if (tela === 'abre') return r.aceite ? '' : 'Marque que você concorda pra começar.';
    if (tela === 'eu' || tela === 'meio') { const n = (r[tela] || []).length; return n < q.minimo ? `Escolha pelo menos ${q.minimo} palavras. ${n === q.minimo - 1 ? 'Falta 1.' : `Faltam ${q.minimo - n}.`}` : ''; }
    if (/^b\d/.test(tela)) { const i0 = Number(tela.slice(1)); for (let k = i0; k < Math.min(i0 + 4, q.blocos.length); k++) { const v = (r.blocos || {})[k] || []; if (!(v[0] >= 0) || !(v[1] >= 0)) { const e = document.getElementById('bl-' + k); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); return 'Marque uma frase “Mais” e uma “Menos” em cada situação.'; } } }
    if (tela === 'voce') return r.momento && r.horas ? '' : 'Responda as duas primeiras perguntas.';
    if (tela.startsWith('a:')) return [0, 1, 2, 3].every(i => ((r.areas || {})[tela.slice(2)] || [])[i] >= 0) ? '' : 'Responda as quatro frases.';
    if (tela === 'direcao') return q.direcao.every(d => (r.direcao || {})[d.id] >= 0) ? '' : 'Ficou alguma frase sem resposta.';
    return '';
  }
  P.mudou['t-aceite'] = el => { P.C.teste.r.aceite = el.checked; guarda(); };
  P.digitou['t-sonho'] = el => { P.C.teste.r.sonho = el.value; guarda(); };
  P.acoes['t-uma'] = el => { P.C.teste.r[el.dataset.k] = el.dataset.v; fica(); };
  P.acoes['t-palavra'] = el => { const r = P.C.teste.r, k = el.dataset.k, v = Number(el.dataset.v), l = r[k] || []; if (!l.includes(v) && l.length >= T().perguntas.maximo) return P.toast(`O máximo é ${T().perguntas.maximo}. Desmarque uma pra trocar.`); r[k] = l.includes(v) ? l.filter(x => x !== v) : l.concat(v); fica(); };
  P.acoes['t-prio'] = el => { const r = P.C.teste.r, v = el.dataset.v, l = r.prioridades || []; if (!l.includes(v) && l.length >= 3) return P.toast('São até três. Desmarque uma pra trocar.'); r.prioridades = l.includes(v) ? l.filter(x => x !== v) : l.concat(v); fica(); };
  P.acoes['t-frase'] = el => { const r = P.C.teste.r, k = el.dataset.k, l = Number(el.dataset.l), v = Number(el.dataset.v); r.blocos = r.blocos || {}; const b = (r.blocos[k] || [null, null]).slice(); b[l] = b[l] === v ? null : v; if (b[1 - l] === v) b[1 - l] = null; r.blocos[k] = b; fica(); };
  P.acoes['t-nota'] = el => { const r = P.C.teste.r, c = el.dataset.k.split('.'), v = Number(el.dataset.v); r[c[0]] = r[c[0]] || {}; if (c.length === 3) { const l = r[c[0]][c[1]] = r[c[0]][c[1]] || []; l[Number(c[2])] = v; } else r[c[0]][c[1]] = v; fica(); };
  const tempo = () => { const x = P.C.teste; x.r.seg = (x.r.seg || 0) + Math.min(1800, (Date.now() - x.desde) / 1000); x.desde = Date.now(); };
  const sobe = () => P.api('cliente.teste.rascunho', { token: P.C.token, id: P.C.teste.id, respostas: P.C.teste.r }).then(() => { }, () => 0);
  P.acoes['t-passo'] = el => { const d = Number(el.dataset.v); if (d > 0) { const m = pendente(); if (m) return P.toast(m); } tempo(); P.C.teste.tela += d; fica(); T().status = 'andamento'; if (d > 0) sobe(); scrollTo(0, 0); };
  P.acoes['t-sair'] = () => { tempo(); guarda(); if (P.C.teste.tela) sobe(); T().rascunho = P.C.teste.r; P.C.teste = null; P.pintar(); scrollTo(0, 0); };
  P.acoes['t-enviar'] = async el => {
    const m = pendente(); if (m) return P.toast(m); tempo(); const t = T(), r = P.C.teste.r, env = Object.assign({}, r); delete env.tela; delete env.seg;
    if (t.tipo === 'disc') env.blocos = t.perguntas.blocos.map((_, i) => r.blocos[i]);
    el.textContent = 'Calculando'; const s = await P.tenta(() => P.api('cliente.teste.enviar', { token: P.C.token, id: t.id, respostas: env, segundos: r.seg }), el);
    if (!s) { el.textContent = 'Ver resultado'; return; }
    P.C.d.testes[P.C.d.testes.indexOf(t)] = s; P.guarda.tirar('polvo_t_' + t.id); P.C.teste = null; P.C.verTeste = s.id; P.pintar(); scrollTo(0, 0);
  };

  /* ---------- resultado ---------- */
  P.resultado = (t, nome, completo) => (t.tipo === 'disc' ? disc(t, nome, completo) : roda(t, nome, completo));
  const pc = v => Math.round(v) + '%';
  function disc(t, nome, completo) {
    const r = t.resultado, x = r.textos, F = ['D', 'I', 'S', 'C'], top = o => F.slice().sort((a, b) => o[b] - o[a])[0], b = o => P.barras(F.map(f => ({ l: `${NOMES[f]} (${FN[f]})`, v: o[f] * 1.6, t: pc(o[f]), d: f === top(o) })));
    const cs = r.competencias.slice().sort((a, c) => c.v - a.v);
    return `<section class="capa"><div class="dentro"><p>${esc(nome)}, seu jeito de trabalhar hoje</p><h1>${esc(r.perfil)}</h1><p>${esc(x.resumo)}</p></div><div class="faixa"></div></section>
      ${completo && t.segundos < 240 ? '<p class="aviso">Tempo de resposta muito curto. Confirme os pontos principais na conversa.</p>' : ''}
      <div class="grade g2"><section class="cartao"><h2>Como você é</h2>${b(r.natural)}<p class="peq suave">Os quatro fatores aparecem em todo mundo. O que muda é a dose.</p></section><section class="cartao"><h2>Seus pontos fortes</h2><ul>${x.fortes.map(f => `<li>${esc(f)}</li>`).join('')}</ul><h3>Pra equilibrar</h3><p>${esc(x.cuidado)}</p></section>
      <section class="cartao"><h2>O que o momento pede de você</h2>${b(r.meio)}<p class="peq suave">${F.reduce((s, f) => Math.max(s, Math.abs(r.natural[f] - r.meio[f])), 0) >= 15 ? 'Existe uma distância entre como você é e o que o ambiente pede. Isso pode cansar. Vale conversar sobre isso na mentoria.' : 'O que o ambiente pede está perto do seu jeito natural.'}</p></section><section class="cartao"><h2>Sob pressão</h2>${b(r.pressao)}<p>${esc(x.pressao)}</p></section></div>
      <section class="cartao turquesa"><h2>Como usar isso na entrevista</h2><p>${esc(x.entrevista)}</p></section>
      <div class="grade g3"><section class="cartao"><h3>O que motiva você</h3><p>${esc(x.motiva)}</p></section><section class="cartao"><h3>Como você decide</h3><p>${esc(x.decide)}</p></section><section class="cartao"><h3>Onde você rende mais</h3><p>${esc(x.ambiente)}</p></section></div>
      <div class="grade g2"><section class="cartao"><h2>Competências mais naturais</h2>${P.barras(cs.slice(0, 6).map(c => ({ l: c.l, v: c.v, t: String(c.v) })))}</section><section class="cartao"><h2>Pedem mais esforço</h2>${P.barras(cs.slice(-4).reverse().map(c => ({ l: c.l, v: c.v, t: String(c.v) })))}<p class="peq suave">Não são defeitos. São pontos em que uma rotina ou uma parceria ajuda.</p></section></div>
      ${completo ? `<div class="grade g2"><section class="cartao"><h2>Áreas de talento</h2>${P.barras(r.areas.slice().sort((a, c) => c.v - a.v).map(a => ({ l: a.l, v: a.v, t: String(a.v) })))}</section><section class="cartao"><h2>Indicadores do momento</h2>${P.barras(r.indicadores.map(a => ({ l: a.l, v: a.v, t: String(a.v) })))}<h3>Motivadores</h3>${b(r.motivadores)}<p class="peq">Como dar feedback: ${esc(x.feedback)}</p></section></div><section class="cartao"><h2>Respostas</h2><p><b>Como é:</b> ${esc(r.palavras_eu.join(', '))}</p><p><b>Como o meio espera:</b> ${esc(r.palavras_meio.join(', '))}</p><details><summary class="elo seta">Frases que mais combinam</summary><ul style="margin-top:10px">${r.frases.map(f => `<li>${esc(f)}</li>`).join('')}</ul></details><p class="peq suave">Tempo de resposta: ${Math.max(1, Math.round(t.segundos / 60))} min.</p></section>` : ''}
      <p class="peq suave">Respondido em ${P.data(t.respondido_em)}. É um retrato do momento, feito a partir das suas respostas. Descreve preferências, não competência, e não é uma avaliação psicológica.</p>`;
  }

  P.pdiRoda = (t, feito) => `<div class="grade g3">${t.resultado.pdi.map(p => `<section class="cartao"><div class="fila entre"><h3>${esc(p.nome)}</h3><span class="etq ${p.prioridade === 'Alta' ? 'l' : ''}">${esc(p.prioridade)}</span></div><p><b class="num">${P.n1(p.nota)} hoje, meta ${P.n1(p.meta)}</b></p><p>${esc(p.objetivo)}</p><p class="peq suave">${esc(p.porque)}</p>${p.acoes.map(f => `<div><h4>Até ${f.fase} dias</h4>${f.itens.map(a => (feito ? feito(`roda:${t.id}:${a.id}`, a.t) : `<p>${esc(a.t)}</p>`)).join('')}</div>`).join('')}<p class="peq"><b>Como saber que deu certo:</b> ${esc(p.indicador)}</p></section>`).join('')}</div>`;
  function roda(t, nome, completo) {
    const r = t.resultado, d = r.direcao, feito = completo ? null : P.feitoHtml, foco = r.pdi.map(p => p.nome);
    return `<section class="capa"><div class="dentro"><p>${esc(nome)}, a direção que apareceu nas suas respostas</p><h1>${esc(d.n)}</h1><p>${esc(d.texto)}</p></div><div class="faixa"></div></section>
      <div class="grade g2"><section class="cartao"><h2>Sua roda hoje</h2>${P.roda(r.areas, foco)}<p class="peq fila" style="gap:8px"><i style="width:14px;height:14px;border-radius:4px;background:var(--turquesa)"></i>Áreas que entraram no seu plano</p></section>
      <div class="grade" style="align-content:start"><section class="cartao"><div class="dado"><b class="num">${P.n1(r.media)} de 10</b><span>média das dez áreas</span></div>${r.fortes.length ? `<p><b>Seu apoio hoje:</b> ${esc(r.fortes.join(', '))}. Use essas áreas pra puxar as outras.</p>` : '<p>Várias áreas pedem atenção ao mesmo tempo. Comece por uma só.</p>'}${r.sonho ? `<div class="antes"><b>Daqui a 12 meses</b><p>${esc(r.sonho)}</p></div>` : ''}</section>
      <section class="cartao turquesa"><h2>Seu primeiro passo</h2><p>${esc(d.passo)}</p></section></div></div>
      ${r.cuidado ? '<p class="aviso">Sua nota em saúde e energia ficou baixa. Cuide disso antes de acelerar. Se o cansaço ou a tristeza persistirem, procure um serviço de saúde. O CVV atende de graça, 24 horas, pelo telefone 188.</p>' : ''}
      <section class="grade"><div class="cab"><h2>Seu plano de 90 dias</h2><p class="suave">Três áreas pra cuidar. Seu tempo por semana: ${esc(r.horas.toLowerCase())}. ${completo ? '' : 'O que você marcar aqui também aparece no bloco PDI.'}</p></div>${P.pdiRoda(t, feito)}</section>
      <div class="grade g2"><section class="cartao"><h2>Pra avançar em ${esc(d.n.toLowerCase())}</h2><div>${d.acoes.map(a => (feito ? feito(`roda:${t.id}:${a.id}`, a.t) : `<p>${esc(a.t)}</p>`)).join('')}</div></section><section class="cartao escuro"><h2>Leve pra próxima conversa</h2><ul>${d.perguntas.map(p => `<li>${esc(p)}</li>`).join('')}</ul></section></div>
      ${d.apoio ? `<section class="cartao"><h3>Também apareceu: ${esc(d.apoio.n)}</h3><p>${esc(d.apoio.texto)}</p></section>` : ''}
      ${completo ? `<section class="cartao"><h2>Força de cada direção</h2>${P.barras(d.pontos.map(p => ({ l: p.n, v: p.v * 10, t: P.n1(p.v), d: p.n === d.n })))}<p class="peq suave">Momento: ${esc(r.momento)}. Prioridades marcadas: ${esc(r.areas.filter(a => r.prioridades.includes(a.k)).map(a => a.n).join(', ') || 'nenhuma')}.</p></section>` : ''}
      <p class="peq suave">Respondido em ${P.data(t.respondido_em)}. Inspirada na Roda da Vida, adaptada pra carreira. É uma ferramenta de reflexão, não uma avaliação clínica.</p>`;
  }
})();
