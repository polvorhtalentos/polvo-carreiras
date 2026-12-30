/*
 * Imita os serviços do Google Apps Script que servidor/Codigo.js usa.
 * Serve ao modo demonstração (dados em localStorage) e aos testes (dados na memória).
 */
(function (g) {
  'use strict';
  const CHAVE = 'polvo_mentoria_demo_v1';
  let banco = { abas: {}, props: {}, cache: {} };

  function carregar() { try { const s = g.localStorage && g.localStorage.getItem(CHAVE); if (s) { banco = JSON.parse(s); return true; } } catch (e) { /* sem armazenamento */ } return false; }
  let agendado = null;
  function salvar() {
    if (agendado || !g.document) return;
    agendado = setTimeout(() => { agendado = null; try { g.localStorage.setItem(CHAVE, JSON.stringify(banco)); } catch (e) { /* cheio ou bloqueado */ } }, 50);
  }
  function limpar() { banco = { abas: {}, props: {}, cache: {} }; try { g.localStorage.removeItem(CHAVE); } catch (e) { /* idem */ } }

  /* A planilha engole o apóstrofo inicial e converte datas e fórmulas quando ele não existe. */
  function comoPlanilha(v) {
    if (typeof v !== 'string') return v;
    if (v.charAt(0) === "'") return v.slice(1);
    if (/^[=+]/.test(v)) return '#ERRO!';
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return { __data: v };
    return v;
  }
  const sair = v => (v && v.__data ? new Date(v.__data + 'T12:00:00-03:00') : v);

  function Aba(nome) {
    const l = () => banco.abas[nome];
    const largura = () => l().reduce((m, r) => Math.max(m, r.length), 1);
    return {
      getName: () => nome, setFrozenRows() {}, getMaxRows: () => 100000, insertRowsAfter() {},
      getLastRow: () => l().length,
      getDataRange: () => ({ getValues: () => { const w = largura(); return l().map(r => Array.from({ length: w }, (_, i) => (r[i] === undefined ? '' : sair(r[i])))); } }),
      getRange: (li, co, nl, nc) => ({
        setValues(m) {
          if (m.length !== nl || m.some(r => r.length !== nc)) throw new Error('Tamanho do intervalo não confere.');
          m.forEach((r, i) => { while (l().length < li + i) l().push([]); r.forEach((v, j) => { if (typeof v === 'string' && v.length > 50001) throw new Error('Célula com mais de 50 mil caracteres.'); l()[li + i - 1][co + j - 1] = comoPlanilha(v); }); });
          salvar();
        }
      }),
      deleteRow(n) { l().splice(n - 1, 1); salvar(); }
    };
  }

  g.SpreadsheetApp = {
    getActiveSpreadsheet: () => ({ getSheetByName: n => (banco.abas[n] ? Aba(n) : null), insertSheet: n => { banco.abas[n] = [[]]; return Aba(n); } }),
    flush() {}
  };
  g.PropertiesService = { getScriptProperties: () => ({ getProperty: k => (k in banco.props ? banco.props[k] : null), setProperty(k, v) { banco.props[k] = String(v); salvar(); }, setProperties(o) { Object.keys(o).forEach(k => { banco.props[k] = String(o[k]); }); salvar(); } }) };
  g.CacheService = { getScriptCache: () => ({ get: k => { const c = banco.cache[k]; return c && c.ate > Date.now() ? c.v : null; }, put(k, v, s) { banco.cache[k] = { v, ate: Date.now() + s * 1000 }; }, remove(k) { delete banco.cache[k]; } }) };
  g.LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) };
  g.Session = { getEffectiveUser: () => ({ getEmail: () => 'demo@exemplo.com' }) };
  g.MailApp = { enviados: [], sendEmail(m) { this.enviados.push(m); } };
  g.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ texto: t, setMimeType() { return this; } }) };

  function bytesSha256(texto) {
    const m = new TextEncoder().encode(texto), K = [], H = [];
    const frac = x => ((x - Math.floor(x)) * 4294967296) | 0;
    for (let n = 2; K.length < 64; n++) { let primo = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { primo = false; break; } if (primo) { if (H.length < 8) H.push(frac(Math.sqrt(n))); K.push(frac(Math.cbrt(n))); } }
    const tam = ((m.length + 9 + 63) >> 6) << 6, b = new Uint8Array(tam); b.set(m); b[m.length] = 128;
    const dv = new DataView(b.buffer); dv.setUint32(tam - 4, m.length * 8);
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < tam; o += 64) {
      const w = []; for (let i = 0; i < 64; i++) w[i] = i < 16 ? dv.getInt32(o + i * 4) : (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
      let [a, c, d, e, f, h, i2, j] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (j + (r(f, 6) ^ r(f, 11) ^ r(f, 25)) + ((f & h) ^ (~f & i2)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
        j = i2; i2 = h; h = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0;
      }
      [a, c, d, e, f, h, i2, j].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
    }
    const s = []; H.forEach(v => { for (let i = 24; i >= 0; i -= 8) { const x = (v >>> i) & 255; s.push(x > 127 ? x - 256 : x); } }); return s;
  }
  function uuid() { const b = g.crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = Array.from(b, x => ('0' + x.toString(16)).slice(-2)).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); }

  g.Utilities = {
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (_, t) => bytesSha256(t), getUuid: uuid,
    formatDate: (d, fuso) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  };
  g.Simulador = { carregar, limpar, bytesSha256, banco: () => banco };
})(typeof window !== 'undefined' ? window : globalThis);
