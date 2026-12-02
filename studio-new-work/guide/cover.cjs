const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const fs = require('fs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const png = fs.readFileSync(`${__dirname}/build/p1.png`).toString('base64');
  const data = await page.evaluate(async (src) => {
    const img = new Image(); img.src = `data:image/png;base64,${src}`; await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 906 });
    canvas.getContext('2d').drawImage(img, 0, 0, 640, 906);
    return canvas.toDataURL('image/webp', 0.86);
  }, png);
  fs.writeFileSync(process.argv[2], Buffer.from(data.split(',')[1], 'base64'));
  await browser.close();
})();
