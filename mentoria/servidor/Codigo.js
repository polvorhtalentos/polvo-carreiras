/**
 * POLVO RH Mentoria · servidor
 *
 * Este arquivo roda no Google Apps Script, preso a uma Planilha Google.
 * A planilha é o banco de dados. Passo a passo em ../LEIAME.md.
 * A mesma lógica roda no navegador no modo demonstração (ver js/simulador.js).
 */

const VERSAO = '1.0.0';
const FUSO = 'America/Sao_Paulo';

const ABAS = {
  clientes: ['id', 'nome', 'email', 'whatsapp', 'alvo', 'cidade', 'pacote', 'status', 'token', 'criado_em', 'ultimo_acesso', 'notas_privadas'],
  conteudo: ['cliente_id', 'bloco', 'atualizado_em', 'json1', 'json2', 'json3', 'json4', 'json5', 'json6'],
  vagas: ['id', 'cliente_id', 'cliente', 'titulo', 'empresa', 'local', 'modelo', 'contrato', 'salario', 'link', 'aderencia', 'motivo', 'atencao', 'fonte', 'origem',
    'incluida_em', 'verificada_em', 'etapa', 'etapa_em', 'desfecho', 'nota', 'proxima_acao', 'proxima_data', 'curriculo', 'vista_em', 'historico'],
  estado: ['cliente_id', 'chave', 'atualizado_em', 'json1', 'json2', 'json3', 'json4', 'json5', 'json6'],
  testes: ['id', 'cliente_id', 'tipo', 'liberado_em', 'status', 'mostrar', 'respondido_em', 'segundos', 'respostas', 'resultado'],
  recados: ['id', 'cliente_id', 'autor', 'texto', 'criado_em', 'lido']
};

const BLOCOS = ['inicio', 'diagnostico', 'salarios', 'buscas', 'plano', 'pdi', 'trilha', 'rede', 'perfil', 'imagem', 'entrevista', 'sessoes'];
const ETAPAS = ['sugerida', 'candidatura', 'triagem', 'entrevista', 'teste', 'proposta', 'encerrada'];
const NOME_ETAPA = { sugerida: 'Sugeridas', candidatura: 'Me candidatei', triagem: 'Triagem', entrevista: 'Entrevista', teste: 'Teste ou case', proposta: 'Proposta', encerrada: 'Encerradas' };
const ESTADOS = ['feitos', 'campos', 'textos', 'metas', 'historias', 'confirma', 'treino', 'prefs'];
const LIMITE_CELULA = 45000;

/* ---------- Entrada ---------- */

function doGet() {
  return responder({ ok: true, app: 'POLVO RH Mentoria', versao: VERSAO });
}

function doPost(e) {
  let pedido;
  try { pedido = JSON.parse(e.postData.contents); } catch (x) { return responder({ ok: false, codigo: 'PEDIDO', erro: 'Pedido inválido.' }); }
  return responder(api(pedido));
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function falha(codigo, mensagem) { const e = new Error(mensagem); e.codigo = codigo; return e; }

/** Ponto único de entrada. Devolve sempre { ok, dados } ou { ok:false, codigo, erro }. */
function api(p) {
  const acao = ACOES[String(p && p.acao)];
  if (!acao) return { ok: false, codigo: 'ACAO', erro: 'Ação desconhecida.' };
  _cache = {};
  let trava = null;
  try {
    if (acao.grava) {
      trava = LockService.getScriptLock();
      if (!trava.tryLock(20000)) throw falha('OCUPADO', 'O servidor está ocupado. Tente de novo em alguns segundos.');
    }
    let quem = null;
    if (acao.quem === 'cliente') quem = clientePorToken(p.token);
    if (acao.quem === 'admin') exigirAdmin(p.sessao);
    return { ok: true, dados: acao.faz(p, quem) };
  } catch (x) {
    if (x && x.codigo) return { ok: false, codigo: x.codigo, erro: x.message };
    console.error(x && x.stack || x);
    return { ok: false, codigo: 'INTERNO', erro: 'Algo deu errado no servidor. Tente de novo.' };
  } finally {
    if (trava) { try { SpreadsheetApp.flush(); } catch (x) { /* sem planilha */ } try { trava.releaseLock(); } catch (x) { /* já liberada */ } }
  }
}

/* ---------- Planilha como banco ---------- */

let _cache = {};

function aba(nome) {
  const pl = SpreadsheetApp.getActiveSpreadsheet();
  let s = pl.getSheetByName(nome);
  if (!s) { s = pl.insertSheet(nome); s.getRange(1, 1, 1, ABAS[nome].length).setValues([ABAS[nome]]); s.setFrozenRows(1); }
  return s;
}

function tabela(nome) {
  if (_cache[nome]) return _cache[nome];
  const s = aba(nome);
  const dados = s.getDataRange().getValues();
  const cab = dados[0].map(c => String(c).trim());
  const falta = ABAS[nome].filter(c => cab.indexOf(c) < 0);
  if (falta.length) { s.getRange(1, cab.length + 1, 1, falta.length).setValues([falta]); falta.forEach(c => cab.push(c)); }
  const linhas = [];
  for (let i = 1; i < dados.length; i++) {
    if (dados[i].every(v => v === '' || v === null)) continue;
    const o = { _l: i + 1, _bruto: dados[i] };
    cab.forEach((c, j) => { if (c) o[c] = ler(dados[i][j]); });
    linhas.push(o);
  }
  return (_cache[nome] = { aba: s, cab: cab, linhas: linhas });
}

function ler(v) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, FUSO, 'yyyy-MM-dd');
  const t = String(v);
  return t.charAt(0) === "'" ? t.slice(1) : t;
}

/** Tudo é gravado como texto: evita fórmula escondida e data convertida pela planilha. */
function escrever(v) {
  if (v === null || v === undefined || v === '') return '';
  return "'" + String(v);
}

function gravar(nome, obj) {
  const t = tabela(nome);
  const conhecidas = ABAS[nome];
  const linha = t.cab.map((c, j) => {
    if (conhecidas.indexOf(c) < 0) return obj._bruto && obj._bruto[j] !== undefined ? obj._bruto[j] : '';
    return escrever(obj[c]);
  });
  if (obj._l) { t.aba.getRange(obj._l, 1, 1, linha.length).setValues([linha]); return obj; }
  obj._l = t.aba.getLastRow() + 1;
  if (obj._l > t.aba.getMaxRows()) t.aba.insertRowsAfter(t.aba.getMaxRows(), 50);
  t.aba.getRange(obj._l, 1, 1, linha.length).setValues([linha]);
  t.linhas.push(obj);
  return obj;
}

function apagar(nome, filtro) {
  const t = tabela(nome);
  const vao = t.linhas.filter(filtro).sort((a, b) => b._l - a._l);
  vao.forEach(o => t.aba.deleteRow(o._l));
  delete _cache[nome];
  return vao.length;
}

function guardarJson(linha, valor) {
  const s = JSON.stringify(valor);
  if (s.length > LIMITE_CELULA * 6) throw falha('GRANDE', 'Este conteúdo é grande demais pra salvar. Divida em partes menores.');
  for (let i = 0; i < 6; i++) { const p = s.slice(i * LIMITE_CELULA, (i + 1) * LIMITE_CELULA); linha['json' + (i + 1)] = p ? '|' + p : ''; }
  return linha;
}

function abrirJson(linha) {
  let s = '';
  for (let i = 1; i <= 6; i++) { const p = linha['json' + i]; if (p) s += p.charAt(0) === '|' ? p.slice(1) : p; }
  try { return JSON.parse(s); } catch (x) { return null; }
}

/* ---------- Utilidades ---------- */

