/* Roda com: node --test mentoria/testes/*.test.js */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ler = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function novo() {
  const c = vm.createContext({ console: { warn() {}, error: console.error }, TextEncoder, crypto: crypto.webcrypto, Intl });
  vm.runInContext(ler('js/simulador.js') + '\n' + ler('servidor/Codigo.js') + '\n;globalThis.T={api,gravarSenha,sha,discCore,RODA};', c);
  const api = p => JSON.parse(JSON.stringify(c.T.api(JSON.parse(JSON.stringify(p)))));
  c.T.gravarSenha('senha-bem-longa');
  const sessao = api({ acao: 'admin.entrar', senha: 'senha-bem-longa' }).dados.sessao;
  const adm = (acao, x) => { const r = api({ acao, sessao, ...x }); assert.ok(r.ok, r.erro); return r.dados; };
  const ana = adm('admin.cliente.salvar', { cliente: { nome: 'Ana Teste', notas_privadas: 'segredo' } });
  return { c, api, adm, ana, cli: (acao, x) => api({ acao, token: ana.token, ...x }) };
}

test('sha256 confere com o do Node', () => {
  const { c } = novo();
  ['', 'abc', 'ação '.repeat(40)].forEach(t => assert.equal(c.T.sha(t), crypto.createHash('sha256').update(t).digest('hex')));
});

test('senha: errada recusa, bloqueia depois de 8 e sessão inválida não entra', () => {
  const { api } = novo();
  assert.equal(api({ acao: 'admin.painel' }).codigo, 'SESSAO');
  assert.equal(api({ acao: 'admin.painel', sessao: 'x' }).codigo, 'SESSAO');
  for (let i = 0; i < 8; i++) assert.equal(api({ acao: 'admin.entrar', senha: 'errada' }).codigo, 'SENHA');
  assert.equal(api({ acao: 'admin.entrar', senha: 'senha-bem-longa' }).codigo, 'BLOQUEIO');
});

test('link: cada pessoa só vê o que é dela, e o link antigo para de valer', () => {
  const { adm, api, ana, cli } = novo();
  const bia = adm('admin.cliente.salvar', { cliente: { nome: 'Bia Teste' } });
  adm('admin.vagas.incluir', { clientes: [bia.id], vagas: [{ titulo: 'Analista', empresa: 'X' }] });
  const daBia = api({ acao: 'cliente.abrir', token: bia.token }).dados;
  assert.equal(daBia.vagas.length, 1);
  const r = cli('cliente.abrir').dados;
  assert.equal(r.vagas.length, 0);
  assert.ok(!JSON.stringify(r).includes('segredo') && !JSON.stringify(r).includes(ana.token));
  assert.equal(cli('cliente.vaga', { id: daBia.vagas[0].id, muda: { etapa: 'proposta' } }).codigo, 'VAGA');
  adm('admin.cliente.link', { id: ana.id });
  assert.equal(cli('cliente.abrir').codigo, 'LINK');
  assert.equal(api({ acao: 'cliente.abrir', token: '' }).codigo, 'LINK');
  adm('admin.cliente.salvar', { cliente: { id: bia.id, status: 'pausado' } });
  assert.equal(api({ acao: 'cliente.abrir', token: bia.token }).codigo, 'PAUSADO');
});

test('vagas: inclusão em lote, repetidas, movimento, histórico e e-mail', () => {
  const { adm, cli, ana, c } = novo();
  const vagas = [{ titulo: '=HYPERLINK("x")', empresa: 'A', link: 'javascript:alert(1)', incluida_em: '05/12/2026' }, { titulo: 'Analista', empresa: 'B', link: 'https://b.com/1', aderencia: 'alta' }];
  assert.deepEqual(adm('admin.vagas.incluir', { clientes: [ana.id], vagas }), { novas: 2, repetidas: 0 });
  assert.deepEqual(adm('admin.vagas.incluir', { clientes: [ana.id], vagas }), { novas: 0, repetidas: 2 });
  const [a, b] = cli('cliente.abrir').dados.vagas;
  assert.equal(a.titulo, '=HYPERLINK("x")'); assert.equal(a.link, ''); assert.equal(a.incluida_em, '2026-12-05'); assert.equal(b.aderencia, 'Alta');
  const m = cli('cliente.vaga', { id: b.id, muda: { etapa: 'entrevista', nota: 'oi', proxima_data: '2027-01-05' } }).dados;
  assert.equal(m.etapa, 'entrevista'); assert.equal(m.historico.length, 2); assert.equal(m.proxima_data, '2027-01-05');
  assert.equal(c.MailApp.enviados.length, 1);
  assert.equal(cli('cliente.vaga', { id: b.id, muda: { etapa: 'inventada' } }).codigo, 'ETAPA');
  assert.equal(cli('cliente.vaga.apagar', { id: b.id }).codigo, 'VAGA');
  const minha = cli('cliente.vaga.incluir', { vaga: { titulo: 'Minha' } }).dados;
  assert.equal(minha.origem, 'cliente'); assert.ok(cli('cliente.vaga.apagar', { id: minha.id }).ok);
});

test('vaga escrita direto na planilha ganha id, data e dona', () => {
  const { c, cli } = novo(); cli('cliente.abrir');
  const t = c.Simulador.banco().abas.vagas, cab = t[0], linha = cab.map(() => '');
  linha[cab.indexOf('cliente')] = 'ana teste'; linha[cab.indexOf('titulo')] = 'Direto na planilha'; linha[cab.indexOf('etapa')] = 'Me candidatei'; t.push(linha);
  const v = cli('cliente.abrir').dados.vagas[0];
  assert.ok(v.id); assert.match(v.incluida_em, /^\d{4}-\d\d-\d\d$/); assert.equal(v.etapa, 'candidatura'); assert.equal(v.origem, 'busca ativa');
  assert.equal(cli('cliente.abrir').dados.vagas[0].id, v.id);
});

