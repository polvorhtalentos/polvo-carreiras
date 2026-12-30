/* Gráficos em SVG, nas cores da marca. Todo valor também aparece em texto. */
(function () {
  'use strict';
  const esc = P.esc, pol = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)].map(n => n.toFixed(1)).join(' ');
  const n1 = v => String(v).replace('.', ',');

  P.medidor = (v, legenda) => {
    const c = Math.PI * 90, x = Math.max(0, Math.min(100, Number(v) || 0));
    return `<svg viewBox="0 0 220 128" role="img" aria-label="${esc(legenda)}: ${x}%" style="width:100%;max-width:280px;display:block"><path d="M20 112A90 90 0 0 1 200 112" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="20"/><path d="M20 112A90 90 0 0 1 200 112" fill="none" stroke="#00B8A0" stroke-width="20" stroke-dasharray="${(c * x / 100).toFixed(1)} 400"/><text x="110" y="110" text-anchor="middle" font-family="Montserrat" font-weight="500" font-size="42" letter-spacing="-1.5" fill="currentColor">${x}%</text></svg>`;
  };

  function quebra(t, max) { const l = ['']; String(t).split(' ').forEach(p => { if ((l[l.length - 1] + ' ' + p).trim().length > max && l[l.length - 1]) l.push(p); else l[l.length - 1] = (l[l.length - 1] + ' ' + p).trim(); }); return l.slice(0, 3); }
  function rotulo(cx, cy, r, a, t, v) {
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), co = Math.cos(a), l = quebra(t, 15).concat(v ? [v] : []), anc = Math.abs(co) < .25 ? 'middle' : co > 0 ? 'start' : 'end';
    const dy = Math.sin(a) < -.6 ? -(l.length - 1) * 14 : Math.sin(a) > .6 ? 10 : -(l.length - 1) * 7 + 4;
    return `<text x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${anc}" font-family="Nunito" font-weight="600" font-size="13.5" fill="currentColor">${l.map((s, i) => `<tspan x="${x.toFixed(1)}" dy="${i ? 15 : 0}"${v && i === l.length - 1 ? ' font-weight="800"' : ''}>${esc(s)}</tspan>`).join('')}</text>`;
  }

  /* eixos: [{nome, hoje, alvo}] de 0 a 10 */
  P.radar = eixos => {
    const n = eixos.length; if (n < 3) return ''; const W = 440, H = 350, cx = 220, cy = 175, R = 112, ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
    const pts = k => eixos.map((e, i) => pol(cx, cy, R * Math.max(0, Math.min(10, Number(e[k]) || 0)) / 10, ang(i)).replace(' ', ',')).join(' ');
    let s = [2.5, 5, 7.5, 10].map(v => `<polygon points="${eixos.map((_, i) => pol(cx, cy, R * v / 10, ang(i)).replace(' ', ',')).join(' ')}" fill="none" stroke="currentColor" stroke-opacity=".18"/>`).join('');
    s += eixos.map((e, i) => rotulo(cx, cy, R + 14, ang(i), e.nome)).join('');
    s += `<polygon points="${pts('alvo')}" fill="none" stroke="#1D1B22" stroke-width="2" stroke-dasharray="5 5"/><polygon points="${pts('hoje')}" fill="#7D70B0" fill-opacity=".55" stroke="#7D70B0" stroke-width="2.5"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Radar: ${esc(eixos.map(e => `${e.nome} hoje ${e.hoje}, alvo ${e.alvo}`).join('; '))}" style="width:100%">${s}</svg><div class="fila peq" style="justify-content:center"><span class="fila" style="gap:6px"><i style="width:14px;height:14px;border-radius:4px;background:#7D70B0"></i>Hoje</span><span class="fila" style="gap:6px"><i style="width:18px;border-top:2px dashed"></i>O que o alvo pede</span></div><div class="so-m">${eixos.map(e => `<div class="lb" style="grid-template-columns:minmax(0,1fr) auto"><span>${esc(e.nome)}</span><b class="num">${n1(e.hoje)} hoje, alvo ${n1(e.alvo)}</b></div>`).join('')}</div>`;
  };

  /* areas: [{n, v}] de 0 a 10. destaque: nomes em turquesa */
  P.roda = (areas, destaque) => {
    const n = areas.length, W = 480, cx = 240, cy = 180, R = 112, passo = 2 * Math.PI / n;
    let s = [2.5, 5, 7.5, 10].map(v => `<circle cx="${cx}" cy="${cy}" r="${R * v / 10}" fill="none" stroke="currentColor" stroke-opacity=".18"/>`).join('');
    areas.forEach((a, i) => {
      const a0 = -Math.PI / 2 + i * passo + .02, a1 = a0 + passo - .04, m = (a0 + a1) / 2, r = Math.max(4, R * a.v / 10), d = destaque && destaque.indexOf(a.n) >= 0;
      s += `<path d="M${cx} ${cy}L${pol(cx, cy, r, a0)}A${r} ${r} 0 0 1 ${pol(cx, cy, r, a1)}Z" fill="${d ? '#00B8A0' : '#7D70B0'}"/>` + rotulo(cx, cy, R + 12, m, a.n, n1(a.v));
    });
    return `<svg viewBox="0 0 ${W} 370" role="img" aria-label="Roda: ${esc(areas.map(a => `${a.n} ${n1(a.v)}`).join('; '))}" style="width:100%">${s}</svg><div class="so-m">${areas.map(a => `<div class="lb"><span>${esc(a.n)}</span><b class="num">${n1(a.v)}</b>${P.barra(a.v * 10, destaque && destaque.indexOf(a.n) >= 0 ? 't' : '')}</div>`).join('')}</div>`;
  };

  /* itens: [{l, v, t}] v em % da barra */
  P.barras = (itens, op) => itens.map(i => `<div class="lb"><span>${esc(i.l)}</span><b class="num">${esc(i.t)}</b>${P.barra(i.v, i.d || (op && op.t) ? 't' : '')}</div>`).join('');
  P.n1 = n1;
})();