function agora() { return new Date().toISOString(); }
function hoje() { return Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd'); }
function novoId() { return Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function novoToken() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40); }
function limpo(v, max) { return String(v === null || v === undefined ? '' : v).replace(/\u0000/g, '').trim().slice(0, max || 500); }
function semAcento(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
function sim(v) { return ['sim', 'true', '1', 'x'].indexOf(semAcento(v)) >= 0; }

function dataIso(v) {
  const t = limpo(v, 40);
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}

function linkSeguro(v) { const t = limpo(v, 1500); return /^https?:\/\//i.test(t) ? t : (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(t) ? 'https://' + t : ''); }

function hashTexto(t) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return ('0000000' + h.toString(36)).slice(-7);
}

/** Dá um id estável a cada item das listas. O mesmo texto importado de novo mantém o id, e a pessoa não perde o que já marcou. */
function comIds(valor, caminho) {
  if (Array.isArray(valor)) {
    const usados = {};
    return valor.map(item => {
      let o = item;
      const chave = caminho.split('.').pop();
      if (typeof o === 'string' && ['itens', 'proximos', 'combinados', 'metas', 'confirmar'].indexOf(chave) >= 0) o = { t: o };
      if (!o || typeof o !== 'object' || Array.isArray(o)) return o;
      const novo = {};
      let assinatura = '';
      Object.keys(o).forEach(k => { if (k !== 'id') novo[k] = comIds(o[k], caminho + '.' + k); if (!assinatura && k !== 'id' && typeof o[k] === 'string') assinatura = o[k]; });
      let id = limpo(o.id, 24) || hashTexto(caminho + '|' + assinatura);
      while (usados[id]) id += 'b';
      usados[id] = 1;
      novo.id = id;
      return novo;
    });
  }
  if (valor && typeof valor === 'object') { const r = {}; Object.keys(valor).forEach(k => { r[k] = comIds(valor[k], caminho + '.' + k); }); return r; }
  return valor;
}

/* ---------- Acesso ---------- */

function sha(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}
function hashSenha(senha, sal) { let h = sal + '|' + senha; for (let i = 0; i < 300; i++) h = sha(sal + h); return h; }
function props() { return PropertiesService.getScriptProperties(); }

function gravarSenha(senha) {
  if (String(senha || '').length < 10) throw falha('SENHA', 'Use pelo menos 10 caracteres.');
  const sal = novoToken();
  props().setProperties({ senha_sal: sal, senha_hash: hashSenha(String(senha), sal), sessoes: '{}' });
}

function sessoes() { try { return JSON.parse(props().getProperty('sessoes') || '{}'); } catch (x) { return {}; } }

function exigirAdmin(sessao) {
  const s = sessoes()[sha(String(sessao || ''))];
  if (!sessao || !s || s < Date.now()) throw falha('SESSAO', 'Sua sessão terminou. Entre de novo.');
}

function clientePorToken(token) {
  const t = String(token || '');
  const c = t.length >= 32 ? tabela('clientes').linhas.filter(x => x.token === t)[0] : null;
  if (!c) throw falha('LINK', 'Este link não vale mais. Peça um novo pra quem conduz sua mentoria.');
  if (c.status === 'pausado') throw falha('PAUSADO', 'Seu acesso está em pausa. Fale com quem conduz sua mentoria.');
  return c;
}

function clientePorId(id) {
  const c = tabela('clientes').linhas.filter(x => x.id === String(id))[0];
  if (!c) throw falha('CLIENTE', 'Não encontrei esta pessoa.');
  return c;
}

function config() {
  const p = props();
  return { avisos: p.getProperty('avisos') !== 'nao', whatsapp: p.getProperty('whatsapp') || '', assinatura: p.getProperty('assinatura') || 'Bruno Magalhães' };
}

function avisar(assunto, texto) {
  try {
    if (!config().avisos) return;
    const para = Session.getEffectiveUser().getEmail();
    if (para) MailApp.sendEmail({ to: para, subject: 'Mentoria · ' + assunto, body: texto });
  } catch (x) { console.warn('Aviso não enviado: ' + x); }
}

/* ---------- Vagas ---------- */

/** Linhas podem ser escritas direto na planilha, com campos em branco. Aqui elas ganham id, data e etapa. */
function vagasEmDia() {
  const t = tabela('vagas');
  let clientes = null;
  t.linhas.forEach(v => {
    let mudou = false;
    if (!v.cliente_id && v.cliente) {
      clientes = clientes || tabela('clientes').linhas;
      const achados = clientes.filter(c => semAcento(c.nome) === semAcento(v.cliente));
      if (achados.length === 1) { v.cliente_id = achados[0].id; mudou = true; }
    }
    if (!v.titulo) return;
    if (!v.id) { v.id = novoId(); mudou = true; }
    const dia = dataIso(v.incluida_em) || hoje();
    if (dia !== v.incluida_em) { v.incluida_em = dia; mudou = true; }
    if (ETAPAS.indexOf(v.etapa) < 0) { v.etapa = etapaDe(v.etapa); v.etapa_em = v.etapa_em || agora(); mudou = true; }
    if (!v.origem) { v.origem = 'busca ativa'; mudou = true; }
    if (mudou) gravar('vagas', v);
  });
  return t.linhas.filter(v => v.id && v.titulo);
}

function etapaDe(texto) {
  const t = semAcento(texto);
  const achou = ETAPAS.filter(e => e === t || semAcento(NOME_ETAPA[e]) === t)[0];
  return achou || 'sugerida';
}

function aderenciaDe(texto) { const t = semAcento(texto); return t.indexOf('alta') === 0 ? 'Alta' : t.indexOf('baix') === 0 ? 'Baixa' : t ? 'Média' : ''; }

function camposVaga(o) {
  const v = {
    titulo: limpo(o.titulo, 200), empresa: limpo(o.empresa, 200), local: limpo(o.local, 160), modelo: limpo(o.modelo, 40), contrato: limpo(o.contrato, 40),
    salario: limpo(o.salario, 120), link: linkSeguro(o.link), aderencia: aderenciaDe(o.aderencia), motivo: limpo(o.motivo, 2000), atencao: limpo(o.atencao, 2000), fonte: limpo(o.fonte, 80)
  };
  if (!v.titulo) throw falha('VAGA', 'Toda vaga precisa de um título.');
  return v;
}

function incluirVaga(cliente, dados, origem) {
  const v = camposVaga(dados);
  v.id = novoId(); v.cliente_id = cliente.id; v.cliente = cliente.nome; v.origem = origem;
  v.incluida_em = dataIso(dados.incluida_em) || hoje();
  v.verificada_em = dataIso(dados.verificada_em);
  v.etapa = etapaDe(dados.etapa); v.etapa_em = agora();
  v.historico = JSON.stringify([{ em: agora(), etapa: v.etapa, por: origem === 'cliente' ? 'cliente' : 'polvo' }]);
  return gravar('vagas', v);
}

function moverVaga(v, etapa, por, desfecho) {
  if (ETAPAS.indexOf(etapa) < 0) throw falha('ETAPA', 'Etapa desconhecida.');
  if (v.etapa === etapa && (etapa !== 'encerrada' || !desfecho || v.desfecho === desfecho)) return false;
  let h = []; try { h = JSON.parse(v.historico || '[]'); } catch (x) { h = []; }
  h.push({ em: agora(), etapa: etapa, por: por, desfecho: desfecho || undefined });
  v.historico = JSON.stringify(h.slice(-60));
  v.etapa = etapa; v.etapa_em = agora(); v.desfecho = etapa === 'encerrada' ? limpo(desfecho, 60) : '';
  return true;
}

function vagaSaida(v) {
  const o = {};
  ABAS.vagas.forEach(c => { if (c !== 'cliente_id' && c !== 'cliente') o[c] = v[c] || ''; });
  try { o.historico = JSON.parse(v.historico || '[]'); } catch (x) { o.historico = []; }
  return o;
}

function mesmaVaga(a, b) {
  if (a.link && b.link) return a.link.replace(/[?#].*$/, '').replace(/\/$/, '') === b.link.replace(/[?#].*$/, '').replace(/\/$/, '') && (a.link.indexOf('?') < 0 || a.link === b.link);
  return semAcento(a.titulo) === semAcento(b.titulo) && semAcento(a.empresa) === semAcento(b.empresa) && !!a.empresa;
}

/* ---------- Conteúdo e estado ---------- */

function conteudoDe(id) {
  const r = {};
  tabela('conteudo').linhas.filter(l => l.cliente_id === id).forEach(l => { const j = abrirJson(l); if (j) r[l.bloco] = j; });
  return r;
}

function gravarBloco(id, bloco, valor) {
  if (BLOCOS.indexOf(bloco) < 0) throw falha('BLOCO', 'Bloco desconhecido: ' + limpo(bloco, 40));
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw falha('BLOCO', 'O conteúdo de "' + bloco + '" não está no formato esperado.');
  const l = tabela('conteudo').linhas.filter(x => x.cliente_id === id && x.bloco === bloco)[0] || { cliente_id: id, bloco: bloco };
  const pronto = comIds(valor, bloco);
  guardarJson(l, pronto); l.atualizado_em = agora();
  gravar('conteudo', l);
  return pronto;
}

function estadoDe(id) {
  const r = {};
  tabela('estado').linhas.filter(l => l.cliente_id === id).forEach(l => { const j = abrirJson(l); if (j) r[l.chave] = j; });
  return r;
}

/** Junta só as chaves enviadas, pra celular e computador não apagarem o trabalho um do outro. null remove a chave. */
function juntarEstado(id, chave, mudancas) {
  if (ESTADOS.indexOf(chave) < 0) throw falha('ESTADO', 'Chave desconhecida.');
  if (!mudancas || typeof mudancas !== 'object' || Array.isArray(mudancas)) throw falha('ESTADO', 'Formato inválido.');
  if (JSON.stringify(mudancas).length > 120000) throw falha('GRANDE', 'Texto grande demais pra salvar.');
  const l = tabela('estado').linhas.filter(x => x.cliente_id === id && x.chave === chave)[0] || { cliente_id: id, chave: chave };
  const atual = abrirJson(l) || {};
  Object.keys(mudancas).slice(0, 500).forEach(k => { if (k === '__proto__') return; if (mudancas[k] === null) delete atual[k]; else atual[k] = mudancas[k]; });
  guardarJson(l, atual); l.atualizado_em = agora();
  gravar('estado', l);
  return atual;
}

function recadoSaida(r) { return { id: r.id, autor: r.autor, texto: r.texto, criado_em: r.criado_em, lido: sim(r.lido) }; }

function novoRecado(clienteId, autor, texto) {
  const t = limpo(texto, 4000);
  if (!t) throw falha('RECADO', 'Escreva o recado antes de enviar.');
  return recadoSaida(gravar('recados', { id: novoId(), cliente_id: clienteId, autor: autor, texto: t, criado_em: agora(), lido: 'nao' }));
}

/* ---------- Testes ---------- */

function resultadoCompleto(t) {
  let r; try { r = JSON.parse(t.resultado || 'null'); } catch (x) { r = null; }
  if (!r) return null;
  if (t.tipo === 'disc') r.textos = textosDisc(r);
  return r;
}

function testeSaida(t, admin) {
  const o = { id: t.id, tipo: t.tipo, liberado_em: t.liberado_em, status: t.status, mostrar: sim(t.mostrar), respondido_em: t.respondido_em, segundos: Number(t.segundos) || 0 };
  if (t.status === 'respondido') { if (admin || o.mostrar) o.resultado = resultadoCompleto(t); } else if (!admin) {
    o.perguntas = t.tipo === 'disc' ? perguntasDisc() : perguntasRoda();
    try { o.rascunho = JSON.parse(t.respostas || 'null'); } catch (x) { o.rascunho = null; }
  }
  return o;
}

/* ---------- Ações ---------- */

const ACOES = {
  'ping': { faz: () => ({ versao: VERSAO, senha: !!props().getProperty('senha_hash') }) },

  /* Pessoa mentorada: o token do link é a chave */
  'cliente.abrir': { quem: 'cliente', grava: true, faz: (p, c) => {
    if (!p.previa) { c.ultimo_acesso = agora(); gravar('clientes', c); }
    const cf = config();
    return {
      cliente: { nome: c.nome, alvo: c.alvo, cidade: c.cidade, whatsapp: c.whatsapp ? 'sim' : '' },
      mentor: { nome: cf.assinatura, whatsapp: cf.whatsapp },
      conteudo: conteudoDe(c.id), estado: estadoDe(c.id),
      vagas: vagasEmDia().filter(v => v.cliente_id === c.id).map(vagaSaida),
      testes: tabela('testes').linhas.filter(t => t.cliente_id === c.id).map(t => testeSaida(t, false)),
      recados: tabela('recados').linhas.filter(r => r.cliente_id === c.id).map(recadoSaida), hoje: hoje()
    };
  } },
  'cliente.estado': { quem: 'cliente', grava: true, faz: (p, c) => {
    const lote = p.lote || {}; Object.keys(lote).forEach(k => juntarEstado(c.id, k, lote[k])); return true;
  } },
  'cliente.vaga': { quem: 'cliente', grava: true, faz: (p, c) => {
    const v = vagasEmDia().filter(x => x.id === String(p.id) && x.cliente_id === c.id)[0];
    if (!v) throw falha('VAGA', 'Esta vaga não está mais na sua lista.');
    const m = p.muda || {};
    if (m.etapa && moverVaga(v, m.etapa, 'cliente', m.desfecho) && ['entrevista', 'proposta'].indexOf(v.etapa) >= 0) {
      avisar(c.nome + ' chegou em ' + NOME_ETAPA[v.etapa], c.nome + ' moveu a vaga "' + v.titulo + '"' + (v.empresa ? ' (' + v.empresa + ')' : '') + ' pra ' + NOME_ETAPA[v.etapa] + '.');
    }
    if ('nota' in m) v.nota = limpo(m.nota, 4000);
    if ('proxima_acao' in m) v.proxima_acao = limpo(m.proxima_acao, 300);
    if ('proxima_data' in m) v.proxima_data = dataIso(m.proxima_data);
    if ('curriculo' in m) v.curriculo = limpo(m.curriculo, 120);
    if (m.vista && !v.vista_em) v.vista_em = agora();
    if (v.origem === 'cliente' && m.dados) Object.assign(v, camposVaga(m.dados));
    gravar('vagas', v); return vagaSaida(v);
  } },
  'cliente.vaga.incluir': { quem: 'cliente', grava: true, faz: (p, c) => {
    if (tabela('vagas').linhas.filter(v => v.cliente_id === c.id && v.origem === 'cliente').length >= 300) throw falha('LIMITE', 'Você chegou ao limite de vagas próprias. Apague as antigas.');
    return vagaSaida(incluirVaga(c, p.vaga || {}, 'cliente'));
  } },
  'cliente.vaga.apagar': { quem: 'cliente', grava: true, faz: (p, c) => {
    if (!apagar('vagas', v => v.id === String(p.id) && v.cliente_id === c.id && v.origem === 'cliente')) throw falha('VAGA', 'Só dá pra apagar vagas que você incluiu.');
    return true;
  } },
  'cliente.vagas.vistas': { quem: 'cliente', grava: true, faz: (p, c) => {
    const ids = (p.ids || []).map(String);
    tabela('vagas').linhas.forEach(v => { if (v.cliente_id === c.id && ids.indexOf(v.id) >= 0 && !v.vista_em) { v.vista_em = agora(); gravar('vagas', v); } });
    return true;
  } },
  'cliente.recado': { quem: 'cliente', grava: true, faz: (p, c) => {
    const r = novoRecado(c.id, 'cliente', p.texto);
    avisar('recado de ' + c.nome, r.texto); return r;
  } },
  'cliente.recados.lidos': { quem: 'cliente', grava: true, faz: (p, c) => { marcarLidos(c.id, 'polvo'); return true; } },
  'cliente.teste.rascunho': { quem: 'cliente', grava: true, faz: (p, c) => {
    const t = testeDe(c.id, p.id); const s = JSON.stringify(p.respostas || {});
    if (s.length > 20000) throw falha('GRANDE', 'Respostas grandes demais.');
    t.respostas = s; t.status = 'andamento'; gravar('testes', t); return true;
  } },
  'cliente.teste.enviar': { quem: 'cliente', grava: true, faz: (p, c) => {
    const t = testeDe(c.id, p.id); const r = p.respostas || {};
    const seg = Math.max(0, Math.min(86400, Math.round(Number(p.segundos) || 0)));
    const resultado = t.tipo === 'disc' ? calcularDisc(r, seg) : calcularRoda(r);
    t.respostas = JSON.stringify(r).slice(0, 40000); t.resultado = JSON.stringify(resultado); t.segundos = seg;
    t.status = 'respondido'; t.respondido_em = agora(); gravar('testes', t);
    avisar(c.nome + ' respondeu: ' + (t.tipo === 'disc' ? 'Teste DISC' : 'Roda da carreira'), 'O resultado já está no painel da mentoria.');
    return testeSaida(t, false);
  } },

  /* Admin */
  'admin.entrar': { grava: true, faz: p => {
    const pr = props(); const cache = CacheService.getScriptCache();
    if (!pr.getProperty('senha_hash')) throw falha('SEM_SENHA', 'Defina a senha primeiro: na planilha, menu POLVO Mentoria, Definir senha.');
    const erros = Number(cache.get('erros_senha') || 0);
    if (erros >= 8) throw falha('BLOQUEIO', 'Muitas tentativas erradas. Espere 15 minutos.');
    if (hashSenha(String(p.senha || ''), pr.getProperty('senha_sal')) !== pr.getProperty('senha_hash')) {
      cache.put('erros_senha', String(erros + 1), 900); throw falha('SENHA', 'Senha incorreta.');
    }
    cache.remove('erros_senha');
    const s = novoToken(); const todas = sessoes(); const vivas = {};
    Object.keys(todas).filter(k => todas[k] > Date.now()).slice(-9).forEach(k => { vivas[k] = todas[k]; });
    vivas[sha(s)] = Date.now() + 7 * 864e5; pr.setProperty('sessoes', JSON.stringify(vivas));
    return { sessao: s };
  } },
  'admin.sair': { quem: 'admin', grava: true, faz: p => { const s = sessoes(); delete s[sha(String(p.sessao))]; props().setProperty('sessoes', JSON.stringify(s)); return true; } },
  'admin.painel': { quem: 'admin', grava: true, faz: () => {
    const vagas = vagasEmDia(); const testes = tabela('testes').linhas; const recados = tabela('recados').linhas; const estados = tabela('estado').linhas; const cont = tabela('conteudo').linhas;
    return {
      config: config(), hoje: hoje(),
      clientes: tabela('clientes').linhas.map(c => {
        const o = semInternos(c, 'clientes');
        const feitos = estados.filter(e => e.cliente_id === c.id && e.chave === 'feitos').map(abrirJson)[0] || {};
        o.feitos = Object.keys(feitos).length;
        o.blocos = cont.filter(b => b.cliente_id === c.id).map(b => b.bloco);
        o.testes = testes.filter(t => t.cliente_id === c.id).map(t => ({ tipo: t.tipo, status: t.status }));
        o.recados_novos = recados.filter(r => r.cliente_id === c.id && r.autor === 'cliente' && !sim(r.lido)).length;
        return o;
      }),
      vagas: vagas.map(v => { const o = vagaSaida(v); o.cliente_id = v.cliente_id; o.cliente = v.cliente; return o; })
    };
  } },
  'admin.cliente': { quem: 'admin', grava: true, faz: p => {
    const c = clientePorId(p.id);
    return {
      cliente: semInternos(c, 'clientes'), conteudo: conteudoDe(c.id), estado: estadoDe(c.id),
      vagas: vagasEmDia().filter(v => v.cliente_id === c.id).map(vagaSaida),
      testes: tabela('testes').linhas.filter(t => t.cliente_id === c.id).map(t => testeSaida(t, true)),
      recados: tabela('recados').linhas.filter(r => r.cliente_id === c.id).map(recadoSaida)
    };
  } },
  'admin.cliente.salvar': { quem: 'admin', grava: true, faz: p => {
    const d = p.cliente || {};
    const c = d.id ? clientePorId(d.id) : { id: novoId(), token: novoToken(), criado_em: agora(), status: 'ativo' };
    if ('nome' in d) c.nome = limpo(d.nome, 160);
    if (!c.nome) throw falha('NOME', 'Escreva o nome da pessoa.');
    ['email', 'whatsapp', 'alvo', 'cidade', 'pacote'].forEach(k => { if (k in d) c[k] = limpo(d[k], 300); });
    if ('notas_privadas' in d) c.notas_privadas = limpo(d.notas_privadas, 20000);
    if (d.status === 'ativo' || d.status === 'pausado' || d.status === 'concluido') c.status = d.status;
    gravar('clientes', c); return semInternos(c, 'clientes');
  } },
  'admin.cliente.link': { quem: 'admin', grava: true, faz: p => { const c = clientePorId(p.id); c.token = novoToken(); gravar('clientes', c); return semInternos(c, 'clientes'); } },
  'admin.cliente.excluir': { quem: 'admin', grava: true, faz: p => {
    const c = clientePorId(p.id);
    if (semAcento(p.confirma) !== semAcento(c.nome)) throw falha('CONFIRMA', 'O nome digitado não confere.');
    ['conteudo', 'vagas', 'estado', 'testes', 'recados'].forEach(t => apagar(t, l => l.cliente_id === c.id));
    apagar('clientes', l => l.id === c.id); return true;
  } },
  'admin.conteudo': { quem: 'admin', grava: true, faz: p => {
    const c = clientePorId(p.id); const r = {}; const blocos = p.blocos || {};
    Object.keys(blocos).forEach(b => { if (BLOCOS.indexOf(b) < 0) throw falha('BLOCO', 'Bloco desconhecido: ' + limpo(b, 40)); });
    Object.keys(blocos).forEach(b => { r[b] = gravarBloco(c.id, b, blocos[b]); });
    return r;
  } },
  'admin.vagas.incluir': { quem: 'admin', grava: true, faz: p => {
    const lista = (p.vagas || []).slice(0, 200); const ids = p.clientes || [];
    if (!lista.length || !ids.length) throw falha('VAGA', 'Escolha pelo menos uma pessoa e uma vaga.');
    lista.forEach(camposVaga);
    const existentes = vagasEmDia(); let novas = 0, repetidas = 0;
    ids.map(clientePorId).forEach(c => {
      const minhas = existentes.filter(v => v.cliente_id === c.id);
      lista.forEach(d => {
        const teste = camposVaga(d);
        if (minhas.some(m => mesmaVaga(m, teste))) { repetidas++; return; }
        minhas.push(incluirVaga(c, d, limpo(d.origem, 40) === 'busca ativa' ? 'busca ativa' : 'job hunter')); novas++;
      });
    });
    return { novas: novas, repetidas: repetidas };
  } },
  'admin.vaga': { quem: 'admin', grava: true, faz: p => {
    const v = vagasEmDia().filter(x => x.id === String(p.id))[0];
    if (!v) throw falha('VAGA', 'Esta vaga não existe mais.');
    if (p.dados) { Object.assign(v, camposVaga(p.dados)); v.incluida_em = dataIso(p.dados.incluida_em) || v.incluida_em; v.verificada_em = dataIso(p.dados.verificada_em); }
    if (p.etapa) moverVaga(v, p.etapa, 'polvo', p.desfecho);
    gravar('vagas', v); const o = vagaSaida(v); o.cliente_id = v.cliente_id; o.cliente = v.cliente; return o;
  } },
  'admin.vaga.excluir': { quem: 'admin', grava: true, faz: p => apagar('vagas', v => (p.ids || []).map(String).indexOf(v.id) >= 0) },
  'admin.teste.liberar': { quem: 'admin', grava: true, faz: p => {
    const c = clientePorId(p.id);
    if (p.tipo !== 'disc' && p.tipo !== 'roda') throw falha('TESTE', 'Teste desconhecido.');
    if (tabela('testes').linhas.some(t => t.cliente_id === c.id && t.tipo === p.tipo && t.status !== 'respondido')) throw falha('TESTE', 'Este teste já está liberado e aguarda resposta.');
    return testeSaida(gravar('testes', { id: novoId(), cliente_id: c.id, tipo: p.tipo, liberado_em: agora(), status: 'liberado', mostrar: p.mostrar === false ? 'nao' : 'sim' }), true);
  } },
  'admin.teste.mostrar': { quem: 'admin', grava: true, faz: p => {
    const t = tabela('testes').linhas.filter(x => x.id === String(p.id))[0];
    if (!t) throw falha('TESTE', 'Teste não encontrado.');
    t.mostrar = p.mostrar ? 'sim' : 'nao'; gravar('testes', t); return testeSaida(t, true);
  } },
  'admin.teste.excluir': { quem: 'admin', grava: true, faz: p => apagar('testes', t => t.id === String(p.id)) },
  'admin.recado': { quem: 'admin', grava: true, faz: p => novoRecado(clientePorId(p.id).id, 'polvo', p.texto) },
  'admin.recados.lidos': { quem: 'admin', grava: true, faz: p => { marcarLidos(p.id, 'cliente'); return true; } },
  'admin.config': { quem: 'admin', grava: true, faz: p => {
    const d = p.config || {};
    props().setProperties({ avisos: d.avisos ? 'sim' : 'nao', whatsapp: limpo(d.whatsapp, 30).replace(/\D/g, ''), assinatura: limpo(d.assinatura, 80) }); return config();
  } }
};

function semInternos(o, nome) { const r = {}; ABAS[nome].forEach(c => { r[c] = o[c] || ''; }); return r; }

function testeDe(clienteId, id) {
  const t = tabela('testes').linhas.filter(x => x.id === String(id) && x.cliente_id === clienteId)[0];
  if (!t) throw falha('TESTE', 'Este teste não está liberado pra você.');
  if (t.status === 'respondido') throw falha('TESTE', 'Este teste já foi respondido.');
  return t;
}

function marcarLidos(clienteId, autor) {
  tabela('recados').linhas.forEach(r => { if (r.cliente_id === String(clienteId) && r.autor === autor && !sim(r.lido)) { r.lido = 'sim'; gravar('recados', r); } });
}

/* ---------- Menu da planilha ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('POLVO Mentoria').addItem('1. Preparar planilha', 'prepararPlanilha').addItem('2. Definir senha do painel', 'definirSenha').addToUi();
}

function prepararPlanilha() {
  Object.keys(ABAS).forEach(aba);
  SpreadsheetApp.getUi().alert('Planilha pronta. Agora defina a senha do painel no mesmo menu.');
}

function definirSenha() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Senha do painel', 'Escolha uma senha com pelo menos 10 caracteres:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  try { gravarSenha(r.getResponseText()); ui.alert('Senha salva. Quem estava no painel vai precisar entrar de novo.'); } catch (x) { ui.alert(x.message); }
}

/* ---------- DISC ---------- */
/* Mesmo cálculo do teste D3 já usado no app POLVO.RH. */

function discCore() {
  var F = ["D", "I", "S", "C"];
  var FN = { D: "Dominância", I: "Influência", S: "Estabilidade", C: "Conformidade" };
  var NOME = { D: "Executor", I: "Comunicador", S: "Planejador", C: "Analista" };
  /* 48 adjetivos: 9 características (+) e 3 pontos de atenção (−) por fator */
  var ADJ = [["Decidido","D",1],["Comunicativo","I",1],["Bom ouvinte","S",1],["Autoritário","D",-1],["Disciplinado","C",1],["Persuasivo","I",1],["Paciente","S",1],["Impulsivo","I",-1],["Criterioso","C",1],["Direto","D",1],["Otimista","I",1],["Acomodado","S",-1],["Prestativo","S",1],["Organizado","C",1],["Assertivo","D",1],["Desconfiado","C",-1],["Calmo","S",1],["Detalhista","C",1],["Ambicioso","D",1],["Disperso","I",-1],["Espontâneo","I",1],["Analítico","C",1],["Independente","D",1],["Indeciso","S",-1],["Inspirador","I",1],["Leal","S",1],["Firme","D",1],["Perfeccionista","C",-1],["Criativo","I",1],["Cooperativo","S",1],["Preciso","C",1],["Impaciente","D",-1],["Expressivo","I",1],["Estável","S",1],["Metódico","C",1],["Resistente a mudanças","S",-1],["Competitivo","D",1],["Tolerante","S",1],["Cauteloso","C",1],["Inflexível","C",-1],["Corajoso","D",1],["Sociável","I",1],["Lógico","C",1],["Teimoso","D",-1],["Determinado","D",1],["Entusiasmado","I",1],["Gentil","S",1],["Exagerado","I",-1]];
  function B(s, q, d, i, st, c) { return { s: s, q: q, o: [[d, "D"], [i, "I"], [st, "S"], [c, "C"]] }; }
  var BL = [
    B("comportamento","Quando o time precisa andar…","Tomo a frente quando algo precisa ser decidido.","Animo o grupo e mantenho o clima leve.","Apoio quem precisa e mantenho o ritmo do time.","Garanto que tudo siga o combinado."),
    B("comportamento","Quando recebo um projeto novo…","Defino a meta e começo logo.","Converso com as pessoas antes de começar.","Organizo um passo a passo seguro.","Entendo as regras e os critérios de qualidade primeiro."),
    B("comportamento","Em reuniões…","Puxo a conversa para a decisão.","Trago ideias e energia.","Escuto com atenção e faço a mediação.","Faço as perguntas técnicas certas."),
    B("comportamento","Para decidir algo importante…","Decido rápido e ajusto no caminho.","Sigo minha intuição e o entusiasmo do momento.","Penso no impacto da decisão nas pessoas.","Analiso dados e comparo alternativas antes."),
    B("comportamento","No dia a dia, prefiro…","Desafios e metas ambiciosas.","Variedade e contato com muita gente.","Uma rotina previsível e bem combinada.","Tarefas claras com padrão definido."),
    B("comportamento","Quando discordo de alguém…","Falo de forma direta o que penso.","Tento convencer com bom humor.","Evito o conflito e busco um meio-termo.","Apresento dados e fatos para sustentar o que digo."),
    B("comportamento","Meu jeito de me comunicar…","É objetivo e curto.","É expressivo e animado.","É calmo e acolhedor.","É detalhado e cuidadoso."),
    B("comportamento","Fico mais satisfeito quando…","Bato a meta antes do prazo.","Sou reconhecido pelas pessoas.","A equipe está unida e tranquila.","O trabalho sai sem nenhum erro."),
    B("comportamento","Diante de um problema…","Resolvo agindo rápido.","Reúno pessoas para pensar juntas.","Resolvo com calma, um passo de cada vez.","Investigo a causa exata."),
    B("comportamento","Diante de algo novo…","Assumo riscos quando vejo oportunidade.","Topo novidades com entusiasmo.","Sigo fazendo a minha parte com constância.","Prefiro testar antes de mudar o que funciona."),
    B("comportamento","Com quem trabalha comigo…","Cobro resultados.","Elogio e motivo.","Ajudo sem precisar pedir.","Oriento sobre o jeito certo de fazer."),
    B("comportamento","O que mais me incomoda…","A lentidão.","A falta de contato com pessoas.","Mudanças bruscas.","Erros e trabalho malfeito."),
    B("pressão","Quando o prazo aperta…","Assumo o controle e corto o que não é essencial.","Mobilizo as pessoas para ajudar.","Mantenho a calma e sigo o plano.","Reviso tudo para não errar."),
    B("pressão","Sob cobrança forte…","Fico impaciente e exigente.","Falo demais e me disperso.","Cedo para evitar desgaste.","Me fecho e fico mais crítico."),
    B("pressão","Quando algo dá errado…","Ajo rápido para resolver.","Procuro alguém para conversar.","Espero entender antes de agir.","Busco a causa exata do problema."),
    B("pressão","Em meio a muitas mudanças…","Vejo oportunidade e acelero.","Me animo com as novidades.","Preciso de tempo para me adaptar.","Sinto falta de regras claras."),
    B("pressão","Num conflito tenso…","Confronto o problema de frente.","Tento aliviar o clima.","Me afasto e espero esfriar.","Foco nos fatos e nas regras."),
    B("pressão","Quando estou sobrecarregado…","Delego e cobro resultado.","Peço apoio e divido a carga.","Continuo sem reclamar, mesmo cansado.","Faço uma lista e sigo à risca."),
    B("pressão","Sob pressão, para decidir…","Decido sem consultar ninguém, para ganhar tempo.","Improviso e confio no meu jogo de cintura.","Evito decidir sozinho.","Adio a decisão até ter mais informação."),
    B("pressão","Sob pressão, eu posso…","Soar impaciente com os outros.","Prometer mais do que consigo entregar.","Guardar o incômodo para mim.","Ficar perfeccionista demais."),
    B("motivadores","O que mais me motiva…","Autonomia e poder de decisão.","Reconhecimento e visibilidade.","Segurança e estabilidade.","Qualidade e excelência técnica."),
    B("motivadores","Um bom líder para mim…","Me dá desafios e liberdade.","Inspira e celebra conquistas.","É próximo e cuida da equipe.","É justo, claro e organizado."),
    B("motivadores","O ambiente ideal tem…","Ritmo acelerado e metas.","Gente animada e troca constante.","Harmonia e confiança.","Processos claros e padrões."),
    B("motivadores","Eu me desmotivo quando…","Não tenho espaço para decidir.","Fico isolado, sem contato.","Há conflito e instabilidade.","Falta regra ou o trabalho fica malfeito."),
    B("motivadores","Para crescer, valorizo…","Cargos com mais responsabilidade.","Relacionamentos e networking.","Um caminho seguro e consistente.","Especialização e domínio técnico."),
    B("motivadores","Uma conquista que me orgulha…","Ter vencido um desafio difícil.","Ter engajado muita gente numa ideia.","Ter ajudado alguém a se desenvolver.","Ter entregue algo impecável."),
    B("motivadores","No trabalho, eu quero…","Liderar projetos.","Variedade e contato com pessoas.","Uma liderança próxima, que acolhe.","Ser referência técnica no que faço."),
    B("motivadores","Eu valorizo…","Resultado imediato.","Um trabalho divertido.","Pertencer a um time estável.","Fazer as coisas do jeito certo.")
  ];
  BL.forEach(function (b, i) { var r = i % 4; b.o = b.o.slice(r).concat(b.o.slice(0, r)); });
  function z() { return { D: 0, I: 0, S: 0, C: 0 }; }
  function shares(o, floor) { var t = 0, r = {}, k; floor = floor || 0; for (k in o) t += Math.max(0, o[k] + floor); for (k in o) r[k] = t ? Math.round(Math.max(0, o[k] + floor) / t * 10000) / 100 : 25; return r; }
  function clamp(x) { return Math.max(0, Math.min(100, Math.round(x))); }
  function nivel(v) { return v < 20 ? "MUITO BAIXA" : v < 40 ? "BAIXA" : v < 50 ? "NORMAL BAIXA" : v < 60 ? "NORMAL ALTA" : v < 80 ? "ALTA" : "MUITO ALTA"; }
  function nivelF(p) { return p >= 40 ? "MUITO ALTO" : p >= 25 ? "ALTO" : p >= 12 ? "BAIXO" : "MUITO BAIXO"; }
  var COMP = [["Tolerância",{S:1}],["Planejamento",{S:.5,C:.5}],["Empatia",{S:.6,I:.4}],["Capacidade de ouvir",{S:1}],["Concentração",{C:.6,S:.4}],["Condescendência",{S:.8,I:.2}],["Perfil técnico",{C:1}],["Organização",{C:.8,S:.2}],["Detalhismo",{C:1}],["Rigorosidade",{C:.6,D:.4}],
    ["Orientação a resultado",{D:1}],["Multitarefas",{D:.5,I:.5}],["Automotivação",{D:.7,I:.3}],["Proatividade",{D:.6,I:.4}],["Dinamismo",{I:.5,D:.5}],["Dominância",{D:1}],["Extroversão",{I:1}],["Relacionamento interpessoal",{I:.6,S:.4}],["Sociabilidade",{I:1}],["Orientação a relacionamento",{I:.5,S:.5}]];
  var AREAS = [["Comandante",{D:.8,C:.2}],["Competidor",{D:.7,I:.3}],["Administrador",{D:.4,C:.4,S:.2}],["Motivador",{I:.7,D:.3}],["Vendedor",{I:.8,D:.2}],["Diplomata",{I:.6,S:.4}],["Aconselhador",{S:.6,I:.4}],["Atendente",{S:.8,I:.2}],["Professoral",{S:.5,C:.5}],["Técnico",{C:.7,S:.3}],["Especialista",{C:.9,S:.1}],["Estrategista",{C:.6,D:.4}],["Controlador",{D:.5,C:.5}]];
  function wavg(w, base) { var s = 0, t = 0; for (var f in w) { s += w[f] * base[f]; t += w[f]; } return s / t; }
  function inten(sh) { var r = {}; for (var f in sh) r[f] = Math.min(100, sh[f] * 2.2); return r; }
  function blockScore(blocks, idx) { var o = z(); idx.forEach(function (i) { var b = BL[i], a = blocks[i]; o[b.o[a[0]][1]] += 1; o[b.o[a[1]][1]] -= 1; }); return o; }
  function range(a, b) { var r = []; for (var i = a; i < b; i++) r.push(i); return r; }
  function build(nat, meio, pre, mot, extra) {
    var ad = {}; F.forEach(function (f) { ad[f] = Math.round((nat[f] + meio[f]) / 2 * 100) / 100; });
    var ord = F.slice().sort(function (x, y) { return nat[y] - nat[x]; }); var p = ord[0], s = ord[1];
    var perfil = NOME[p] + (nat[s] >= 25 ? " " + NOME[s] : "");
    var ni = {}; F.forEach(function (f) { ni[f] = nivelF(nat[f]); });
    var In = inten(nat), Im = inten(meio);
    return Object.assign({ natural: nat, meio: meio, adaptacao: ad, pressao: pre, motivadores: mot, primario: p, secundario: s, perfil: perfil, niveis: ni,
      competencias: COMP.map(function (c) { var v = clamp(wavg(c[1], In)); return { l: c[0], v: v, n: nivel(v) }; }),
      areas: AREAS.map(function (a) { var v = clamp(wavg(a[1], In)); return { l: a[0], v: v, meio: clamp(wavg(a[1], Im)), n: nivel(v) }; }) }, extra);
  }
  function score(r) {
    var eu = r.eu, meio = r.meio, bl = r.blocks;
    var ce = z(), cm = z(), pos = z(), neg = z(); eu.forEach(function (i) { var a = ADJ[i]; ce[a[1]]++; if (a[2] > 0) pos[a[1]]++; else neg[a[1]]++; }); meio.forEach(function (i) { cm[ADJ[i][1]]++; });
    var beh = blockScore(bl, range(0, 12)), pre = blockScore(bl, range(12, 20)), mot = blockScore(bl, range(20, 28));
    var wsh = shares(ce, 0.5), bsh = shares(beh, 12), nat = {}; F.forEach(function (f) { nat[f] = Math.round((wsh[f] * .4 + bsh[f] * .6) * 100) / 100; });
    var msh = shares(cm, 0.5), psh = shares(pre, 8), osh = shares(mot, 8);
    var positivos = {}, negativos = {}; F.forEach(function (f) { positivos[f] = Math.round(pos[f] / 9 * 1000) / 10; negativos[f] = Math.round(neg[f] / 3 * 1000) / 10; });
    var overlap = eu.filter(function (i) { return meio.indexOf(i) >= 0; }).length;
    var posTot = eu.filter(function (i) { return ADJ[i][2] > 0; }).length;
    var spread = Math.max(nat.D, nat.I, nat.S, nat.C) - Math.min(nat.D, nat.I, nat.S, nat.C);
    var fac = F.filter(function (f) { return ce[f] >= 2; }).length; var maxMot = Math.max(osh.D, osh.I, osh.S, osh.C);
    var ind = [["Energia", (eu.length - 4) / 16 * 100], ["Exigência do meio", (meio.length - 4) / 16 * 100], ["Aproveitamento", meio.length ? overlap / meio.length * 100 : 50],
      ["Autoconfiança", ((nat.D + nat.I) - 20) / 60 * 100], ["Autoestima", eu.length ? (posTot / eu.length - .5) * 200 : 50], ["Flexibilidade", 100 - spread * 2.5],
      ["Amplitude", fac / 4 * 60 + (eu.length - 4) / 16 * 40], ["Automotivação", nat.D * 1.1 + (maxMot - 25) * 1.6 + 20], ["Incitabilidade", ((psh.D + psh.I) - (psh.S + psh.C)) / 100 * 50 + 50]]
      .map(function (x) { var v = clamp(x[1]); return { l: x[0], v: v, n: nivel(v) }; });
    var res = build(nat, msh, psh, osh, { versao: "D3", segundos: r.segundos, positivos: positivos, negativos: negativos,
      palavras_eu: eu.map(function (i) { return ADJ[i][0]; }), palavras_meio: meio.map(function (i) { return ADJ[i][0]; }),
      frases: bl.map(function (a, i) { return BL[i].o[a[0]][0]; }) });
    res.indicadores = ind; return res;
  }
  return { F: F, FN: FN, NOME: NOME, ADJ: ADJ, BL: BL, score: score, versao: "D3" };
}
let _dc = null;
function DC() { return _dc || (_dc = discCore()); }

/** Só o texto das perguntas: a chave de leitura nunca sai do servidor. */
function perguntasDisc() {
  const d = DC();
  return { palavras: d.ADJ.map(a => a[0]), blocos: d.BL.map(b => ({ s: b.s, q: b.q, o: b.o.map(x => x[0]) })), minimo: 8, maximo: 20 };
}

function listaIndices(v, max) {
  const r = []; (Array.isArray(v) ? v : []).forEach(n => { const i = Number(n); if (Number.isInteger(i) && i >= 0 && i < max && r.indexOf(i) < 0) r.push(i); });
  return r.sort((a, b) => a - b);
}

function calcularDisc(r, segundos) {
  const d = DC();
  const eu = listaIndices(r.eu, 48), meio = listaIndices(r.meio, 48);
  if (eu.length < 8 || eu.length > 20 || meio.length < 8 || meio.length > 20) throw falha('RESPOSTAS', 'Escolha de 8 a 20 palavras nas duas primeiras partes.');
  const blocos = (Array.isArray(r.blocos) ? r.blocos : []).map(b => [Number(b && b[0]), Number(b && b[1])]);
  if (blocos.length !== 28 || blocos.some(b => !b.every(n => Number.isInteger(n) && n >= 0 && n < 4) || b[0] === b[1])) throw falha('RESPOSTAS', 'Ficou alguma frase sem resposta.');
  return d.score({ eu: eu, meio: meio, blocks: blocos, segundos: segundos });
}

const TEXTO_DISC = {
  D: {
    resumo: 'Você tende a agir com determinação e rapidez, com os olhos no resultado. Gosta de desafio, de autonomia e de ver as coisas acontecerem.',
    apoio: 'Também aparece uma boa dose de iniciativa: quando precisa, você toma a frente e decide.',
    fortes: ['Destravar decisões', 'Puxar o ritmo do time', 'Encarar problema de frente'], cuidado: 'Em excesso, pode atropelar etapas e ouvir menos. Uma pausa pra perguntar antes de decidir ajuda.',
    pressao: 'Com prazo ou cobrança, você tende a assumir o controle, acelerar e cobrar mais.', motiva: 'Autonomia, desafio, meta ambiciosa e poder de decisão.',
    decide: 'Com rapidez, a partir do objetivo.', ambiente: 'Lugares com meta clara, espaço pra decidir e pouco engessamento.',
    entrevista: 'Conte uma decisão difícil que você tomou, o que considerou e o resultado. Mostre também como ouviu as pessoas no caminho.', feedback: 'Feedback curto e direto, ligado a resultado.'
  },
  I: {
    resumo: 'Você tende a se comunicar com facilidade, criar conexão e trazer entusiasmo. Gosta de ambiente dinâmico e de trabalhar com pessoas.',
    apoio: 'Também aparece uma boa dose de comunicação: você se aproxima das pessoas e engaja com facilidade.',
    fortes: ['Apresentar ideias', 'Engajar pessoas', 'Construir relacionamento'], cuidado: 'Em excesso, pode perder foco ou deixar detalhe e prazo de lado. Uma rotina simples de organização ajuda.',
    pressao: 'Com prazo ou cobrança, você tende a falar mais, buscar apoio e improvisar. Cuidado pra não prometer além do possível.', motiva: 'Reconhecimento, contato com pessoas, variedade e espaço pra ideias.',
    decide: 'Pela intuição e pela leitura das pessoas, em geral com otimismo.', ambiente: 'Lugares colaborativos, com troca constante e espaço pra se expressar.',
    entrevista: 'Sua conversa flui, então o ponto é objetividade. Use a estrutura STAR e feche cada resposta com um número ou resultado concreto.', feedback: 'Feedback que reconhece a contribuição antes de falar do ajuste.'
  },
  S: {
    resumo: 'Você tende a trabalhar com constância, cooperação e escuta. Traz estabilidade, cuida do time e prefere ambientes de confiança.',
    apoio: 'Também aparece uma boa dose de constância: você mantém a calma e sustenta o ritmo das entregas.',
    fortes: ['Escuta de verdade', 'Constância na entrega', 'Apoio ao time'], cuidado: 'Em excesso, pode evitar conflitos necessários e demorar pra aceitar mudanças. Combinar prazos e antecipar conversas ajuda.',
    pressao: 'Com prazo ou cobrança, você tende a se recolher, seguir o plano e guardar o incômodo.', motiva: 'Segurança, harmonia no time e uma liderança próxima.',
    decide: 'Com cautela, pensando no impacto nas pessoas.', ambiente: 'Lugares estáveis, com relação de confiança e mudança bem explicada.',
    entrevista: 'Você tende a dividir o mérito com o time. Na entrevista, fale em primeira pessoa: o que você fez, como fez e o que mudou.', feedback: 'Feedback em conversa tranquila, com exemplo concreto e tempo pra assimilar.'
  },
  C: {
    resumo: 'Você tende a cuidar da qualidade, do método e dos detalhes. Decide com base em dados e gosta de processo claro.',
    apoio: 'Também aparece uma boa dose de método: você organiza o trabalho e confere antes de entregar.',
    fortes: ['Precisão', 'Organização', 'Análise crítica'], cuidado: 'Em excesso, pode virar perfeccionismo e atrasar decisões. Defina antes o que já é bom o bastante.',
    pressao: 'Com prazo ou cobrança, você tende a se fechar, revisar tudo e ficar mais exigente.', motiva: 'Qualidade, domínio técnico, regra clara e tempo pra fazer bem feito.',
    decide: 'Depois de comparar dados e alternativas.', ambiente: 'Lugares organizados, com padrão definido e critério justo.',
    entrevista: 'Cuidado com resposta longa e técnica demais. Comece pelo resultado e só depois explique o método.', feedback: 'Feedback com fato, critério e exemplo.'
  }
};

function textosDisc(r) {
  const F = ['D', 'I', 'S', 'C'], maior = o => F.slice().sort((a, b) => o[b] - o[a])[0];
  const p = TEXTO_DISC[r.primario], s = TEXTO_DISC[r.secundario];
  return {
    resumo: p.resumo + (r.natural[r.secundario] >= 25 ? ' ' + s.apoio : ''), fortes: p.fortes.concat(s.fortes.slice(0, 2)), cuidado: p.cuidado, decide: p.decide, ambiente: p.ambiente, entrevista: p.entrevista, feedback: p.feedback,
    pressao: TEXTO_DISC[maior(r.pressao)].pressao, motiva: TEXTO_DISC[maior(r.motivadores)].motiva
  };
}

/* ---------- Roda da carreira ---------- */
/* Adaptação da Roda da Vida pro contexto profissional: dez áreas, quatro frases em cada uma, direção e PDI. */

const RODA = [
  { k: 'proposito', n: 'Propósito e direção', frases: ['Sei dizer em uma frase o que quero pra minha carreira.', 'Meu trabalho combina com o que é importante pra mim.', 'Consigo dizer não ao que não me leva pra onde quero ir.', 'Tenho um objetivo profissional pros próximos 12 meses.'],
    objetivo: 'Ter um objetivo profissional claro, que caiba em uma frase e guie as escolhas.', indicador: 'Objetivo escrito e usado pra decidir pelo menos três coisas.',
    acoes: [['Escreva em uma frase o cargo, o tipo de empresa e o prazo que você quer.', 'Liste cinco momentos em que você gostou do seu trabalho e o que eles têm em comum.'], ['Converse com duas pessoas que já fazem o que você quer fazer.', 'Escreva três critérios que uma vaga precisa ter pra valer a pena.'], ['Revise seu objetivo com o que aprendeu e ajuste a rota na mentoria.', 'Diga não a uma coisa que não combina com o objetivo.']] },
  { k: 'realizacao', n: 'Trabalho e realização', frases: ['Sinto orgulho do que entrego no trabalho.', 'Meu dia a dia usa o que faço de melhor.', 'Sei quais foram meus resultados mais importantes.', 'Meu trabalho, hoje, me desafia na medida certa.'],
    objetivo: 'Reconhecer suas entregas e levar mais do que você faz bem pro dia a dia.', indicador: 'Dez resultados registrados, pelo menos cinco com número.',
    acoes: [['Abra um diário de resultados e registre uma entrega por semana.', 'Liste dez resultados da sua trajetória, com número sempre que der.'], ['Escolha três resultados e escreva cada um no formato STAR.', 'Troque ou renegocie uma tarefa que consome tempo e não usa seus pontos fortes.'], ['Leve seus resultados pro currículo e pro LinkedIn.', 'Peça um projeto que use o que você faz de melhor.']] },
  { k: 'desenvolvimento', n: 'Desenvolvimento e aprendizado', frases: ['Aprendi algo útil pro meu trabalho nos últimos três meses.', 'Sei quais competências preciso desenvolver agora.', 'Reservo um tempo na semana pra aprender.', 'Peço e uso feedback pra melhorar.'],
    objetivo: 'Fechar a principal lacuna que separa você do próximo cargo.', indicador: 'Um curso ou projeto concluído e aplicado em algo real.',
    acoes: [['Compare cinco vagas do seu alvo e marque o que se repete e você ainda não mostra.', 'Peça feedback a duas pessoas: o que eu faço bem e o que eu deveria melhorar?'], ['Escolha uma competência só e comece um curso curto ou projeto prático.', 'Reserve um horário fixo na semana pra estudar.'], ['Aplique o que aprendeu em um projeto e registre o resultado.', 'Inclua a competência no perfil, com um exemplo de uso.']] },
  { k: 'financas', n: 'Finanças', frases: ['Sei quanto preciso ganhar por mês pra viver com tranquilidade.', 'Tenho uma reserva pra alguns meses.', 'Conheço a faixa salarial do cargo que quero.', 'Sinto segurança pra negociar salário.'],
    objetivo: 'Decidir sobre carreira sabendo seus números, sem aceitar qualquer proposta por aperto.', indicador: 'Piso, alvo e argumento de negociação definidos.',
    acoes: [['Anote seus gastos fixos e defina seu piso salarial.', 'Pesquise a faixa do seu cargo-alvo em três fontes.'], ['Defina sua âncora: piso, alvo e argumento.', 'Combine um valor possível pra guardar todo mês, mesmo que pequeno.'], ['Treine em voz alta a resposta sobre pretensão salarial.', 'Compare propostas pelo pacote completo, com benefícios e deslocamento.']] },
  { k: 'rede', n: 'Rede profissional', frases: ['Tenho pessoas com quem posso falar sobre carreira.', 'Mantenho contato com quem trabalhou comigo.', 'Conheço gente nas empresas ou áreas que me interessam.', 'Peço ajuda ou indicação sem travar.'],
    objetivo: 'Estar na lembrança de quem pode abrir portas na área que você quer.', indicador: 'Dez conversas feitas e pelo menos duas indicações pedidas.',
    acoes: [['Liste vinte pessoas que já trabalharam com você e retome contato com cinco.', 'Envie cinco convites por semana pra pessoas da área-alvo, com mensagem curta.'], ['Marque duas conversas de 20 minutos com quem trabalha onde você quer estar.', 'Comente em três publicações da área por semana.'], ['Peça uma indicação pra uma vaga específica.', 'Agradeça e conte o desfecho pra quem ajudou você.']] },
  { k: 'visibilidade', n: 'Visibilidade e posicionamento', frases: ['Meu LinkedIn mostra o que entrego de verdade.', 'Meu currículo está atualizado e focado no cargo que quero.', 'Sei me apresentar em um minuto.', 'As pessoas certas sabem no que eu sou referência.'],
    objetivo: 'Fazer seu perfil contar o que você entrega pra quem recruta.', indicador: 'Perfil completo e mais visitas ou mensagens de quem recruta no mês.',
    acoes: [['Ajuste título, foto e a seção Sobre do LinkedIn.', 'Atualize o currículo com foco em um cargo só.'], ['Reescreva as experiências com resultado, não só com tarefa.', 'Grave sua apresentação de um minuto e assista uma vez.'], ['Publique um texto curto sobre algo que você resolveu no trabalho.', 'Peça duas recomendações no LinkedIn a quem trabalhou com você.']] },
  { k: 'saude', n: 'Saúde e energia', frases: ['Tenho dormido o suficiente pra ter um bom dia.', 'Termino a semana com alguma energia.', 'Cuido do corpo com alguma regularidade.', 'Consigo lidar com a pressão do dia a dia.'],
    objetivo: 'Recuperar energia pra sustentar os próximos passos.', indicador: 'Três semanas seguidas com sua rotina mínima cumprida.',
    acoes: [['Escolha um horário fixo pra dormir na maior parte dos dias.', 'Marque uma pausa por dia sem tela.'], ['Encaixe um movimento de que você goste, duas vezes por semana.', 'Se o cansaço ou a angústia persistirem, procure atendimento de saúde.'], ['Revise o que mais drena sua energia e corte ou reduza uma coisa.', 'Organize a busca de vagas em blocos curtos, com dia de descanso.']] },
  { k: 'equilibrio', n: 'Equilíbrio e vida pessoal', frases: ['Tenho tempo pra pessoas importantes pra mim.', 'Consigo me desligar do trabalho no fim do dia.', 'Faço algo que gosto toda semana.', 'Minha rotina cabe na minha vida.'],
    objetivo: 'Ter uma rotina de carreira que caiba na sua vida.', indicador: 'Quatro semanas com limite de horário respeitado na maior parte dos dias.',
    acoes: [['Defina o horário em que o trabalho e a busca de vagas terminam.', 'Reserve na agenda um momento da semana pra algo que você gosta.'], ['Converse em casa sobre seu objetivo e o apoio de que precisa.', 'Junte tarefas parecidas em um mesmo bloco do dia.'], ['Defina o que você não aceita na próxima vaga: distância, escala ou modelo.', 'Reveja a rotina e mantenha só o que funcionou.']] },
  { k: 'confianca', n: 'Autoconfiança', frases: ['Falo das minhas conquistas sem diminuir o que fiz.', 'Eu me candidato mesmo sem cumprir todos os requisitos.', 'Lido bem com um não em processo seletivo.', 'Acredito que tenho o que oferecer ao mercado.'],
    objetivo: 'Falar do seu valor com segurança e exemplos reais.', indicador: 'Cinco histórias prontas e uma simulação de entrevista feita.',
    acoes: [['Peça a três pessoas que digam o que você faz bem. Guarde as respostas.', 'Escreva cinco conquistas, inclusive as que parecem pequenas.'], ['Treine três perguntas de entrevista em voz alta.', 'Candidate-se a uma vaga em que você cumpre cerca de 70% dos requisitos.'], ['Faça uma simulação completa de entrevista na mentoria.', 'Depois de cada processo, anote o que funcionou e o que vai ajustar.']] },
  { k: 'ambiente', n: 'Ambiente e apoio', frases: ['Convivo com pessoas que me apoiam.', 'Tenho um lugar adequado pra trabalhar ou estudar.', 'No trabalho, posso ser quem eu sou.', 'Tenho liderança, mentoria ou referência que me ajuda a crescer.'],
    objetivo: 'Se cercar de gente e de condições que ajudam você a crescer.', indicador: 'Uma rede de apoio com três nomes e contato combinado.',
    acoes: [['Escolha três pessoas de apoio e conte seu objetivo pra elas.', 'Organize um canto fixo pra estudar e se candidatar.'], ['Entre em uma comunidade ou grupo da sua área.', 'Liste o que o próximo ambiente de trabalho precisa ter pra você ficar bem.'], ['Pesquise a cultura das empresas-alvo e converse com quem trabalha lá.', 'Leve pra mentoria uma situação de ambiente que está pesando.']] }
];

const CAMINHOS = {
  recolocacao: { n: 'Recolocação', frases: ['Preciso de um novo trabalho nos próximos meses.', 'Meu foco agora é encontrar uma vaga melhor do que a situação atual.'], areas: ['visibilidade', 'rede', 'confianca'],
    texto: 'Seu momento pede foco em conseguir uma nova posição. Primeiro a vitrine, depois volume com critério e conversa com gente da área.', passo: 'Escolha um cargo-alvo principal e um paralelo. Tudo no perfil e no currículo conversa com esses dois.',
    acoes: ['Defina quantas candidaturas por semana cabem na sua rotina e acompanhe no bloco Vagas.', 'Pra cada vaga boa, fale também com uma pessoa da empresa.', 'Treine a resposta sobre a saída do último trabalho.'], perguntas: ['Que vaga eu aceitaria amanhã? E qual eu não aceito?', 'Quem pode me indicar em cada empresa da minha lista?'] },
  crescer: { n: 'Crescer onde você está', frases: ['Vejo espaço pra crescer na empresa em que estou.', 'Quero mais responsabilidade ou uma promoção onde já trabalho.'], areas: ['realizacao', 'visibilidade', 'desenvolvimento'],
    texto: 'Há espaço pra avançar sem trocar de empresa. O caminho é mostrar resultado, combinar critérios e pedir o próximo passo com clareza.', passo: 'Marque uma conversa com a liderança pra entender o que falta pro próximo nível.',
    acoes: ['Leve pra essa conversa três resultados com número.', 'Combine critérios e uma data pra revisar.', 'Assuma uma entrega que já seja do próximo nível.'], perguntas: ['O que a pessoa no próximo cargo faz que eu ainda não faço?', 'Quem decide minha promoção sabe o que eu entrego?'] },
  transicao: { n: 'Transição de área', frases: ['Sinto que minha área atual não combina mais comigo.', 'Tenho vontade de trabalhar em outra área, mesmo que precise recomeçar em parte.'], areas: ['proposito', 'desenvolvimento', 'rede'],
    texto: 'Os sinais apontam pra mudança de área. Vale testar antes de saltar: conversar, experimentar e traduzir o que você já sabe pro novo contexto.', passo: 'Escolha uma área pra investigar por 30 dias, com conversas e um projeto pequeno.',
    acoes: ['Liste suas competências que servem na nova área, com um exemplo de cada.', 'Converse com três pessoas que fizeram uma mudança parecida.', 'Faça um projeto, curso prático ou trabalho voluntário pra ter o que mostrar.'], perguntas: ['O que eu quero levar da área atual e o que quero deixar?', 'Quanto tempo e dinheiro eu tenho pra essa mudança?'] },
  lideranca: { n: 'Liderança', frases: ['Gosto de orientar pessoas e tomar decisões pelo time.', 'No próximo passo, quero liderar ou liderar um time maior.'], areas: ['confianca', 'desenvolvimento', 'realizacao'],
    texto: 'Você mostra vontade de cuidar de gente e de decidir. O próximo passo é juntar provas de liderança, mesmo sem o cargo.', passo: 'Escolha uma situação do trabalho atual pra liderar: um projeto, uma rotina ou o apoio a alguém que chegou.',
    acoes: ['Escreva três histórias STAR sobre orientar pessoas, resolver conflito e decidir.', 'Peça feedback sobre seu jeito de conduzir pessoas.', 'Estude delegação e conversa de feedback e aplique uma vez.'], perguntas: ['Por que eu quero liderar?', 'Que resultado veio de outras pessoas com a minha ajuda?'] },
  base: { n: 'Reorganizar a base', frases: ['Antes de mudar de trabalho, preciso organizar minha rotina, minha energia ou meu dinheiro.', 'Hoje me falta fôlego pra pensar na carreira.'], areas: ['saude', 'financas', 'equilibrio'],
    texto: 'Antes de acelerar, vale firmar o chão. Com energia, rotina e números organizados, as decisões de carreira ficam melhores.', passo: 'Escolha uma coisa só pra organizar nas próximas duas semanas.',
    acoes: ['Monte uma semana realista, com descanso incluído.', 'Combine na mentoria um ritmo menor de tarefas.', 'Procure apoio profissional se o cansaço ou a angústia não passarem.'], perguntas: ['O que hoje mais consome minha energia?', 'O que eu posso adiar sem prejuízo?'] }
};

const MOMENTOS = { buscando: 'Estou buscando trabalho', saindo: 'Estou trabalhando e quero sair', ficando: 'Estou trabalhando e quero crescer onde estou', autonomo: 'Trabalho por conta própria', comecando: 'Estou começando a carreira', pausa: 'Estou voltando de uma pausa' };
const HORAS = { pouco: 'Até 2 horas', medio: 'De 3 a 5 horas', muito: '6 horas ou mais' };

function perguntasRoda() {
  return {
    areas: RODA.map(a => ({ k: a.k, n: a.n, frases: a.frases })),
    direcao: [0, 1].reduce((l, i) => l.concat(Object.keys(CAMINHOS).map(k => ({ id: k + i, t: CAMINHOS[k].frases[i] }))), []),
    momentos: MOMENTOS, horas: HORAS
  };
}

function calcularRoda(r) {
  const nota = v => { const n = Number(v); if (!Number.isInteger(n) || n < 0 || n > 4) throw falha('RESPOSTAS', 'Ficou alguma frase sem resposta.'); return n * 2.5; };
  const areas = r.areas || {}, dir = r.direcao || {};
  const notas = {};
  RODA.forEach(a => { const v = areas[a.k] || []; if (v.length !== a.frases.length) throw falha('RESPOSTAS', 'Ficou alguma frase sem resposta em "' + a.n + '".'); notas[a.k] = Math.round(v.reduce((s, x) => s + nota(x), 0) / v.length * 10) / 10; });
  if (!Object.prototype.hasOwnProperty.call(MOMENTOS, r.momento) || !Object.prototype.hasOwnProperty.call(HORAS, r.horas)) throw falha('RESPOSTAS', 'Conte seu momento e o tempo que você tem por semana.');
  const prioridades = (Array.isArray(r.prioridades) ? r.prioridades : []).filter((k, i, l) => k in notas && l.indexOf(k) === i).slice(0, 3);

  const pontos = {};
  Object.keys(CAMINHOS).forEach(k => { pontos[k] = (nota(dir[k + 0]) + nota(dir[k + 1])) / 2; });
  const ajuste = { buscando: { recolocacao: 2.5 }, saindo: { recolocacao: 1.5, transicao: .5 }, ficando: { crescer: 2 }, autonomo: {}, comecando: { recolocacao: 1 }, pausa: { recolocacao: 1.5 } }[r.momento];
  Object.keys(ajuste).forEach(k => { pontos[k] += ajuste[k]; });
  if ((notas.saude + notas.equilibrio + notas.financas) / 3 < 4) pontos.base += 1.5;
  if (notas.proposito < 4 && notas.realizacao < 4) pontos.transicao += 1;
  if (r.momento === 'buscando' || r.momento === 'pausa') pontos.crescer -= 4;
  const ordem = Object.keys(pontos).sort((a, b) => pontos[b] - pontos[a]);
  const principal = ordem[0], apoio = pontos[ordem[1]] >= 5 && pontos[principal] - pontos[ordem[1]] <= 3 ? ordem[1] : '';

  const urgencia = k => (10 - notas[k]) + (prioridades.indexOf(k) >= 0 ? 3 : 0) + (CAMINHOS[principal].areas.indexOf(k) >= 0 ? 1.5 : 0);
  const foco = RODA.map(a => a.k).sort((a, b) => urgencia(b) - urgencia(a)).slice(0, 3);
  const quantas = r.horas === 'pouco' ? 1 : 2;
  const pdi = foco.map((k, i) => {
    const a = RODA.filter(x => x.k === k)[0];
    return { area: k, nome: a.n, nota: notas[k], meta: Math.min(10, Math.round((notas[k] + (notas[k] < 5 ? 3 : 2)) * 2) / 2), prioridade: i === 0 ? 'Alta' : i === 1 ? 'Média' : 'Em seguida', objetivo: a.objetivo, indicador: a.indicador,
      porque: prioridades.indexOf(k) >= 0 ? 'Você escolheu esta área como prioridade.' : CAMINHOS[principal].areas.indexOf(k) >= 0 ? 'Pesa bastante na direção que apareceu nas suas respostas.' : 'É uma das áreas com mais espaço pra crescer.',
      acoes: a.acoes.map((f, n) => ({ fase: (n + 1) * 30, itens: f.slice(0, quantas).map((t, j) => ({ id: k + n + j, t: t })) })) };
  });
  const c = CAMINHOS[principal];
  const media = Math.round(RODA.reduce((s, a) => s + notas[a.k], 0) / RODA.length * 10) / 10;
  return {
    versao: 'R1', momento: MOMENTOS[r.momento], horas: HORAS[r.horas], sonho: limpo(r.sonho, 1500), prioridades: prioridades, media: media,
    areas: RODA.map(a => ({ k: a.k, n: a.n, v: notas[a.k] })),
    fortes: RODA.slice().sort((a, b) => notas[b.k] - notas[a.k]).slice(0, 3).filter(a => notas[a.k] >= 5).map(a => a.n),
    direcao: { k: principal, n: c.n, texto: c.texto, passo: c.passo, acoes: c.acoes.map((t, i) => ({ id: 'd' + principal + i, t: t })), perguntas: c.perguntas, apoio: apoio ? { k: apoio, n: CAMINHOS[apoio].n, texto: CAMINHOS[apoio].texto } : null,
      pontos: ordem.map(k => ({ n: CAMINHOS[k].n, v: Math.max(0, Math.min(10, Math.round(pontos[k] * 10) / 10)) })) },
    pdi: pdi, cuidado: notas.saude <= 3
  };
}