test('conteúdo: ids estáveis, texto grande e bloco desconhecido', () => {
  const { adm, cli, ana, api } = novo();
  const plano = { fases: [{ nome: 'Dias 1 a 30', itens: ['Trocar a foto', "'aspas no começo"] }] };
  adm('admin.conteudo', { id: ana.id, blocos: { plano } });
  const id = cli('cliente.abrir').dados.conteudo.plano.fases[0].itens[0].id;
  adm('admin.conteudo', { id: ana.id, blocos: { plano: { fases: [{ nome: 'Dias 1 a 30', itens: ['Novo primeiro', 'Trocar a foto'] }] } } });
  assert.equal(cli('cliente.abrir').dados.conteudo.plano.fases[0].itens[1].id, id);
  const grande = "'é".repeat(60000); adm('admin.conteudo', { id: ana.id, blocos: { trilha: { titulo: grande } } });
  assert.equal(cli('cliente.abrir').dados.conteudo.trilha.titulo, grande);
  assert.equal(api({ acao: 'admin.conteudo', sessao: 'x', id: ana.id, blocos: {} }).codigo, 'SESSAO');
});

test('estado junta mudanças em vez de sobrescrever', () => {
  const { cli } = novo();
  cli('cliente.estado', { lote: { feitos: { a: 1 }, campos: { x: 'oi' } } }); cli('cliente.estado', { lote: { feitos: { b: 1 } } }); cli('cliente.estado', { lote: { feitos: { a: null } } });
  assert.deepEqual(cli('cliente.abrir').dados.estado, { feitos: { b: 1 }, campos: { x: 'oi' } });
  assert.equal(cli('cliente.estado', { lote: { outra: {} } }).codigo, 'ESTADO');
});

test('DISC: sem chave de leitura pro cliente, valida e respeita "mostrar"', () => {
  const { adm, cli, ana, c } = novo();
  const t = adm('admin.teste.liberar', { id: ana.id, tipo: 'disc', mostrar: false });
  const p = cli('cliente.abrir').dados.testes[0];
  assert.equal(p.perguntas.palavras.length, 48); assert.equal(p.perguntas.blocos.length, 28); assert.equal(typeof p.perguntas.blocos[0].o[0], 'string');
  const dc = c.T.discCore();
  const eu = dc.ADJ.map((a, i) => [a, i]).filter(([a]) => a[1] === 'S').map(x => x[1]);
  const blocos = dc.BL.map(b => [b.o.findIndex(o => o[1] === 'S'), b.o.findIndex(o => o[1] === 'D')]);
  assert.equal(cli('cliente.teste.enviar', { id: t.id, respostas: { eu, meio: eu, blocos: blocos.slice(1) } }).codigo, 'RESPOSTAS');
  assert.ok(cli('cliente.teste.rascunho', { id: t.id, respostas: { eu } }).ok);
  const r = cli('cliente.teste.enviar', { id: t.id, respostas: { eu, meio: eu, blocos }, segundos: 700 });
  assert.ok(r.ok, r.erro); assert.equal(r.dados.resultado, undefined);
  assert.equal(adm('admin.cliente', { id: ana.id }).testes[0].resultado.primario, 'S');
  adm('admin.teste.mostrar', { id: t.id, mostrar: true });
  assert.match(cli('cliente.abrir').dados.testes[0].resultado.textos.resumo, /constância/);
  assert.equal(cli('cliente.teste.enviar', { id: t.id, respostas: {} }).codigo, 'TESTE');
});

test('Roda: calcula direção e PDI conforme momento, prioridade e horas', () => {
  const { adm, cli, ana, c } = novo();
  const t = adm('admin.teste.liberar', { id: ana.id, tipo: 'roda' });
  const areas = {}; c.T.RODA.forEach(a => { areas[a.k] = [3, 3, 3, 3]; }); areas.rede = [0, 0, 1, 1];
  const direcao = {}; cli('cliente.abrir').dados.testes[0].perguntas.direcao.forEach(d => { direcao[d.id] = d.id.startsWith('recolocacao') ? 4 : 1; });
  const base = { areas, direcao, momento: 'buscando', horas: 'pouco', prioridades: ['confianca'], sonho: 'x' };
  assert.equal(cli('cliente.teste.enviar', { id: t.id, respostas: { ...base, areas: {} } }).codigo, 'RESPOSTAS');
  const r = cli('cliente.teste.enviar', { id: t.id, respostas: base }).dados.resultado;
  assert.equal(r.direcao.k, 'recolocacao'); assert.equal(r.pdi[0].area, 'rede'); assert.equal(r.pdi[1].area, 'confianca'); assert.equal(r.pdi.length, 3);
  assert.equal(r.pdi[0].acoes[0].itens.length, 1); assert.equal(r.areas.length, 10);
});

test('excluir pessoa pede o nome e apaga tudo', () => {
  const { adm, api, ana, c } = novo();
  adm('admin.vagas.incluir', { clientes: [ana.id], vagas: [{ titulo: 'A' }, { titulo: 'B' }] }); adm('admin.recado', { id: ana.id, texto: 'oi' });
  assert.throws(() => adm('admin.cliente.excluir', { id: ana.id, confirma: 'outra' }));
  adm('admin.cliente.excluir', { id: ana.id, confirma: 'ana teste' });
  ['clientes', 'vagas', 'recados'].forEach(a => assert.equal(c.Simulador.banco().abas[a].length, 1));
  assert.equal(api({ acao: 'cliente.abrir', token: ana.token }).codigo, 'LINK');
});
