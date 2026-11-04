'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const JSZip = require('jszip');

const script = path.join(__dirname, '../bilibili-screenshot.user.js');
const origin = 'https://www.bilibili.com';
const markup = `<!doctype html><html><head><meta charset="utf-8"><title>截图测试_哔哩哔哩_bilibili</title>
  <style>body{margin:0}.bpx-player-container{position:relative;width:640px;height:360px;background:black}
  .bpx-player-video-wrap video{width:640px;height:360px}.danmaku,.subtitle{position:absolute;inset:0;background:red;pointer-events:none}
  .bpx-player-control-bottom-left,.bpx-player-control-bottom-right{position:absolute;bottom:0;display:flex;color:white}
  .bpx-player-control-bottom-left{left:0}.bpx-player-control-bottom-right{right:0}</style></head><body>
  <div class="bpx-player-container"><div class="bpx-player-video-wrap"><video autoplay muted playsinline></video></div>
  <div class="danmaku">网页弹幕</div><div class="subtitle">网页字幕</div>
  <div class="bpx-player-control-bottom-left"><div class="bpx-player-ctrl-time">00:00 / 01:00</div></div>
  <div class="bpx-player-control-bottom-right"><div class="bpx-player-ctrl-quality">1080P</div></div></div>
  <input id="search"><button id="fullscreen">全屏</button></body></html>`;
let browser;

before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.BILIBILI_SCREENSHOT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  });
});
after(async () => { await browser?.close(); });

async function fixture(t) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  t.after(async () => { await context.close(); assert.deepEqual(errors, [], '不应有未处理的页面异常'); });
  await page.route(origin + '/**', route => route.fulfill({ contentType: 'text/html', body: markup }));
  await page.goto(origin + '/video/BV123/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#10a020'; ctx.fillRect(0, 0, 160, 90);
    const video = document.querySelector('video'); video.srcObject = canvas.captureStream(10); await video.play();
    document.querySelector('#fullscreen').addEventListener('click', () => document.querySelector('.bpx-player-container').requestFullscreen());
    window.clipboardData = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      write: async items => { window.clipboardData = await items[0].getType('image/png'); },
    } });
  });
  await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
  await page.addScriptTag({ path: script });
  return page;
}

async function take(page) {
  const count = await page.locator('.bss-item').count();
  await page.locator('.bss-trigger').click();
  await page.waitForFunction(count => document.querySelectorAll('.bss-item').length === count + 1, count);
}
const panel = page => page.locator('#bss-panel');

