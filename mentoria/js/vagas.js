/* Bloco de vagas: filtros, quadro por etapa e detalhe. */
(function () {
  'use strict';
  const { esc, rico, par, mi } = P;
  P.ETAPAS = [['sugerida', 'Sugeridas'], ['candidatura', 'Me candidatei'], ['triagem', 'Triagem'], ['entrevista', 'Entrevista'], ['teste', 'Teste ou case'], ['proposta', 'Proposta'], ['encerrada', 'Encerradas']];
  P.nomeEtapa = k => (P.ETAPAS.filter(e => e[0] === k)[0] || ['', k])[1];
  P.DESFECHOS = ['Consegui a vaga', 'Não avancei no processo', 'Eu desisti', 'Não tenho interesse', 'A vaga fechou'];
  P.ORIGEM = { 'job hunter': 'Selecionada pra você', 'busca ativa': 'Busca ativa', cliente: 'Incluída por você' };
  P.vagaNova = v => v.origem !== 'cliente' && v.etapa === 'sugerida' && !v.vista_em;
  P.PERIODOS = [['', 'Qualquer data'], ['0', 'Hoje'], ['7', '7 dias'], ['15', '15 dias'], ['30', '30 dias'], ['p', 'Período']];
  P.MODELOS = ['Presencial', 'Híbrido', 'Remoto'];

  /* Mesmo filtro no app da pessoa e no painel */
  P.filtroVazio = () => ({ quando: '', de: '', ate: '', ader: '', origem: '', modelo: '', busca: '', ordem: 'nova', etapa: '', pessoa: '' });
  P.filtrar = (l, f) => {
    const de = f.quando === 'p' ? f.de : f.quando !== '' ? P.menosDias(Math.max(0, Number(f.quando) - (Number(f.quando) ? 1 : 0))) : '', ate = f.quando === 'p' ? f.ate : '', q = P.simples(f.busca).split(/\s+/).filter(Boolean), peso = { Alta: 0, 'Média': 1, '': 2, Baixa: 3 };
    return l.filter(v => (!de || v.incluida_em >= de) && (!ate || v.incluida_em <= ate) && (!f.ader || v.aderencia === f.ader) && (!f.origem || v.origem === f.origem) && (!f.modelo || P.simples(v.modelo).startsWith(P.simples(f.modelo))) && (!f.etapa || v.etapa === f.etapa) && (!f.pessoa || v.cliente_id === f.pessoa)
      && q.every(p => P.simples([v.titulo, v.empresa, v.local, v.fonte, v.nota, v.cliente].join(' ')).includes(p)))
      .sort((a, b) => (f.ordem === 'ader' ? peso[a.aderencia] - peso[b.aderencia] : f.ordem === 'antiga' ? a.incluida_em.localeCompare(b.incluida_em) : 0) || b.incluida_em.localeCompare(a.incluida_em) || a.titulo.localeCompare(b.titulo));
  };
  P.quantosFiltros = f => ['ader', 'origem', 'modelo', 'etapa', 'pessoa'].filter(k => f[k]).length;
  P.barraFiltros = (f, extra) => `<section class="grade" style="gap:12px" aria-label="Filtros"><div class="rola" role="group" aria-label="Data em que a vaga entrou no app">${P.PERIODOS.map(p => `<button class="chip" data-a="f-quando" data-v="${p[0]}" aria-pressed="${f.quando === p[0]}">${p[1]}</button>`).join('')}</div>
    ${f.quando === 'p' ? `<div class="form dois" style="max-width:460px">${P.campo('Incluída de', `<input type="date" id="f-de" data-m="filtro" data-k="de" value="${esc(f.de)}">`)}${P.campo('até', `<input type="date" id="f-ate" data-m="filtro" data-k="ate" value="${esc(f.ate)}">`)}</div>` : ''}
    <div class="fila"><input type="search" id="f-busca" data-i="f-busca" value="${esc(f.busca)}" placeholder="Buscar cargo, empresa ou cidade" aria-label="Buscar vagas" style="flex:1 1 220px;max-width:380px"><button class="bt cla" data-a="f-mais" aria-expanded="${!!P.maisFiltros}">${mi('filtro')} Filtros${P.quantosFiltros(f) ? ` <span class="bola">${P.quantosFiltros(f)}</span>` : ''}</button></div>
    ${P.maisFiltros ? `<div class="cartao"><div class="form dois">${extra || ''}${P.campo('Aderência', `<select data-m="filtro" data-k="ader">${P.opcoes([['', 'Todas'], 'Alta', 'Média', 'Baixa'], f.ader)}</select>`)}${P.campo('Quem incluiu', `<select data-m="filtro" data-k="origem">${P.opcoes([['', 'Todos'], ...Object.keys(P.ORIGEM).map(k => [k, P.admin ? { 'job hunter': 'Job hunter (Bruno)', 'busca ativa': 'Busca ativa', cliente: 'Pessoa mentorada' }[k] : P.ORIGEM[k]])], f.origem)}</select>`)}${P.campo('Modelo', `<select data-m="filtro" data-k="modelo">${P.opcoes([['', 'Todos'], ...P.MODELOS], f.modelo)}</select>`)}${P.campo('Ordem', `<select data-m="filtro" data-k="ordem">${P.opcoes([['nova', 'Mais recentes primeiro'], ['antiga', 'Mais antigas primeiro'], ['ader', 'Maior aderência primeiro']], f.ordem)}</select>`)}</div><button class="elo" data-a="f-limpar">Limpar filtros</button></div>` : ''}</section>`;
  const F = () => (P.admin ? P.A.filtro : P.C.filtro);
  const novoF = f => { if (P.admin) P.A.filtro = f; else P.C.filtro = f; P.pintar(); };
  P.acoes['f-quando'] = el => novoF(Object.assign(F(), { quando: el.dataset.v }));
  P.acoes['f-mais'] = () => { P.maisFiltros = !P.maisFiltros; P.pintar(); };
  P.acoes['f-limpar'] = () => novoF(P.filtroVazio());
  P.mudou.filtro = el => novoF(Object.assign(F(), { [el.dataset.k]: el.value }));
  P.digitou['f-busca'] = el => { F().busca = el.value; P.pintar(); };

  /* ---------- quadro ---------- */
  const aderEtq = v => (v.aderencia ? `<span class="etq ${v.aderencia === 'Alta' ? 't' : ''}">Aderência ${v.aderencia.toLowerCase()}</span>` : '');
  const parada = v => ['candidatura', 'triagem', 'entrevista', 'teste'].includes(v.etapa) && P.haDias(v.etapa_em) >= 7;
  const velha = v => v.etapa === 'sugerida' && v.link && P.haDias(v.verificada_em || v.incluida_em) >= 15;
  const moverSel = v => `<select class="mover" data-m="mover" data-id="${v.id}" aria-label="Mover ${esc(v.titulo)} pra outra etapa">${P.ETAPAS.map(e => `<option value="${e[0]}"${e[0] === v.etapa ? ' selected' : ''}>${e[0] === v.etapa ? '' : 'Mover pra '}${e[1]}</option>`).join('')}</select>`;
  const cartao = v => `<article class="vaga cinza" draggable="true" data-vid="${v.id}" data-a="vaga" data-id="${v.id}"><div class="fila" style="gap:6px">${P.vagaNova(v) ? '<span class="etq p">Nova</span>' : ''}${aderEtq(v)}</div><div><h3><button>${esc(v.titulo)}</button></h3><p class="peq">${esc([v.empresa, v.local].filter(Boolean).join(' · '))}</p></div>
    <p class="peq suave">${esc([v.modelo, v.salario].filter(Boolean).join(' · '))}${v.modelo || v.salario ? '<br>' : ''}Entrou ${P.faz(v.incluida_em)}</p>${v.desfecho ? `<p class="peq"><b>${esc(v.desfecho)}</b></p>` : ''}${v.proxima_data && v.etapa !== 'encerrada' ? `<p class="peq"><b>${esc(v.proxima_acao || 'Próximo passo')}</b>, ${P.data(v.proxima_data)}</p>` : parada(v) ? `<p class="peq"><b>Sem novidade há ${P.haDias(v.etapa_em)} dias.</b> Que tal um retorno?</p>` : velha(v) ? '<p class="peq"><b>Confira se ainda está aberta.</b></p>' : ''}${moverSel(v)}</article>`;
  const grupo = v => { const n = P.haDias(v.incluida_em); return n <= 0 ? 'Hoje' : n < 7 ? 'Últimos 7 dias' : n < 30 ? 'Últimos 30 dias' : 'Mais antigas'; };
  function coluna(e, l) {
    const viva = (P.C.etapa || 'sugerida') === e[0]; let g = '';
    const corpo = l.map(v => { let s = ''; if (e[0] === 'sugerida' && P.C.filtro.ordem !== 'ader') { const n = grupo(v); if (n !== g) { g = n; s = `<p class="dia">${n}</p>`; } } return s + cartao(v); }).join('');
    return `<section class="coluna${viva ? ' viva' : ''}" data-et="${e[0]}" aria-label="${e[1]}"><header>${e[1]} <span class="etq p empurra num">${l.length}</span></header>${corpo || `<p class="vazia">${e[0] === 'sugerida' ? 'Nenhuma vaga aqui com estes filtros.' : 'Arraste uma vaga pra cá ou use “Mover pra”.'}</p>`}</section>`;
  }

  P.blocos.vagas = () => {
    const d = P.C.d, f = P.C.filtro, l = P.filtrar(d.vagas, f), et = P.C.etapa || 'sugerida', aba = P.C.abaVagas || 'quadro', b = d.conteudo.buscas || {}, arr = v => (Array.isArray(v) ? v : []);
    const temB = arr(b.links).length || arr(b.booleanas).length || arr(b.oculto).length, abertas = d.vagas.filter(v => v.etapa !== 'encerrada'), cand = d.vagas.filter(v => v.etapa !== 'sugerida' && !['Não tenho interesse', 'A vaga fechou'].includes(v.desfecho)), foiEnt = d.vagas.filter(v => arr(v.historico).some(h => ['entrevista', 'teste', 'proposta'].includes(h.etapa)));
    const topo = `<div class="fila entre"><header class="cab"><h1>Vagas</h1><p class="suave num">${P.pl(abertas.length, 'em aberto', 'em aberto')} · ${P.pl(cand.length, 'candidatura', 'candidaturas')} · ${P.pl(foiEnt.length, 'chegou', 'chegaram')} à entrevista</p></header><button class="bt" data-a="vaga-nova">${mi('mais')} Incluir vaga</button></div>${temB ? `<div class="chips" role="group" aria-label="Ver"><button class="chip" data-a="aba-vagas" data-v="quadro" aria-pressed="${aba === 'quadro'}">Meu quadro</button><button class="chip" data-a="aba-vagas" data-v="buscas" aria-pressed="${aba === 'buscas'}">Buscas prontas</button></div>` : ''}`;
    if (aba === 'buscas' && temB) return topo + `${b.rotina ? `<section class="cartao lilas">${par(b.rotina)}</section>` : ''}<div class="grade g2">${arr(b.links).length ? `<section class="cartao"><h2>Busca ao vivo</h2><p class="suave">Abre as vagas mais recentes em cada site.</p><div class="fila">${b.links.filter(i => P.url(i.u)).map(i => `<a class="bt cla men" href="${esc(i.u)}" target="_blank" rel="noopener noreferrer">${esc(i.t)} ${mi('sair')}</a>`).join('')}</div>${par(b.intro)}</section>` : ''}${arr(b.oculto).length ? `<section class="cartao"><h2>Vagas que viram post</h2><p class="suave">Muita vaga sai só numa publicação de quem recruta. Estas buscas abrem as mais recentes.</p><div class="fila">${b.oculto.filter(i => P.url(i.u)).map(i => `<a class="bt cla men" href="${esc(i.u)}" target="_blank" rel="noopener noreferrer">${esc(i.t)} ${mi('sair')}</a>`).join('')}</div></section>` : ''}</div>${arr(b.booleanas).length ? `<section class="cartao"><h2>Busca com operadores</h2><p class="suave">Copie e cole na busca de vagas do LinkedIn.</p>${b.booleanas.map(x => `<div class="grade" style="gap:8px"><h4>${esc(x.t)}</h4><div class="texto">${esc(x.s)}</div><button class="bt cla men" style="justify-self:start" data-a="copia-attr" data-v="${esc(x.s)}">${mi('copiar')} Copiar busca</button></div>`).join('')}</section>` : ''}`;
    if (!d.vagas.length) return topo + '<div class="vazio"><h2>Seu quadro começa vazio</h2><p>As vagas sugeridas aparecem aqui. Você também pode incluir as que encontrar.</p></div>';
    return topo + P.barraFiltros(f) + `<div class="rola etapas-m" role="group" aria-label="Etapas">${P.ETAPAS.map(e => `<button class="chip" data-a="etapa" data-v="${e[0]}" aria-pressed="${e[0] === et}">${e[1]} <span class="num">${l.filter(v => v.etapa === e[0]).length}</span></button>`).join('')}</div><div class="quadro">${P.ETAPAS.map(e => coluna(e, l.filter(v => v.etapa === e[0]))).join('')}</div>`;
  };
  P.acoes['aba-vagas'] = el => { P.C.abaVagas = el.dataset.v; P.pintar(); };
  P.acoes.etapa = el => { P.C.etapa = el.dataset.v; P.pintar(); };

  /* ---------- mudanças ---------- */
  const acha = id => P.C.d.vagas.filter(v => v.id === id)[0];
  function troca(nova) { const l = P.C.d.vagas, i = l.findIndex(v => v.id === nova.id); if (i >= 0) l[i] = nova; }
  /* Muda na tela primeiro; se o servidor recusar, volta como estava. Pedidos da mesma vaga vão em ordem. */
  const espera = {};
  function muda(id, m, aviso) {
    if (P.C.previa) { P.toast('Você está na prévia. Nada é salvo aqui.'); P.pintar(); return; }
    const antes = acha(id), depois = Object.assign({}, antes, m, m.etapa ? { etapa_em: new Date().toISOString(), desfecho: m.etapa === 'encerrada' ? m.desfecho || '' : '', historico: antes.historico.concat({ em: new Date().toISOString(), etapa: m.etapa, por: 'cliente', desfecho: m.desfecho }) } : {});
    troca(depois); P.pintar(); P.refazer(); if (aviso) P.toast(aviso);
    espera[id] = (espera[id] || Promise.resolve()).then(() => P.api('cliente.vaga', { token: P.C.token, id, muda: m })).catch(e => { const agora = acha(id); if (agora) { const v = Object.assign({}, agora); Object.keys(m).forEach(k => { v[k] = antes[k]; }); if (m.etapa) ['etapa_em', 'desfecho', 'historico'].forEach(k => { v[k] = antes[k]; }); troca(v); } P.pintar(); P.refazer(); P.toast(e.message); });
  }
  function mover(id, etapa) {
    const v = acha(id); if (!v || v.etapa === etapa) return;
    if (etapa === 'encerrada') { P.abrir('Como terminou?', `<p>${esc(v.titulo)}${v.empresa ? ', ' + esc(v.empresa) : ''}</p><div class="grade" style="gap:10px">${P.DESFECHOS.map(d => `<button class="bt cla" data-a="encerrar" data-id="${id}" data-v="${esc(d)}">${esc(d)}</button>`).join('')}</div>`, { aoFechar: () => P.pintar() }); return; }
    muda(id, { etapa }, `Movida pra ${P.nomeEtapa(etapa)}`);
  }
  P.mudou.mover = el => mover(el.dataset.id, el.value);
  P.acoes['mover-pra'] = el => mover(el.dataset.id, el.dataset.v);
  P.acoes.encerrar = el => { const d = el.dataset.v; P.fechar(); muda(el.dataset.id, { etapa: 'encerrada', desfecho: d }, d.startsWith('Consegui') ? 'Que notícia boa! Parabéns.' : 'Vaga encerrada'); };

  let levando = null;
  document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('.vaga[data-vid]'); if (!c) return; levando = c.dataset.vid; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', levando); setTimeout(() => c.classList.add('leva'), 0); });
  document.addEventListener('dragover', e => { const c = levando && e.target.closest('.coluna'); if (!c) return; e.preventDefault(); document.querySelectorAll('.coluna.alvo').forEach(x => x !== c && x.classList.remove('alvo')); c.classList.add('alvo'); });
  document.addEventListener('drop', e => { const c = levando && e.target.closest('.coluna'); if (c) { e.preventDefault(); mover(levando, c.dataset.et); } });
  document.addEventListener('dragend', () => { levando = null; document.querySelectorAll('.alvo,.leva').forEach(x => x.classList.remove('alvo', 'leva')); });

  /* ---------- detalhe ---------- */
  function retorno(v) {
    const n = P.C.d.cliente.nome, vaga = `${v.titulo}${v.empresa ? ' na ' + v.empresa : ''}`, d = arrCand(v);
    if (v.etapa === 'entrevista' || v.etapa === 'teste') return `Olá, [nome de quem entrevistou]! Agradeço pela conversa sobre a vaga de ${vaga}. Gostei especialmente de [um ponto da conversa]. Sigo com interesse e à disposição. Você já tem uma previsão dos próximos passos?\n\n${n}`;
    if (v.etapa === 'sugerida') return `Olá, [nome]! Vi a vaga de ${vaga} e ela combina com a minha experiência em [sua principal experiência]. Posso enviar meu currículo por aqui?\n\n${n}`;
    return `Olá, [nome]! Eu me candidatei à vaga de ${vaga}${d ? ' em ' + P.data(d) : ''} e continuo com interesse. Tenho experiência em [sua principal experiência]. Você pode me contar como está o processo?\n\n${n}`;
  }
  const arrCand = v => { const h = (v.historico || []).filter(x => x.etapa === 'candidatura').pop(); return h ? h.em : ''; };
  const agenda = v => `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent((v.proxima_acao || 'Próximo passo') + ': ' + v.titulo + (v.empresa ? ' (' + v.empresa + ')' : ''))}&dates=${v.proxima_data.replace(/-/g, '')}/${P.iso(new Date(new Date(v.proxima_data + 'T12:00').getTime() + 864e5)).replace(/-/g, '')}`;
  P.abrirVaga = id => {
    const v0 = acha(id); if (!v0) return;
    if (P.vagaNova(v0) && !P.C.previa) { v0.vista_em = new Date().toISOString(); P.api('cliente.vaga', { token: P.C.token, id, muda: { vista: true } }).catch(() => 0); }
    P.abrir(() => (acha(id) || v0).titulo, () => {
      const v = acha(id) || v0;
      return `<p>${esc([v.empresa, v.local, v.modelo, v.contrato].filter(Boolean).join(' · '))}</p><div class="fila" style="gap:7px">${v.aderencia ? `<span class="etq ${v.aderencia === 'Alta' ? 't' : 'l'}">Aderência ${v.aderencia.toLowerCase()}</span>` : ''}<span class="etq" style="background:#fff">${esc(v.salario || 'Salário não informado')}</span></div>
      <p class="peq suave">Entrou no app em ${P.data(v.incluida_em)}. ${esc(P.ORIGEM[v.origem] || '')}${v.fonte ? ', via ' + esc(v.fonte) : ''}.${v.verificada_em ? ' Link conferido em ' + P.data(v.verificada_em) + '.' : ''}</p>
      ${P.url(v.link) ? `<div class="fila"><a class="bt" href="${esc(v.link)}" target="_blank" rel="noopener noreferrer">Abrir vaga ${mi('sair')}</a><button class="bt cla" data-a="copia-attr" data-v="${esc(v.link)}" data-ok="Link copiado">${mi('copiar')} Copiar link</button></div>` : ''}
      ${velha(v) ? '<p class="aviso">Esta vaga entrou há mais de 15 dias. Confira se ainda está aberta antes de se candidatar.</p>' : ''}
      ${v.motivo ? `<div class="cartao"><h3>Por que combina com você</h3>${par(v.motivo)}</div>` : ''}${v.atencao ? `<div class="cartao"><h3>Fique de olho</h3>${par(v.atencao)}</div>` : ''}
      <div class="grade" style="gap:9px"><h3>Em que etapa você está?</h3><div class="chips">${P.ETAPAS.map(e => `<button class="chip" data-a="mover-pra" data-id="${id}" data-v="${e[0]}" aria-pressed="${e[0] === v.etapa}">${e[1]}</button>`).join('')}</div>${v.desfecho ? `<p><b>${esc(v.desfecho)}</b></p>` : ''}</div>
      <div class="cartao"><h3>Seu acompanhamento</h3><div class="form dois">${P.campo('Próxima ação', `<input id="v-acao" data-m="vaga-campo" data-id="${id}" data-k="proxima_acao" value="${esc(v.proxima_acao)}" placeholder="Ex.: mandar retorno">`)}${P.campo('Quando', `<input type="date" id="v-data" data-m="vaga-campo" data-id="${id}" data-k="proxima_data" value="${esc(v.proxima_data)}">`)}${P.campo('Currículo que usei', `<input id="v-cv" data-m="vaga-campo" data-id="${id}" data-k="curriculo" value="${esc(v.curriculo)}" placeholder="Ex.: versão A">`, '', 'toda')}${P.campo('Anotações', `<textarea id="v-nota" data-m="vaga-campo" data-id="${id}" data-k="nota" placeholder="Com quem falei, o que perguntaram, impressões">${esc(v.nota)}</textarea>`, '', 'toda')}</div>${v.proxima_data ? `<a class="elo" href="${esc(agenda(v))}" target="_blank" rel="noopener noreferrer">${mi('agenda')} Pôr na agenda do Google</a>` : ''}</div>
      ${v.etapa !== 'encerrada' ? `<details class="dobra" data-d="msg-vaga"${P.abertos['msg-vaga'] ? ' open' : ''}><summary><h3>Mensagem pronta pra enviar</h3></summary><div>${P.textoPronto('vaga-' + v.etapa + ':' + id, retorno(v))}</div></details>` : ''}
      ${v.historico.length ? `<details class="dobra" data-d="hist-vaga"${P.abertos['hist-vaga'] ? ' open' : ''}><summary><h3>Histórico</h3></summary><div><ul class="hist">${v.historico.slice().reverse().map(h => `<li><b>${esc(P.nomeEtapa(h.etapa))}</b>${h.desfecho ? ': ' + esc(h.desfecho) : ''}, ${P.data(h.em)}</li>`).join('')}</ul></div></details>` : ''}
      <div class="fila">${v.etapa === 'sugerida' && v.origem !== 'cliente' ? `<button class="bt cla men" data-a="encerrar" data-id="${id}" data-v="Não tenho interesse">Não tenho interesse</button>` : ''}${v.origem === 'cliente' ? `<button class="bt cla men" data-a="vaga-editar" data-id="${id}">${mi('editar')} Editar vaga</button><button class="bt cla men" data-a="vaga-apagar" data-id="${id}">${mi('lixo')} Apagar</button>` : ''}</div>`;
    }, { aoFechar: () => P.pintar() });
  };
  P.acoes.vaga = (el, e) => { if (!e.target.closest('select')) P.abrirVaga(el.dataset.id); };
  P.mudou['vaga-campo'] = el => { if (el.dataset.k in { proxima_data: 1 } && el.value && !/^\d{4}-/.test(el.value)) return; muda(el.dataset.id, { [el.dataset.k]: el.value }, 'Salvo'); };

  P.formVaga = (v, admin) => `${P.campo('Cargo', `<input name="titulo" required maxlength="200" value="${esc(v.titulo)}">`, '', 'toda')}${P.campo('Empresa', `<input name="empresa" value="${esc(v.empresa)}">`)}${P.campo('Cidade', `<input name="local" value="${esc(v.local)}">`)}${P.campo('Link', `<input name="link" inputmode="url" value="${esc(v.link)}" placeholder="https://">`, '', 'toda')}${P.campo('Modelo', `<select name="modelo">${P.opcoes([['', 'Não informado'], ...P.MODELOS], v.modelo)}</select>`)}${P.campo('Salário', `<input name="salario" value="${esc(v.salario)}" placeholder="Ex.: a combinar">`)}${P.campo('Contrato', `<input name="contrato" value="${esc(v.contrato)}" placeholder="CLT, PJ, temporário">`)}${P.campo('Onde encontrou', `<input name="fonte" value="${esc(v.fonte)}" placeholder="LinkedIn, Gupy, indicação">`)}${admin ? `${P.campo('Aderência', `<select name="aderencia">${P.opcoes([['', 'Não avaliada'], 'Alta', 'Média', 'Baixa'], v.aderencia)}</select>`)}${P.campo('Data de inclusão', `<input type="date" name="incluida_em" value="${esc(v.incluida_em || P.hoje())}">`)}${P.campo('Link conferido em', `<input type="date" name="verificada_em" value="${esc(v.verificada_em || '')}">`)}${P.campo('Por que combina', `<textarea name="motivo">${esc(v.motivo)}</textarea>`, 'A pessoa mentorada lê este texto', 'toda')}${P.campo('Ponto de atenção', `<textarea name="atencao" style="min-height:70px">${esc(v.atencao)}</textarea>`, '', 'toda')}` : ''}`;
  P.acoes['vaga-nova'] = () => P.abrir('Incluir vaga', `<form class="grade" data-envia="vaga-incluir"><div class="form dois">${P.formVaga({ titulo: '' })}${P.campo('Etapa', `<select name="etapa">${P.opcoes([['sugerida', 'Ainda não me candidatei'], ...P.ETAPAS.slice(1, 6)], 'sugerida')}</select>`)}</div><button class="bt" style="justify-self:start">Incluir vaga</button></form>`);
  P.acoes['vaga-incluir'] = async f => { if (P.C.previa) return P.toast('Você está na prévia. Nada é salvo aqui.'); const r = await P.tenta(() => P.api('cliente.vaga.incluir', { token: P.C.token, vaga: P.form(f) }), f.querySelector('.bt')); if (r) { P.C.d.vagas.push(r); P.C.etapa = r.etapa; P.fechar(); P.pintar(); P.toast('Vaga incluída'); } };
  P.acoes['vaga-editar'] = el => { const v = acha(el.dataset.id); P.abrir('Editar vaga', `<form class="grade" data-envia="vaga-gravar" data-id="${v.id}"><div class="form dois">${P.formVaga(v)}</div><button class="bt" style="justify-self:start">Salvar</button></form>`); };
  P.acoes['vaga-gravar'] = async f => { const r = await P.tenta(() => P.api('cliente.vaga', { token: P.C.token, id: f.dataset.id, muda: { dados: P.form(f) } }), f.querySelector('.bt')); if (r) { troca(r); P.fechar(); P.pintar(); P.toast('Vaga salva'); } };
  P.acoes['vaga-apagar'] = el => P.confirmar('Apagar esta vaga?', 'Ela sai do seu quadro com as anotações.', 'Apagar', async () => { const id = el.dataset.id, r = await P.tenta(() => P.api('cliente.vaga.apagar', { token: P.C.token, id })); if (r) { P.C.d.vagas = P.C.d.vagas.filter(v => v.id !== id); P.pintar(); } });
})();
