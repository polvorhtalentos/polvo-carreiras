/* Páginas da pessoa mentorada, uma função por bloco. */
(function () {
  'use strict';
  const { esc, rico, par, ic, mi } = P;
  const cont = b => (P.C.d.conteudo[b] || {});
  const est = k => (P.C.d.estado[k] = P.C.d.estado[k] || {});
  const lista = v => (Array.isArray(v) ? v : []);
  const fora = (u, t) => (P.url(u) ? `<a class="elo" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t || 'Abrir')} ${mi('sair')}</a>` : esc(t || ''));

  P.guardar = (chave, muda) => {
    const e = est(chave); Object.keys(muda).forEach(k => { if (muda[k] === null) delete e[k]; else e[k] = muda[k]; });
    if (P.C.previa) { P.toast('Você está na prévia. Nada é salvo aqui.'); return; }
    P.fila.por(chave, muda);
  };

  /* ---------- tarefas e progresso ---------- */
  P.tarefas = (c, testes) => {
    const r = []; const por = (bloco, pre, l, txt) => lista(l).forEach(i => i.id && r.push({ bloco, k: pre + ':' + i.id, t: txt(i) }));
    por('perfil', 'perfil', (c.perfil || {}).passos, i => i.titulo);
    por('perfil', 'exp', (c.perfil || {}).experiencias, i => 'Experiência: ' + (i.cargo || '') + (i.empresa ? ', ' + i.empresa : ''));
    lista((c.plano || {}).fases).forEach(f => por('plano', 'plano', f.itens, i => i.t));
    por('pdi', 'pdi', (c.pdi || {}).itens, i => i.acao || i.gap);
    lista(testes).forEach(t => { if (t.tipo === 'roda' && t.resultado) { t.resultado.direcao.acoes.forEach(a => r.push({ bloco: 'pdi', k: `roda:${t.id}:${a.id}`, t: a.t })); t.resultado.pdi.forEach(p => p.acoes.forEach(f => f.itens.forEach(a => r.push({ bloco: 'pdi', k: `roda:${t.id}:${a.id}`, t: a.t })))); } });
    lista((c.sessoes || {}).itens).forEach(s => por('sessoes', 'sess', s.combinados, i => i.t));
    return r;
  };
  P.progresso = (tarefas, feitos, bloco) => { const l = bloco ? tarefas.filter(t => t.bloco === bloco) : tarefas; return { f: l.filter(t => feitos[t.k]).length, n: l.length }; };
  const feito = (k, t) => `<label class="feito"><input type="checkbox" data-m="feito" id="f-${esc(k)}" data-k="${esc(k)}"${est('feitos')[k] ? ' checked' : ''}><span>${rico(t)}</span></label>`;
  P.mudou.feito = el => { P.guardar('feitos', { [el.dataset.k]: el.checked ? P.hoje() : null }); P.pintar(); };

  /* ---------- texto pronto, com campos editáveis ---------- */
  const textos = {};
  const CAMPO = /\[([^\]\n]{1,120})\](?!\()/g;
  function chaves(id, texto) {
    const l = []; let m, n = 0; CAMPO.lastIndex = 0;
    while ((m = CAMPO.exec(texto))) { const curto = m[1].length <= 2; l.push({ rotulo: m[1], k: id + '|' + m[1].slice(0, 60) + (curto ? '#' + n : '') }); n++; }
    return l;
  }
  const semNegrito = t => t.replace(/\*\*([^*\n]+)\*\*/g, '$1');
  P.textoFinal = id => {
    const x = textos[id], meu = est('textos')[id]; if (typeof meu === 'string') return meu;
    const ks = chaves(id, x.texto); let n = 0; return semNegrito(x.texto.replace(CAMPO, (t) => { const v = est('campos')[ks[n++].k]; return v || t; }));
  };
  function miolo(id) {
    const x = textos[id], meu = est('textos')[id];
    if (typeof meu === 'string') return esc(meu).replace(/\[([^\]\n<]{1,120})\]/g, '<span class="falta">$1</span>');
    const ks = chaves(id, x.texto); let n = 0;
    return esc(semNegrito(x.texto)).replace(/\[([^\]\n]{1,160})\](?!\()/g, (t, r) => { const c = ks[n++]; const v = c && est('campos')[c.k]; return v ? `<span class="posto">${esc(v)}</span>` : `<span class="falta">${r}</span>`; });
  }
  const conta = id => { const x = textos[id], t = P.textoFinal(id).length; return x.limite ? `${t} de ${x.limite} caracteres${t > x.limite ? '. Passou do limite, corte um pouco' : ''}` : `${t} caracteres`; };

  P.textoPronto = (id, texto, op) => {
    const o = op || {}; textos[id] = { texto: String(texto || ''), limite: Number(o.limite) || 0 };
    const editando = P.C.editando === id, meu = typeof est('textos')[id] === 'string';
    if (editando) return `<div class="grade" style="gap:12px"><label class="campo">Sua versão<textarea id="ed-${esc(id)}" data-i="texto-meu" data-id="${esc(id)}" rows="8">${esc(P.textoFinal(id))}</textarea></label><div class="fila"><button class="bt" data-a="texto-ok" data-id="${esc(id)}">Pronto</button><button class="bt cla" data-a="texto-volta" data-id="${esc(id)}">Voltar ao texto sugerido</button><span class="peq suave num" data-conta="${esc(id)}">${conta(id)}</span></div></div>`;
    const vistos = {}, ks = meu ? [] : chaves(id, textos[id].texto).filter(c => (vistos[c.k] ? false : (vistos[c.k] = 1)));
    return `<div class="grade" style="gap:12px"><div class="texto" data-texto="${esc(id)}">${miolo(id)}</div>
      ${ks.length ? `<details data-d="campos-${esc(id)}"${P.abertos['campos-' + id] === false ? '' : ' open'}><summary class="elo seta">Preencher ${P.pl(ks.length, 'campo', 'campos')}</summary><div class="form dois" style="padding-top:12px">${ks.map((c, i) => P.campo(c.rotulo, `<input id="c-${esc(id)}-${i}" data-i="campo" data-id="${esc(id)}" data-k="${esc(c.k)}" value="${esc(est('campos')[c.k] || '')}" autocomplete="off">`)).join('')}</div></details>` : ''}
      <div class="fila"><button class="bt" data-a="texto-copiar" data-id="${esc(id)}">${mi('copiar')} Copiar texto</button><button class="bt cla" data-a="texto-editar" data-id="${esc(id)}">${mi('editar')} Editar</button><span class="peq suave num" data-conta="${esc(id)}">${conta(id)}</span></div></div>`;
  };
  const atualiza = id => { document.querySelectorAll(`[data-texto="${CSS.escape(id)}"]`).forEach(e => { e.innerHTML = miolo(id); }); document.querySelectorAll(`[data-conta="${CSS.escape(id)}"]`).forEach(e => { e.textContent = conta(id); }); };
  P.digitou.campo = el => { P.guardar('campos', { [el.dataset.k]: el.value.trim() ? el.value : null }); atualiza(el.dataset.id); };
  P.digitou['texto-meu'] = el => { P.guardar('textos', { [el.dataset.id]: el.value }); document.querySelectorAll(`[data-conta="${CSS.escape(el.dataset.id)}"]`).forEach(e => { e.textContent = conta(el.dataset.id); }); };
  P.acoes['texto-copiar'] = el => { const t = P.textoFinal(el.dataset.id), n = (t.match(CAMPO) || []).length; P.copiar(t, n ? `Copiado. Ainda ${n === 1 ? 'falta 1 campo' : `faltam ${n} campos`} pra preencher.` : 'Texto copiado'); };
  P.acoes['texto-editar'] = el => { P.C.editando = el.dataset.id; P.pintar(); const t = document.getElementById('ed-' + el.dataset.id); if (t) t.focus(); };
  P.acoes['texto-ok'] = () => { P.C.editando = null; P.pintar(); };
  P.acoes['texto-volta'] = el => { P.guardar('textos', { [el.dataset.id]: null }); P.C.editando = null; P.pintar(); };
  P.acoes['copia-attr'] = el => P.copiar(el.dataset.v, el.dataset.ok);

  const nota = n => { if (!n) return ''; const s = P.simples(n); return `<span class="etq ${s.startsWith('reesc') ? 'p' : s.startsWith('mant') || s.startsWith('ideal') || s.startsWith('ok') ? 't' : 'l'}">${esc(n.charAt(0).toUpperCase() + n.slice(1).toLowerCase())}</span>`; };
  const elos = l => `<div class="fila">${lista(l).filter(i => P.url(i.u)).map(i => `<a class="bt cla men" href="${esc(i.u)}" target="_blank" rel="noopener noreferrer">${esc(i.t)} ${mi('sair')}</a>`).join('')}</div>`;
  const B = (P.blocos = {});

  /* ---------- início ---------- */
  B.inicio = () => {
    const c = cont('inicio'), d = P.C.d, ts = P.tarefas(d.conteudo, d.testes), pr = P.progresso(ts, est('feitos')), a = c.aderencia || {};
    const ac = [], pend = d.testes.filter(t => t.status !== 'respondido'), novas = d.vagas.filter(P.vagaNova), hoje = P.hoje();
    d.recados.filter(r => r.autor === 'polvo' && !r.lido).slice(-1).forEach(r => ac.push(['recados', 'Leia o recado novo', r.texto.slice(0, 90)]));
    pend.forEach(t => ac.push(['testes', t.status === 'andamento' ? `Termine: ${P.TESTES[t.tipo].n}` : `Responda: ${P.TESTES[t.tipo].n}`, P.TESTES[t.tipo].tempo]));
    d.vagas.filter(v => v.proxima_data && v.proxima_data <= hoje && v.etapa !== 'encerrada').forEach(v => ac.push(['vagas', v.proxima_acao || 'Dar o próximo passo', `${v.titulo}${v.empresa ? ', ' + v.empresa : ''} · ${v.proxima_data === hoje ? 'hoje' : 'era pra ' + P.data(v.proxima_data)}`, v.id]));
    if (novas.length) ac.push(['vagas', P.pl(novas.length, 'vaga nova pra você ver', 'vagas novas pra você ver'), novas.slice(0, 2).map(v => v.titulo).join(' · ')]);
    const semResp = lista(cont('diagnostico').confirmar).filter(i => !est('confirma')[i.id]); if (semResp.length) ac.push(['diagnostico', 'Confirme algumas informações', P.pl(semResp.length, 'ponto pra responder', 'pontos pra responder')]);
    ts.filter(t => !est('feitos')[t.k]).slice(0, Math.max(1, 5 - ac.length)).forEach(t => ac.push([t.bloco, t.t, P.PAGINAS[t.bloco].n]));
    return `<section class="capa"><div class="dentro"><h1>${rico(c.titulo || `${P.nome1(d.cliente.nome)}, este é o seu espaço de carreira`)}</h1>${par(c.lead || (d.cliente.alvo ? 'Seu alvo: ' + d.cliente.alvo : ''))}
        ${pr.n ? `<div style="display:grid;gap:8px;max-width:420px"><div class="fila entre"><span>Seu andamento</span><span class="num">${pr.f} de ${pr.n}</span></div>${P.barra(pr.f / pr.n * 100)}</div>` : ''}</div><div class="faixa"></div></section>
      <div class="grade g2"><section class="cartao"><h2>Seu próximo passo</h2><div>${ac.length ? ac.slice(0, 6).map(x => `<button class="acao-l" data-a="ir" data-p="${x[0]}"${x[3] ? ` data-vaga="${esc(x[3])}"` : ''}><span><span style="display:block">${rico(x[1])}</span><span class="peq suave" style="font-weight:400">${esc(x[2] || '')}</span></span></button>`).join('') : '<p>Tudo em dia por aqui. Aproveite pra olhar as vagas ou treinar uma pergunta de entrevista.</p>'}</div></section>
      ${a.valor ? `<section class="cartao escuro"><h2>Aderência ao alvo hoje</h2>${P.medidor(a.valor, 'Aderência')}${par(a.alvo)}${lista(a.partes).length ? `<div>${lista(a.partes).map(p => `<div class="lb"><span>${esc(p.t)}</span><b class="num">${esc(p.v)}%</b></div>`).join('')}</div>` : ''}${par(a.nota || 'É uma leitura de consultoria, não uma nota de prova. É o nosso ponto de partida.', 'peq')}</section>` : ''}</div>
      ${lista(c.stats).length ? `<section class="cartao"><div class="grade g3">${lista(c.stats).map(s => `<div class="dado"><b>${esc(s.v)}</b><span>${esc(s.t)}</span></div>`).join('')}</div></section>` : ''}
      ${c.citacao ? `<section class="cartao turquesa">${par(c.citacao)}</section>` : ''}
      <section class="grade"><h2>Tudo da sua mentoria</h2><div class="grade g3">${P.paginasVivas().filter(p => p !== 'inicio').map(p => { const g = P.progresso(ts, est('feitos'), p), et = d.vagas.filter(v => v.etapa !== 'encerrada').length; return `<button class="bloco-c" data-a="ir" data-p="${p}">${ic(p)}<b>${P.PAGINAS[p].n}</b><span class="peq suave">${p === 'vagas' ? P.pl(et, 'vaga em aberto', 'vagas em aberto') : g.n ? `${g.f} de ${g.n} concluídos` : P.PAGINAS[p].d}</span></button>`; }).join('')}</div></section>
      ${lista(c.materiais).length ? `<section class="cartao"><h2>Materiais</h2>${elos(c.materiais)}</section>` : ''}
      <p class="peq suave">Este link é só seu e abre direto, sem senha. Guarde nos favoritos e não compartilhe.</p>`;
  };

  /* ---------- diagnóstico ---------- */
  B.diagnostico = () => {
    const c = cont('diagnostico');
    return P.cab(c.titulo || 'Diagnóstico', c.intro) + (c.destaque ? `<section class="cartao lilas">${par(c.destaque)}</section>` : '')
      + (lista(c.itens).length ? `<section class="cartao"><ul class="lista">${c.itens.map(i => `<li class="grade" style="gap:7px"><div class="fila entre"><h3>${esc(i.campo)}</h3>${nota(i.nota)}</div>${i.hoje ? `<p class="suave peq">Hoje: ${rico(i.hoje)}</p>` : ''}${par(i.texto)}</li>`).join('')}</ul></section>` : '')
      + (lista(c.confirmar).length ? `<section class="cartao"><h2>Preciso que você me confirme</h2><ul class="lista">${c.confirmar.map(i => `<li class="grade" style="gap:9px"><div>${i.d ? `<h4>${esc(i.t)}</h4>` : ''}${par(i.d || i.t)}</div><label class="campo"><span class="sr">Sua resposta</span><textarea id="cf-${esc(i.id)}" rows="2" style="min-height:56px" data-i="confirma" data-k="${esc(i.id)}" placeholder="Escreva sua resposta">${esc(est('confirma')[i.id] || '')}</textarea></label></li>`).join('')}</ul></section>` : '');
  };
  P.digitou.confirma = el => P.guardar('confirma', { [el.dataset.k]: el.value.trim() ? el.value : null });

  /* ---------- salários ---------- */
  B.salarios = () => {
    const c = cont('salarios'), f = P.C.fsal || 'todos', l = lista(c.cargos).filter(i => f === 'todos' || (i.grupo || 'agora') === f), todos = lista(c.cargos);
    const num = v => Number(v) || 0, max = Math.max(1, ...todos.map(i => num(i.max))) * 1.04, min = Math.min(...todos.map(i => num(i.min)), max) * .7, x = v => (num(v) - min) / (max - min) * 100, rs = v => 'R$ ' + num(v).toLocaleString('pt-BR');
    return P.cab(c.titulo || 'Cargos e salários', c.intro)
      + (todos.length ? `<section class="cartao">${todos.some(i => i.grupo === 'futuro') ? `<div class="chips">${[['todos', 'Todos'], ['agora', 'Alvo agora'], ['futuro', 'Evolução']].map(o => `<button class="chip" data-a="fsal" data-v="${o[0]}" aria-pressed="${f === o[0]}">${o[1]}</button>`).join('')}</div>` : ''}<div>${l.map(i => `<div class="faixa-s"><div class="fila entre"><b>${esc(i.cargo)}</b><span class="num">${rs(i.min)} a ${rs(i.max)}</span></div><div class="trilho"><i class="${i.alvo ? 'alvo' : ''}" style="left:${x(i.min)}%;width:${Math.max(2, x(i.max) - x(i.min))}%"></i></div>${i.nota ? `<span class="peq suave">${rico(i.nota)}</span>` : ''}</div>`).join('')}</div>${todos.some(i => i.alvo) ? '<p class="peq fila" style="gap:8px"><i style="width:22px;height:12px;border-radius:6px;background:var(--lilas)"></i>Onde mirar agora</p>' : ''}</section>` : '')
      + `<div class="grade g2">${c.ancora ? `<section class="cartao lilas"><h2>Sua âncora de negociação</h2>${par(c.ancora)}</section>` : ''}<section class="cartao turquesa"><h2>Vaga “a combinar” também conta</h2>${par(c.alerta || 'Muita vaga boa não mostra o salário. Se você filtrar só as que mostram, perde oportunidade. Use a faixa pra negociar na entrevista, não pra cortar a lista.')}</section></div>${c.fontes ? `<p class="peq suave">Fontes: ${rico(c.fontes)}</p>` : ''}`;
  };
  P.acoes.fsal = el => { P.C.fsal = el.dataset.v; P.pintar(); };

  /* ---------- plano ---------- */
  B.plano = () => {
    const c = cont('plano'), s = P.semana();
    return P.cab(c.titulo || 'Plano 30-60-90', c.intro) + `<div class="grade g3">${lista(c.fases).map((f, i) => { const n = lista(f.itens).filter(t => est('feitos')['plano:' + t.id]).length; return `<section class="cartao${i === 0 ? ' lilas' : ''}"><div class="fila entre peq"><span>${esc(f.nome)}</span><span class="num">${n} de ${lista(f.itens).length}</span></div><h2>${esc(f.titulo)}</h2><div>${lista(f.itens).map(t => feito('plano:' + t.id, t.t)).join('')}</div></section>`; }).join('')}</div>`
      + (lista(c.metas).length ? `<section class="cartao"><div><h2>Metas desta semana</h2><p class="suave peq">Zera toda segunda. Toque no + a cada ação feita.</p></div><div class="grade g3">${c.metas.map(m => { const k = s + ':' + m.id, v = Number(est('metas')[k]) || 0, n = Number(m.n) || 0; return `<div class="cartao gelo"><div class="fila entre"><span class="dado"><b class="num">${v}${n ? ` de ${n}` : ''}</b></span><span class="fila" style="gap:4px"><button class="redondo" data-a="meta" data-k="${esc(k)}" data-n="-1" aria-label="Tirar um">−</button><button class="redondo" style="background:var(--preto);color:#fff" data-a="meta" data-k="${esc(k)}" data-n="1" aria-label="Somar um">${mi('mais')}</button></span></div>${n ? P.barra(v / n * 100, 't') : ''}<span>${rico(m.t)}</span></div>`; }).join('')}</div></section>` : '');
  };
  P.acoes.meta = el => { const k = el.dataset.k, v = Math.max(0, (Number(est('metas')[k]) || 0) + Number(el.dataset.n)); P.guardar('metas', { [k]: v || null }); P.pintar(); };

  /* ---------- pdi ---------- */
  B.pdi = () => {
    const c = cont('pdi'), eixos = lista((c.radar || {}).eixos), rodas = P.C.d.testes.filter(t => t.tipo === 'roda' && t.resultado).slice(-1);
    return P.cab(c.titulo || 'Plano de desenvolvimento', c.intro || 'O que desenvolver, como e até quando.')
      + `<div class="grade ${eixos.length ? 'g53' : ''}">${lista(c.itens).length ? `<section class="cartao"><ul class="lista">${c.itens.map(i => `<li class="grade" style="gap:4px"><div class="fila"><h3>${esc(i.gap)}</h3><span class="etq ${P.simples(i.prioridade).startsWith('alta') ? 'l' : ''}">${esc(i.prioridade || '')}</span></div>${feito('pdi:' + i.id, i.acao || '')}${i.prazo ? `<span class="peq suave">Prazo: ${esc(i.prazo)}</span>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${eixos.length ? `<section class="cartao"><h2>Radar de competências</h2>${P.radar(eixos)}<p class="peq suave">De 0 a 10. É uma leitura de consultoria, não uma avaliação validada.</p></section>` : ''}</div>`
      + rodas.map(t => `<section class="grade"><h2>Da sua Roda da carreira</h2>${P.pdiRoda(t, feito)}</section>`).join('');
  };
  P.feitoHtml = feito;

  /* ---------- trilha ---------- */
  B.trilha = () => { const c = cont('trilha'); return P.cab(c.titulo || 'Trilha de desenvolvimento', c.intro) + `<div class="grade g3">${lista(c.fases).map((f, i) => `<section class="cartao${i === 0 ? ' lilas' : ''}"><h2>${esc(f.periodo)}</h2>${par(f.texto)}<div class="chips">${lista(f.chips).map(t => `<span class="etq" style="white-space:normal;color:var(--preto)">${esc(t)}</span>`).join('')}</div></section>`).join('')}</div>`; };

  /* ---------- rede ---------- */
  B.rede = () => {
    const c = cont('rede');
    return P.cab(c.titulo || 'Rede e prospecção', c.intro) + lista(c.modelos).map(m => `<section class="cartao"><h2>${esc(m.t || 'Modelo de convite')}</h2>${P.textoPronto('rede:' + m.id, m.texto, { limite: m.limite })}</section>`).join('')
      + `<div class="grade g2">${lista(c.buscas).length ? `<section class="cartao"><h2>Buscas prontas</h2><p class="suave">Abrem a lista atual de pessoas. Entre no LinkedIn antes.</p>${elos(c.buscas)}</section>` : ''}${lista(c.seguir).length ? `<section class="cartao"><h2>Pra seguir</h2><ul class="lista">${c.seguir.map(s => `<li>${P.url(s.u) ? fora(s.u, s.t) : `<b>${esc(s.t)}</b>`}${s.d ? `<p class="suave peq">${rico(s.d)}</p>` : ''}</li>`).join('')}</ul></section>` : ''}</div>`;
  };

  /* ---------- perfil ---------- */
  const dobra = (k, n, titulo, sub, extra, corpo) => { const ok = est('feitos')[k]; return `<details class="dobra${ok ? ' ok' : ''}" data-d="${esc(k)}"${P.abertos[k] ? ' open' : ''}><summary><span class="passo-n">${ok ? mi('baixo') : n}</span><span class="sum-t"><h3>${esc(titulo)}</h3>${sub ? `<span class="peq suave">${esc(sub)}</span>` : ''}</span>${extra || ''}</summary><div>${corpo}${feito(k, 'Já fiz esta mudança')}</div></details>`; };
  B.perfil = () => {
    const c = cont('perfil');
    return P.cab(c.titulo || 'Textos do seu perfil', c.intro || 'Abra um item, preencha os campos em destaque e copie.')
      + (c.ordem ? `<section class="cartao turquesa">${par(c.ordem)}</section>` : '')
      + (lista(c.passos).length ? `<section class="grade" style="gap:10px">${c.passos.map((p, i) => dobra('perfil:' + p.id, i + 1, p.titulo, '', nota(p.nota), `${lista(p.como).length ? `<div><h4>Onde mexer</h4><ol style="margin-top:8px">${p.como.map(t => `<li>${rico(t)}</li>`).join('')}</ol></div>` : ''}${p.antes ? `<div class="antes"><b>Como está hoje</b>${par(p.antes)}</div>` : ''}${p.texto ? `<div class="grade" style="gap:8px"><h4>Texto novo</h4>${P.textoPronto('perfil:' + p.id, p.texto, { limite: p.limite })}</div>` : ''}${par(p.obs, 'suave')}`)).join('')}</section>` : '')
      + (lista(c.experiencias).length ? `<section class="grade" style="gap:10px"><h2>Experiências</h2>${c.experiencias.map((e, i) => dobra('exp:' + e.id, i + 1, e.cargo, [e.empresa, e.periodo].filter(Boolean).join(' · '), e.nova ? '<span class="etq l">Incluir</span>' : '', `${e.local ? `<p class="suave">${esc(e.local)}</p>` : ''}${par(e.obs, 'suave')}${e.texto ? P.textoPronto('exp:' + e.id, e.texto, { limite: 2000 }) : ''}${lista(e.competencias).length ? `<div class="grade" style="gap:9px"><h4>Competências pra vincular</h4><div class="chips">${e.competencias.map(s => `<button class="chip" data-a="copia-attr" data-v="${esc(s)}" data-ok="Copiado: ${esc(s)}">${esc(s)}</button>`).join('')}</div><p class="peq suave">Toque pra copiar cada uma.</p></div>` : ''}`)).join('')}</section>` : '')
      + (lista(c.extras).length ? `<section class="grade"><h2>Outros textos prontos</h2>${c.extras.map(m => `<div class="cartao"><h3>${esc(m.t)}</h3>${P.textoPronto('extra:' + m.id, m.texto, { limite: m.limite })}</div>`).join('')}</section>` : '');
  };

  /* ---------- imagem ---------- */
  function desenha(cv, b, W) {
    const x = cv.getContext('2d'), H = W / 4, u = W / 1584; cv.width = W; cv.height = H;
    const cor = (v, p) => (/^#[0-9a-f]{3,8}$/i.test(v || '') ? v : p); x.fillStyle = cor(b.fundo, '#1D1B22'); x.fillRect(0, 0, W, H);
    x.fillStyle = cor(b.destaque, '#00B8A0'); x.fillRect(W - 28 * u, 0, 28 * u, H);
    const X = 500 * u, larg = W - X - 90 * u; let t = 62 * u;
    const f = n => `500 ${n}px Montserrat, sans-serif`; x.textBaseline = 'alphabetic'; x.font = f(t);
    while (t > 24 * u && Math.max(x.measureText(b.l1 || '').width, x.measureText(b.l2 || '').width) > larg) { t -= 2 * u; x.font = f(t); }
    const y = H / 2 - (b.s ? 22 : 0) * u - (b.l2 ? t * .1 : -t * .3); x.fillStyle = cor(b.texto, '#FFFFFF'); x.fillText(b.l1 || '', X, y); if (b.l2) { x.fillStyle = cor(b.destaque, '#00B8A0'); x.fillText(b.l2, X, y + t * 1.18); }
    if (b.s) { let s = 26 * u; x.font = `600 ${s}px Nunito, sans-serif`; while (s > 15 * u && x.measureText(b.s).width > larg) { s -= u; x.font = `600 ${s}px Nunito, sans-serif`; } x.fillStyle = cor(b.texto, '#FFFFFF'); x.fillText(b.s, X, y + (b.l2 ? t * 1.18 : 0) + 62 * u); }
  }
  const fontes = () => (document.fonts && document.fonts.load ? Promise.all([document.fonts.load('500 40px Montserrat'), document.fonts.load('600 20px Nunito')]).catch(() => 0) : Promise.resolve());
  P.depois = P.depois || {};
  P.depois.imagem = () => fontes().then(() => document.querySelectorAll('canvas[data-b]').forEach(cv => desenha(cv, lista(cont('imagem').banners)[cv.dataset.b] || {}, 1188)));
  B.imagem = () => {
    const c = cont('imagem'), bl = (t, o) => (o && (o.texto || o.nota) ? `<section class="cartao"><div class="fila entre"><h2>${t}</h2>${nota(o.nota)}</div>${par(o.texto)}</section>` : '');
    return P.cab(c.titulo || 'Imagem e posicionamento', c.intro) + `<div class="grade g2">${bl('Seu banner hoje', c.banner)}${bl('Sua foto hoje', c.foto)}</div>`
      + (lista(c.banners).length ? `<section class="grade"><h2>Banners prontos</h2><div class="grade g2">${c.banners.map((b, i) => `<div class="cartao"><canvas class="banner" data-b="${i}" role="img" aria-label="${esc([b.l1, b.l2, b.s].filter(Boolean).join('. '))}"></canvas><div class="fila entre"><h3>${esc(b.t)}</h3>${b.recomendado ? '<span class="etq t">Recomendado</span>' : ''}</div><button class="bt" style="justify-self:start" data-a="banner" data-b="${i}">${mi('baixar')} Baixar imagem</button></div>`).join('')}</div><p class="peq suave">O lado esquerdo fica livre porque sua foto cobre esse canto no LinkedIn. A imagem sai em 3168 × 792.</p></section>` : '')
      + (lista(c.referencias).length ? `<section class="grade"><h2>Referências de foto</h2><div class="grade g3">${c.referencias.map(r => `<div class="cartao"><div class="fila entre"><h3>${esc(r.t)}</h3>${nota(r.nota)}</div>${lista(r.funciona).length ? `<div><h4>O que funciona</h4><ul>${r.funciona.map(t => `<li>${rico(t)}</li>`).join('')}</ul></div>` : ''}${lista(r.ajustar).length ? `<div><h4>O que ajustar</h4><ul>${r.ajustar.map(t => `<li>${rico(t)}</li>`).join('')}</ul></div>` : ''}</div>`).join('')}</div></section>` : '')
      + (c.recomendacao ? `<section class="cartao lilas">${par(c.recomendacao)}</section>` : '')
      + `<div class="grade g2">${lista(c.passos).length ? `<section class="cartao"><h2>Como tirar a foto em casa</h2><ol class="lista">${c.passos.map(p => `<li><b>${esc(p.t)}</b>${par(p.d)}</li>`).join('')}</ol></section>` : ''}${lista(c.dicas).length ? `<section class="cartao"><h2>Roupa, luz e celular</h2><ul class="lista">${c.dicas.map(p => `<li><b>${esc(p.t)}</b>${par(p.d)}</li>`).join('')}</ul></section>` : ''}${lista(c.evitar).length ? `<section class="cartao escuro"><h2>O que evitar</h2><ul>${c.evitar.map(t => `<li>${rico(t)}</li>`).join('')}</ul></section>` : ''}</div>`;
  };
  P.acoes.banner = async el => { const b = lista(cont('imagem').banners)[el.dataset.b], cv = document.createElement('canvas'); await fontes(); desenha(cv, b, 3168); cv.toBlob(bl => { P.baixar('banner-linkedin.png', bl); P.toast('Banner baixado'); }, 'image/png'); };

  /* ---------- entrevista ---------- */
  let cron = null;
  B.entrevista = () => {
    const c = cont('entrevista'), qs = lista(c.perguntas), temas = qs.map(q => q.tema).filter((t, i, l) => t && l.indexOf(t) === i), tema = P.C.tema || '', q = qs.filter(x => x.id === P.C.perg)[0], tr = est('treino'), hs = est('historias');
    return P.cab(c.titulo || 'Simulação de entrevista', c.intro || 'Sorteie uma pergunta, responda em voz alta e só depois veja o que avaliam.')
      + (qs.length ? `<section class="cartao escuro"><div class="chips">${['', ...temas].map(t => `<button class="chip" style="color:${t === tema ? '#fff' : 'var(--preto)'}${t === tema ? ';background:var(--lilas)' : ''}" data-a="tema" data-v="${esc(t)}" aria-pressed="${t === tema}">${esc(t || 'Todas')}</button>`).join('')}</div>
        <div class="grade" style="min-height:150px;align-content:center" aria-live="polite">${q ? `<p class="pergunta">${rico(q.p)}</p>${P.C.ver ? `<div class="grade" style="gap:6px"><h4>O que avaliam</h4>${par(q.avalia)}</div>` : ''}` : '<p class="pergunta">Pronto pra treinar?</p>'}</div>
        <div class="fila"><button class="bt tur" data-a="sortear">${q ? 'Outra pergunta' : 'Sortear pergunta'}</button>${q ? `<button class="bt cla" data-a="ver-avalia">${P.C.ver ? 'Esconder' : 'Ver o que avaliam'}</button><button class="bt cla num" data-a="crono" id="crono">${cron ? 'Parar' : 'Cronometrar 2 min'}</button>` : ''}</div>
        ${q ? `<div class="fila"><button class="bt men ${tr[q.id] === 'bom' ? 'tur' : 'cla'}" data-a="treino" data-v="bom">Respondi bem</button><button class="bt men ${tr[q.id] === 'rever' ? 'tur' : 'cla'}" data-a="treino" data-v="rever">Quero rever</button></div>` : ''}<p class="peq num">${P.pl(qs.filter(x => tr[x.id] === 'bom').length, 'resposta boa', 'respostas boas')} · ${qs.filter(x => tr[x.id] === 'rever').length} pra rever · ${qs.length} perguntas</p></section>` : '')
      + (c.alerta ? `<section class="cartao turquesa">${par(c.alerta)}</section>` : '')
      + `<section class="grade"><div class="fila entre"><div><h2>Suas histórias STAR</h2><p class="suave">Situação, Tarefa, Ação e Resultado. Com cinco boas histórias você responde quase tudo.</p></div><button class="bt" data-a="hist-nova">${mi('mais')} Nova história</button></div>${Object.keys(hs).length ? `<div class="grade g2">${Object.keys(hs).map(k => `<div class="cartao"><h3>${esc(hs[k].titulo || 'Sem título')}</h3><p class="suave">${esc((hs[k].r || hs[k].s || '').slice(0, 160))}</p><div class="fila"><button class="bt cla men" data-a="hist-abrir" data-k="${esc(k)}">Abrir</button><span class="peq suave">${['s', 't', 'a', 'r'].filter(x => hs[k][x]).length} de 4 partes</span></div></div>`).join('')}</div>` : '<div class="vazio"><p>Comece por um resultado de que você se orgulha.</p></div>'}</section>`;
  };
  P.acoes.tema = el => { P.C.tema = el.dataset.v; P.C.perg = null; P.C.ver = false; P.pintar(); };
  P.acoes.sortear = () => { const tr = est('treino'), l = lista(cont('entrevista').perguntas).filter(q => (!P.C.tema || q.tema === P.C.tema) && q.id !== P.C.perg); if (!l.length) return P.toast('Só há uma pergunta neste tema.'); const n = l.filter(q => tr[q.id] !== 'bom'), b = n.length ? n : l; P.C.perg = b[Math.floor(Math.random() * b.length)].id; P.C.ver = false; clearInterval(cron); cron = null; P.pintar(); };
  P.acoes['ver-avalia'] = () => { P.C.ver = !P.C.ver; P.pintar(); };
  P.acoes.treino = el => { P.guardar('treino', { [P.C.perg]: est('treino')[P.C.perg] === el.dataset.v ? null : el.dataset.v }); P.pintar(); };
  P.acoes.crono = el => {
    if (cron) { clearInterval(cron); cron = null; el.textContent = 'Cronometrar 2 min'; return; }
    const fim = Date.now() + 120000, bate = () => { const s = Math.max(0, Math.round((fim - Date.now()) / 1000)), e = document.getElementById('crono'); if (e) e.textContent = `${Math.floor(s / 60)}:${('0' + (s % 60)).slice(-2)} · Parar`; if (!s || !e) { clearInterval(cron); cron = null; if (e) { e.textContent = 'Cronometrar 2 min'; P.toast('Dois minutos. Feche a ideia.'); } } };
    cron = setInterval(bate, 500); bate();
  };
  function janelaHist(k) {
    const h = est('historias')[k] || {}, p = [['s', 'Situação', 'Onde, quando e qual era o problema'], ['t', 'Tarefa', 'O que cabia a você'], ['a', 'Ação', 'O que você fez, em primeira pessoa'], ['r', 'Resultado', 'Número, prazo ou impacto']];
    P.abrir('História STAR', `<div class="form">${P.campo('Título', `<input id="h-titulo" data-i="hist" data-k="${k}" data-p="titulo" value="${esc(h.titulo || '')}" placeholder="Ex.: reduzi o atraso das notas">`)}${p.map(x => P.campo(x[1], `<textarea data-i="hist" data-k="${k}" data-p="${x[0]}" rows="3">${esc(h[x[0]] || '')}</textarea>`, x[2])).join('')}</div><div class="fila"><button class="bt" data-a="fechar">Pronto</button><button class="bt cla" data-a="hist-copiar" data-k="${k}">${mi('copiar')} Copiar</button><button class="bt cla" data-a="hist-apagar" data-k="${k}">Apagar</button></div>`, { aoFechar: () => P.pintar() });
  }
  P.digitou.hist = el => { const h = Object.assign({}, est('historias')[el.dataset.k]); h[el.dataset.p] = el.value; P.guardar('historias', { [el.dataset.k]: h }); };
  P.acoes['hist-nova'] = () => janelaHist(P.id()); P.acoes['hist-abrir'] = el => janelaHist(el.dataset.k);
  P.acoes['hist-copiar'] = el => { const h = est('historias')[el.dataset.k] || {}; P.copiar(`${h.titulo || ''}\n\nSituação: ${h.s || ''}\nTarefa: ${h.t || ''}\nAção: ${h.a || ''}\nResultado: ${h.r || ''}`); };
  P.acoes['hist-apagar'] = el => P.confirmar('Apagar esta história?', 'Não dá pra recuperar depois.', 'Apagar', () => { P.guardar('historias', { [el.dataset.k]: null }); P.pintar(); });

  /* ---------- sessões e recados ---------- */
  B.sessoes = () => { const c = cont('sessoes'), l = lista(c.itens).slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))); return P.cab(c.titulo || 'Sessões', c.intro || 'O que conversamos e o que ficou combinado.') + l.map(s => `<section class="cartao"><div class="fila entre"><h2>${esc(s.titulo || 'Sessão')}</h2><span class="etq">${esc(P.data(s.data) || s.data || '')}</span></div>${par(s.resumo)}${lista(s.combinados).length ? `<div><h4>Combinados</h4>${s.combinados.map(t => feito('sess:' + t.id, t.t)).join('')}</div>` : ''}${s.link ? fora(s.link, 'Abrir link da sessão') : ''}</section>`).join(''); };
  P.conversa = (l, eu) => (l.length ? `<div class="conversa">${l.map(r => `<div class="fala ${r.autor === eu ? 'eu' : ''}">${esc(r.texto)}<small>${r.autor === eu ? 'Você' : r.autor === 'polvo' ? esc((P.C && P.C.d && P.C.d.mentor.nome) || 'POLVO RH') : 'Pessoa mentorada'} · ${P.data(r.criado_em)}</small></div>`).join('')}</div>` : '<div class="vazio"><p>Nenhum recado ainda.</p></div>');
  B.recados = () => { const d = P.C.d, w = d.mentor.whatsapp; return P.cab('Recados', `Fale com ${d.mentor.nome} por aqui.`) + `${P.conversa(d.recados, 'cliente')}<form class="cartao" data-envia="recado">${P.campo('Escreva seu recado', '<textarea name="texto" id="rec" required maxlength="4000"></textarea>')}<div class="fila"><button class="bt">Enviar</button>${w ? `<a class="elo" target="_blank" rel="noopener noreferrer" href="https://wa.me/${esc(w)}">Chamar no WhatsApp</a>` : ''}</div></form>`; };
  P.depois.recados = () => { const d = P.C.d; if (d.recados.some(r => r.autor === 'polvo' && !r.lido) && !P.C.previa) { d.recados.forEach(r => { if (r.autor === 'polvo') r.lido = true; }); P.api('cliente.recados.lidos', { token: P.C.token }).catch(() => 0); } };
  P.acoes.recado = async f => { if (P.C.previa) return P.toast('Você está na prévia. Nada é salvo aqui.'); const r = await P.tenta(() => P.api('cliente.recado', { token: P.C.token, texto: f.texto.value }), f.querySelector('button')); if (r) { P.C.d.recados.push(r); f.reset(); P.pintar(); P.toast('Recado enviado'); } };
})();
