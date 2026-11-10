'use strict';
const { test, beforeEach, afterEach } = require('node:test');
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

beforeEach(async () => {
  browser = await chromium.launch({
    executablePath: process.env.BILIBILI_SCREENSHOT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  });
});
afterEach(async () => { await browser?.close(); });

async function fixture(t, fps) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  t.after(async () => { await context.close(); assert.deepEqual(errors, [], '不应有未处理的页面异常'); });
  await page.route(origin + '/**', route => route.request().url().endsWith('/frames.webm')
    ? route.fulfill({ contentType: 'video/webm', path: path.join(__dirname, `fixtures/frames-${fps}.webm`) })
    : route.fulfill({ contentType: 'text/html', body: markup }));
  await page.goto(origin + '/video/BV123/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async fps => {
    const video = document.querySelector('video');
    if (fps) {
      video.autoplay = false; video.src = URL.createObjectURL(await fetch('/frames.webm').then(response => response.blob()));
      await new Promise(resolve => video.addEventListener('loadeddata', resolve, { once: true }));
      window.__playinfo__ = { data: { dash: { video: [{ width: 160, height: 90, frameRate: String(fps) }] } } };
    } else {
      const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#10a020'; ctx.fillRect(0, 0, 160, 90);
      video.srcObject = canvas.captureStream(10); await video.play();
    }
    document.querySelector('#fullscreen').addEventListener('click', () => document.querySelector('.bpx-player-container').requestFullscreen());
    window.clipboardData = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      write: async items => { window.clipboardData = await items[0].getType('image/png'); },
    } });
  }, fps);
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
const controlGroup = '.bpx-player-control-bottom-right > .bss-controls + .bpx-player-ctrl-quality';

async function seek(page, time) {
  await page.evaluate(time => new Promise(resolve => {
    const video = document.querySelector('video'); video.pause();
    video.addEventListener('seeked', resolve, { once: true }); video.currentTime = time;
  }), time);
}

async function frame(page) {
  return page.evaluate(() => {
    const video = document.querySelector('video'), canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d'); ctx.drawImage(video, 0, 0);
    return { time: video.currentTime, paused: video.paused, pixel: Array.from(ctx.getImageData(0, 0, 1, 1).data) };
  });
}

