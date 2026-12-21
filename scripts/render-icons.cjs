// 用八芒星图标渲染 @capacitor/assets 需要的源图（1024 图标 / 前景 / 背景 / 启动图）
const { chromium } = require('playwright'); const path = require('path');
const out = path.resolve(__dirname, '..', 'assets');
const star = `<circle cx="256" cy="256" r="130" fill="#20242c"/><path d="M256 116v280M116 256h280M158 158l196 196M354 158L158 354" stroke="#9182ff" stroke-width="24" stroke-linecap="round"/><circle cx="256" cy="256" r="31" fill="#d9dce3"/>`;
const svg = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">${bg || ''}${body}</svg>`;
const full = svg(star, `<rect width="512" height="512" fill="#111318"/><rect x="44" y="44" width="424" height="424" rx="88" fill="#181b21" stroke="#303641" stroke-width="10"/>`);
const fg = svg(`<g transform="translate(256 256) scale(.92) translate(-256 -256)">${star}</g>`);
const bg = svg('', `<rect width="512" height="512" fill="#14161c"/>`);
const splash = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2732 2732" width="100%" height="100%"><rect width="2732" height="2732" fill="#111318"/><g transform="translate(1366 1366) scale(1.6) translate(-256 -256)">${star}</g></svg>`;
(async () => {
  const b = await chromium.launch();
  const shot = async (name, markup, size, transparent) => {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
    await p.screenshot({ path: path.join(out, name), omitBackground: !!transparent }); await p.close();
  };
  await shot('icon-only.png', full, 1024);
  await shot('icon-foreground.png', fg, 1024, true);
  await shot('icon-background.png', bg, 1024);
  await shot('splash.png', splash, 2732);
  await shot('splash-dark.png', splash, 2732);
  await b.close(); console.log('ok');
})();
