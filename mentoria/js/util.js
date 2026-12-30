/* Base compartilhada: textos, datas, avisos, janelas e cópia. */
window.P = window.P || {};
(function () {
  'use strict';
  const MINI = {
    copiar: '<rect x="7" y="7" width="12" height="13" rx="3"/><path d="M4 15V6a3 3 0 0 1 3-3h7"/>', x: '<path d="M5 5l14 14M19 5L5 19"/>', mais: '<path d="M12 4v16M4 12h16"/>', sair: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    editar: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', cima: '<path d="M6 14l6-6 6 6"/>', baixo: '<path d="M6 10l6 6 6-6"/>', volta: '<path d="M14 5l-7 7 7 7"/>', baixar: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>', filtro: '<path d="M4 6h16M7 12h10M10 18h4"/>', agenda: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>'
  };
  P.esc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = P.esc;
  P.ic = (n, c) => `<svg class="ic ${c || ''}" viewBox="0 0 104 104" aria-hidden="true">${P.ICONES[n] || ''}</svg>`;
  P.mi = n => `<svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MINI[n] || ''}</svg>`;
  P.url = u => (/^https?:\/\//i.test(u || '') ? u : '');

  /* **negrito**, [texto](link) e [campo a preencher] */
  P.rico = t => esc(t).replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]\n<]{1,120})\]/g, '<span class="falta">$1</span>').replace(/\n/g, '<br>');
  P.par = (t, c) => (t ? `<p${c ? ` class="${c}"` : ''}>${P.rico(t)}</p>` : '');

  const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  P.iso = d => { const x = d || new Date(); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); };
  P.hoje = () => P.iso();
  P.dia = v => (v ? (v.length > 10 ? P.iso(new Date(v)) : v) : '');
  P.data = v => { const d = P.dia(v); if (!d) return ''; const [a, m, x] = d.split('-').map(Number); return x + ' ' + M[m - 1] + (a !== new Date().getFullYear() ? ' ' + a : ''); };
  P.haDias = v => { const d = P.dia(v); if (!d) return null; return Math.round((new Date(P.hoje() + 'T12:00') - new Date(d + 'T12:00')) / 864e5); };
  P.menosDias = n => { const d = new Date(); d.setDate(d.getDate() - n); return P.iso(d); };
  P.faz = v => { const n = P.haDias(v); return n === null ? '' : n < 0 ? P.data(v) : n === 0 ? 'hoje' : n === 1 ? 'ontem' : n < 31 ? `há ${n} dias` : 'em ' + P.data(v); };
  P.pl = (n, um, muitos) => n + ' ' + (n === 1 ? um : muitos);
  P.nome1 = n => String(n || '').trim().split(/\s+/)[0] || '';
  P.simples = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  P.semana = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return P.iso(d); };
  P.id = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => ('0' + b.toString(16)).slice(-2)).join('');

  const memoria = {};
  P.guarda = {
    ler(k) { try { const v = localStorage.getItem(k); if (v !== null) return JSON.parse(v); } catch (e) { /* bloqueado */ } return k in memoria ? memoria[k] : null; },
    por(k, v) { memoria[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* fica na memória */ } },
    tirar(k) { delete memoria[k]; try { localStorage.removeItem(k); } catch (e) { /* idem */ } }
  };

  let relogio;
  P.toast = t => {
    let e = document.querySelector('.toast'); if (e) e.remove();
    e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t;
    (document.querySelector('dialog[open]') || document.body).appendChild(e); clearTimeout(relogio); relogio = setTimeout(() => e.remove(), 3600);
  };

  P.copiar = async (texto, aviso) => {
    let ok = false;
    try { await navigator.clipboard.writeText(texto); ok = true; } catch (e) {
      const t = document.createElement('textarea'); t.value = texto; t.style.cssText = 'position:fixed;top:0;opacity:0'; (document.querySelector('dialog[open]') || document.body).appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch (x) { ok = false; } t.remove();
    }
    P.toast(ok ? aviso || 'Copiado' : 'Não consegui copiar. Selecione o texto e copie manualmente.'); return ok;
  };
  P.baixar = (nome, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

  /* Uma janela por vez. O conteúdo é refeito por função, então P.refazer() atualiza sem fechar. */
  let janela = null;
  P.abrir = (titulo, corpo, op) => {
    P.fechar(); const o = op || {}, d = document.createElement('dialog'); if (o.largo) d.className = 'largo'; d.setAttribute('aria-label', titulo);
    janela = { d, titulo, corpo, aoFechar: o.aoFechar }; pintar(); document.body.appendChild(d);
    d.addEventListener('close', () => { const j = janela; d.remove(); if (j && j.d === d) { janela = null; if (j.aoFechar) j.aoFechar(); } });
    d.addEventListener('mousedown', e => { if (e.target === d) d.close(); });
    d.showModal();
  };
  function pintar() { janela.d.innerHTML = `<div class="dlg"><div class="dlg-t"><h2>${esc(typeof janela.titulo === 'function' ? janela.titulo() : janela.titulo)}</h2><button class="redondo" data-a="fechar" aria-label="Fechar">${P.mi('x')}</button></div>${typeof janela.corpo === 'function' ? janela.corpo() : janela.corpo}</div>`; }
  P.refazer = () => { if (janela) { const y = janela.d.scrollTop; pintar(); janela.d.scrollTop = y; } };
  P.fechar = () => { if (janela) { const j = janela; janela = null; j.d.close(); j.d.remove(); if (j.aoFechar) j.aoFechar(); } };
  P.confirmar = (titulo, texto, botao, faz) => { P.abrir(titulo, `<p>${esc(texto)}</p><div class="fila"><button class="bt" data-a="confirma-sim">${esc(botao)}</button><button class="bt cla" data-a="fechar">Cancelar</button></div>`); P.acoes['confirma-sim'] = () => { P.fechar(); faz(); }; };

  /* Eventos: data-a no clique, data-m na mudança, data-i na digitação */
  P.acoes = { fechar: () => P.fechar() }; P.mudou = {}; P.digitou = {};
  const liga = (ev, attr, mapa) => document.addEventListener(ev, e => {
    const el = e.target.closest && e.target.closest(`[data-${attr}]`); if (!el || el.disabled) return;
    const f = mapa[el.dataset[attr]]; if (f) f(el, e);
  });
  liga('click', 'a', P.acoes); liga('change', 'm', P.mudou); liga('input', 'i', P.digitou);
  document.addEventListener('submit', e => { const f = P.acoes[e.target.dataset.envia]; if (f) { e.preventDefault(); f(e.target, e); } });
  P.abertos = {};
  document.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.d) P.abertos[e.target.dataset.d] = e.target.open; }, true);
  P.form = f => { const o = {}; new FormData(f).forEach((v, k) => { o[k] = String(v); }); return o; };

  P.campo = (rotulo, html, dica, classe) => `<label class="campo ${classe || ''}">${esc(rotulo)}${dica ? `<small>${esc(dica)}</small>` : ''}${html}</label>`;
  P.opcoes = (l, v) => l.map(o => { const [k, n] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}"${String(k) === String(v || '') ? ' selected' : ''}>${esc(n)}</option>`; }).join('');
  P.barra = (v, c) => `<div class="barra ${c || ''}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div>`;
  P.cab = (t, s) => `<header class="cab"><h1>${P.rico(t)}</h1>${s ? `<p class="suave">${P.rico(s)}</p>` : ''}</header>`;
})();