async function step(page, name) {
  await page.getByRole('button', { name, exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('video').seeking && document.querySelector('video').readyState >= 2);
  return frame(page);
}

test('播放器按钮截取原尺寸视频帧，不包含网页弹幕和字幕；可复制和保存', async t => {
  const page = await fixture(t);
  assert.equal(await page.locator(controlGroup).count(), 1);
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
  await page.waitForSelector(controlGroup);
  assert.equal(await page.locator('.bss-trigger').count(), 1);
  assert.deepEqual(await page.locator('.bss-controls button').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label'))), ['后退一帧', '截图', '前进一帧']);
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
  const dialogWaiting = page.waitForEvent('dialog');
  const leaving = page.goto(origin + '/video/other/').catch(error => assert.match(error.message, /ERR_ABORTED/));
  const dialog = await dialogWaiting; assert.equal(dialog.type(), 'beforeunload');
  await dialog.dismiss(); await leaving; assert.equal(page.url(), origin + '/video/BV123/');
  const waiting = page.waitForEvent('download'); await panel(page).getByRole('button', { name: '保存', exact: true }).click(); await waiting;
  await page.goto(origin + '/video/other/'); assert.equal(page.url(), origin + '/video/other/');
});

for (const fps of [25, 60]) test(`${fps} fps 视频可前进、后退一帧，画面同步且保持暂停`, async t => {
  const page = await fixture(t, fps); await seek(page, 0.5 + 0.25 / fps);
  const start = await frame(page);
  const next = await step(page, '前进一帧');
  assert(next.paused); assert(Math.abs(next.time - start.time - 1 / fps) < 0.00001, JSON.stringify({ fps, start, next }));
  assert.notDeepEqual(next.pixel, start.pixel, '应显示相邻帧的新画面');
  const previous = await step(page, '后退一帧');
  assert(previous.paused); assert(Math.abs(previous.time - start.time) < 0.00001, JSON.stringify({ fps, start, next, previous }));
  assert.deepEqual(previous.pixel, start.pixel, '退回后应恢复原来的视频帧');
  await seek(page, 0);
  assert.equal((await step(page, '后退一帧')).time, 0);
  await seek(page, 1.99);
  const end = await step(page, '前进一帧');
  assert(end.time < 2 && end.paused, '末尾保持在最后一帧，不触发播完');
});

test('无流信息时读取实际帧间隔，倍速播放后逐帧仍按视频时间移动', async t => {
  const page = await fixture(t, 60);
  await page.evaluate(async () => {
    delete window.__playinfo__;
    const video = document.querySelector('video'); video.playbackRate = 0.5; await video.play();
    await new Promise(resolve => {
      let count = 0;
      // 多采样一些帧，避免浏览器起播时的丢帧使平均帧间隔偏大。
      const sample = () => { if (++count >= 30) resolve(); else video.requestVideoFrameCallback(sample); };
      video.requestVideoFrameCallback(sample);
    });
    video.pause();
  });
  await seek(page, 0.5 + 0.25 / 60);
  const start = await frame(page);
  const next = await step(page, '前进一帧');
  assert(next.paused); assert(Math.abs(next.time - start.time - 1 / 60) < 0.001, JSON.stringify({ start, next }));
  assert.notDeepEqual(next.pixel, start.pixel);
});

test('分数帧率、未知帧率回退及连续点击可用，加载前有提示', async t => {
  const page = await fixture(t, 60); await seek(page, 0.5);
  await page.evaluate(() => { window.__playinfo__.data.dash.video[0].frameRate = '60000/1001'; });
  const next = await step(page, '前进一帧');
  assert(Math.abs(next.time - 0.5 - 1001 / 60000) < 0.000002);
  await page.evaluate(() => { window.__playinfo__.data.dash.video[0].frameRate = '0/0'; });
  const fallback = await step(page, '前进一帧');
  assert(Math.abs(fallback.time - next.time - 1 / 30) < 0.000002);
  await page.evaluate(() => { for (let i = 0; i < 3; i++) document.querySelector('.bss-next').click(); });
  await page.waitForFunction(() => !document.querySelector('video').seeking);
  assert(Math.abs((await frame(page)).time - fallback.time - 3 / 30) < 0.000002);
  await page.evaluate(() => { document.querySelector('video').remove(); });
  await page.getByRole('button', { name: '前进一帧', exact: true }).click();
  assert.match(await page.locator('.bss-notice').textContent(), /尚未加载.*重试/);
});

test('逐帧跳转后立即截图会等待新画面，鼠标事件不触发播放器播放或全屏', async t => {
  const page = await fixture(t, 60); await seek(page, 0.5 + 0.25 / 60);
  const start = await frame(page);
  await page.evaluate(() => {
    window.playerClicks = 0; window.playerDoubleClicks = 0;
    const player = document.querySelector('.bpx-player-container');
    player.addEventListener('click', () => playerClicks++);
    player.addEventListener('dblclick', () => playerDoubleClicks++);
    document.querySelector('.bss-next').click(); document.querySelector('.bss-trigger').click();
    document.querySelector('.bss-next').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  });
  await page.waitForSelector('.bss-item img');
  const current = await frame(page);
  assert.notDeepEqual(current.pixel, start.pixel);
  const result = await page.evaluate(async () => {
    const image = await createImageBitmap(await fetch(document.querySelector('.bss-item img').src).then(r => r.blob()));
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
    return { pixel: Array.from(ctx.getImageData(0, 0, 1, 1).data), clicks: playerClicks, doubleClicks: playerDoubleClicks };
  });
  assert.deepEqual(result.pixel, current.pixel); assert.equal(result.clicks, 0); assert.equal(result.doubleClicks, 0);
});
