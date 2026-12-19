// Carrossel de depoimentos (6 recomendações) · PNG 1080×1350 + PDF, nas assinaturas bruno e polvo
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  for (const a of ['bruno', 'polvo']) {
    const dir = path.join(__dirname, 'out', 'v6-' + a); fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < 8; i++) {
      await p.goto('file://' + path.join(__dirname, 'card-v6.html') + `?f=li&i=${i}&a=${a}`);
      await p.waitForFunction(() => window.__ready); await p.waitForLoadState('networkidle');
      if (!(await p.evaluate(() => window.__ok))) console.log('OVERFLOW', a, i);
      await p.screenshot({ path: path.join(dir, `depoimentos-${String(i + 1).padStart(2, '0')}.png`) });
    }
  }
  await b.close();
})();