test('播放器按钮截取原尺寸视频帧，不包含网页弹幕和字幕；可复制和保存', async t => {
  const page = await fixture(t);
  assert.equal(await page.locator('.bpx-player-control-bottom-right > .bss-trigger + .bpx-player-ctrl-quality').count(), 1);
  await take(page);
  const info = await page.evaluate(async () => {
    const image = document.querySelector('.bss-item img'); const blob = await fetch(image.src).then(r => r.blob());
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d'); ctx.drawImage(bitmap, 0, 0);
    return { type: blob.type, width: bitmap.width, height: bitmap.height, pixel: Array.from(ctx.getImageData(40, 40, 1, 1).data), size: blob.size };
  });
  assert.equal(info.type, 'image/png'); assert.equal(info.width, 160); assert.equal(info.height, 90);
  assert(info.pixel[1] > 130 && info.pixel[0] < 40, '截图应显示绿色视频而不是红色网页覆盖层');
  const card = page.locator('.bss-item').first();
  await card.getByRole('button', { name: '复制' }).click();
  assert.equal(await card.getByRole('button', { name: '已复制' }).count(), 1);
  assert.equal(await page.evaluate(() => clipboardData.type), 'image/png');
  assert.equal(await page.evaluate(() => clipboardData.size), info.size);
  assert(await page.evaluate(async () => {
    const image = await fetch(document.querySelector('.bss-item img').src).then(r => r.arrayBuffer());
    const copied = await clipboardData.arrayBuffer();
    return new Uint8Array(image).every((byte, i) => byte === new Uint8Array(copied)[i]);
  }));
  const waiting = page.waitForEvent('download');
  await card.getByRole('button', { name: '保存' }).click();
  const download = await waiting;
  assert.match(download.suggestedFilename(), /^截图测试 @[0-9][0-9]-[0-9][0-9]-[0-9][0-9] [0-9]+-1[.]png$/);
  assert.deepEqual(fs.readFileSync(await download.path()).subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.equal(await page.locator('.bss-item').count(), 1, '保存后保留预览，方便重新操作');
  await card.getByRole('button', { name: '丢弃' }).click();
  assert(await panel(page).isHidden());
});

test('连续截图可打包 ZIP，中文文件名和图片内容完整', async t => {
  const page = await fixture(t); await page.evaluate(() => { Date.now = () => 1234; });
  await take(page);
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d'); const image = ctx.createImageData(1024, 1024);
    let seed = 1;
    for (let i = 0; i < image.data.length; i += 4) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      image.data[i] = seed & 255; image.data[i + 1] = (seed >>> 8) & 255; image.data[i + 2] = (seed >>> 16) & 255; image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    const video = document.querySelector('video'); video.srcObject = canvas.captureStream(10); await video.play();
  });
  await page.waitForFunction(() => document.querySelector('video').videoWidth === 1024 && document.querySelector('video').readyState >= 2);
  await take(page);
  const waiting = page.waitForEvent('download');
  await panel(page).getByRole('button', { name: '全部保存 ZIP' }).click();
  const download = await waiting;
  assert.equal(download.suggestedFilename(), '截图测试_截图.zip');
  const zip = await JSZip.loadAsync(fs.readFileSync(await download.path()), { checkCRC32: true });
  const names = Object.keys(zip.files);
  assert.equal(names.length, 2); assert(names.every(name => name.startsWith('截图测试 @') && name.endsWith('.png')));
  assert.notEqual(names[0], names[1]);
  const files = await Promise.all(names.map(name => zip.file(name).async('nodebuffer')));
  for (const file of files) assert.deepEqual(file.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert(files.some(file => file.length > 1048576), '应覆盖大图分段打包');
  await panel(page).getByRole('button', { name: '全部丢弃' }).click();
  assert(await panel(page).isHidden());
});

test('快捷键不干扰输入框，播放器重绘及全屏后仍能截图', async t => {
  const page = await fixture(t);
  await page.locator('#search').focus(); await page.keyboard.press('Control+Alt+c');
  assert.equal(await page.locator('.bss-item').count(), 0);
  await page.locator('.bss-trigger').focus();
  await page.keyboard.press('Control+Alt+c');
  await page.waitForFunction(() => document.querySelectorAll('.bss-item').length === 1);
  await page.evaluate(() => {
    document.querySelector('.bpx-player-control-bottom-right').innerHTML = '<div class="bpx-player-ctrl-quality">重绘画质</div>';
  });
  await page.waitForSelector('.bpx-player-control-bottom-right > .bss-trigger + .bpx-player-ctrl-quality');
  assert.equal(await page.locator('.bss-trigger').count(), 1);
  await page.locator('#fullscreen').click();
  await page.waitForFunction(() => document.fullscreenElement?.contains(document.querySelector('#bss-panel')));
  await take(page); assert.equal(await page.locator('.bss-item').count(), 2);
  await page.evaluate(() => document.exitFullscreen());
  await page.waitForFunction(() => !document.fullscreenElement && document.querySelector('#bss-panel').parentElement === document.body);
});

test('画面或剪贴板不可用时明确提示，可重试', async t => {
  const page = await fixture(t);
  await page.evaluate(() => {
    window.originalToBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = () => { throw new DOMException('tainted', 'SecurityError'); };
  });
  await page.locator('.bss-trigger').click();
  assert.match(await page.locator('.bss-notice').textContent(), /浏览器限制/);
  assert.equal(await page.locator('.bss-item').count(), 0);
  await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = originalToBlob; });
  await take(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      write: async () => { throw new DOMException('denied', 'NotAllowedError'); },
    } });
  });
  await panel(page).getByRole('button', { name: '复制' }).click();
  assert.match(await page.locator('.bss-notice').textContent(), /允许浏览器访问剪贴板/);
  assert.equal(await page.locator('.bss-item').count(), 1);
});

test('有未保存截图时离开页面会触发浏览器确认，保存后解除提示', async t => {
  const page = await fixture(t); await take(page);
  const leaving = () => page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented;
  });
  assert.equal(await leaving(), true);
  const waiting = page.waitForEvent('download'); await panel(page).getByRole('button', { name: '保存', exact: true }).click(); await waiting;
  assert.equal(await leaving(), false);
});
