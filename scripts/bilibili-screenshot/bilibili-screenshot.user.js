// ==UserScript==
// @name         哔哩哔哩视频截图
// @namespace    https://github.com/Wutpeach/userscripts
// @version      1.1.2
// @description  B 站视频逐帧前进、后退，截取当前画面并预览、复制或保存原尺寸 PNG。
// @match        https://www.bilibili.com/video/*
// @match        https://www.bilibili.com/bangumi/play/*
// @match        https://www.bilibili.com/cheese/*
// @match        https://www.bilibili.com/festival/*
// @match        https://www.bilibili.com/medialist/play/*
// @match        https://www.bilibili.com/list/*
// @match        https://www.bilibili.com/html/player.html*
// @match        https://player.bilibili.com/*
// @run-at       document-idle
// @grant        none
// @homepageURL  https://github.com/Wutpeach/userscripts/tree/main/scripts/bilibili-screenshot
// @supportURL   https://github.com/Wutpeach/userscripts/issues
// @updateURL    https://raw.githubusercontent.com/Wutpeach/userscripts/main/scripts/bilibili-screenshot/bilibili-screenshot.user.js
// @downloadURL  https://raw.githubusercontent.com/Wutpeach/userscripts/main/scripts/bilibili-screenshot/bilibili-screenshot.user.js
// @license      MIT
// ==/UserScript==

/*
 * ZIP writer adapted from 懂车帝 360° 图片助手.
 * Copyright (c) 2026 dongchedi-360 contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
/*
 * Camera and play icons adapted from Lucide 0.468.0, ISC License.
 * Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.
 *
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 */

(() => {
  'use strict';

  const style = document.createElement('style');
  style.textContent = `
    .bss-controls { display:inline-flex; align-items:center; align-self:flex-start; flex-shrink:0; margin-right:10px; border-radius:999px; background:rgba(255,255,255,.12); box-shadow:inset 0 0 0 1px rgba(255,255,255,.1); }
    .bss-control { display:inline-flex; align-items:center; justify-content:center; width:30px; height:22px; padding:0; border:0; color:rgba(255,255,255,.8); background:none; cursor:pointer; }
    .bss-control svg { width:22px; height:22px; fill:currentColor; }
    .bss-step { width:24px; }
    .bss-step svg { width:20px; height:20px; }
    .bpx-player-container:is([data-screen=web],[data-screen=full]) .bss-controls { margin-right:14px; }
    .bpx-player-container:is([data-screen=web],[data-screen=full]) .bss-control { width:44px; height:32px; }
    .bpx-player-container:is([data-screen=web],[data-screen=full]) .bss-step { width:34px; }
    .bpx-player-container:is([data-screen=web],[data-screen=full]) .bss-control svg { width:28px; height:28px; }
    .bpx-player-container:is([data-screen=web],[data-screen=full]) .bss-step svg { width:24px; height:24px; }
    .bss-control:hover { color:#00aeec; }
    .bss-control:focus-visible, #bss-panel button:focus-visible { outline:2px solid #00aeec; outline-offset:2px; }
    #bss-panel { position:fixed; z-index:2147483000; top:12px; right:12px; width:min(280px, calc(100vw - 24px)); max-height:calc(100vh - 24px); display:flex; flex-direction:column; gap:8px; color:#fff; font:13px/1.4 system-ui, sans-serif; pointer-events:none; }
    #bss-panel[hidden], #bss-panel [hidden] { display:none !important; }
    #bss-panel .bss-list { display:flex; flex-direction:column; gap:8px; min-height:0; overflow-y:auto; pointer-events:auto; }
    #bss-panel .bss-item { background:#16181eeb; border-radius:8px; padding:8px; box-shadow:0 4px 18px #0004; }
    #bss-panel img { width:100%; max-height:160px; object-fit:contain; display:block; background:#000; border-radius:4px; }
    #bss-panel .bss-actions, #bss-panel .bss-batch { display:flex; gap:6px; align-items:center; }
    #bss-panel .bss-actions { margin-top:7px; }
    #bss-panel .bss-time { flex:1; color:#ddd; font-variant-numeric:tabular-nums; }
    #bss-panel button { border:0; border-radius:4px; padding:5px 8px; color:#fff; background:#ffffff24; cursor:pointer; font:inherit; white-space:nowrap; }
    #bss-panel button:hover { background:#ffffff40; }
    #bss-panel button:disabled { opacity:.55; cursor:wait; }
    #bss-panel .bss-batch, #bss-panel .bss-notice { pointer-events:auto; background:#16181eeb; border-radius:8px; padding:8px; box-shadow:0 4px 18px #0004; }
    #bss-panel .bss-batch button { flex:1; }
    #bss-panel .bss-notice { color:#ffd6d6; overflow-wrap:anywhere; }
  `;
  document.head.append(style);

  const panel = document.createElement('section');
  panel.id = 'bss-panel';
  panel.setAttribute('aria-label', '视频截图');
  panel.hidden = true;
  const notice = document.createElement('div');
  notice.className = 'bss-notice'; notice.setAttribute('role', 'status'); notice.hidden = true;
  const list = document.createElement('div'); list.className = 'bss-list';
  const batch = document.createElement('div'); batch.className = 'bss-batch'; batch.hidden = true;
  panel.append(notice, list, batch);

  const screenshots = [];
  let noticeTimer, refreshFrame, sequence = 0, saving = false;

  function placePanel() {
    const parent = document.fullscreenElement || document.body;
    if (panel.parentElement !== parent) parent.append(panel);
  }
  placePanel();
  document.addEventListener('fullscreenchange', placePanel);

  function message(text) {
    clearTimeout(noticeTimer); notice.textContent = text; notice.hidden = false;
    placePanel(); panel.hidden = false;
    noticeTimer = setTimeout(() => { notice.hidden = true; panel.hidden = screenshots.length === 0; }, 7000);
  }

  function button(label, action) {
    const element = document.createElement('button'); element.type = 'button'; element.textContent = label;
    element.addEventListener('click', action); return element;
  }

  function remove(item) {
    const index = screenshots.indexOf(item);
    if (index < 0) return;
    screenshots.splice(index, 1); URL.revokeObjectURL(item.url); render();
  }

  function save(blob, filename) {
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = filename; link.hidden = true;
    try { (document.fullscreenElement || document.body).append(link); link.click(); }
    finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
  }

  async function copy(item, control) {
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('浏览器不支持复制图片');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': item.blob })]);
      control.textContent = '已复制';
      setTimeout(() => { control.textContent = '复制'; }, 1600);
    } catch (error) {
      message(error?.name === 'NotAllowedError' ? '复制失败，请允许浏览器访问剪贴板后重试。' : '复制失败：' + (error?.message || String(error)));
    }
  }

  function render() {
    list.replaceChildren();
    for (const item of screenshots) {
      const card = document.createElement('div'); card.className = 'bss-item';
      const image = document.createElement('img'); image.src = item.url; image.alt = '视频截图 ' + item.time;
      const actions = document.createElement('div'); actions.className = 'bss-actions';
      const time = document.createElement('span'); time.className = 'bss-time'; time.textContent = item.time;
      const copyButton = button('复制', () => copy(item, copyButton));
      const saveButton = button('保存', () => {
        try { save(item.blob, item.filename); item.saved = true; }
        catch (error) { message('保存失败：' + (error?.message || String(error))); }
      });
      actions.append(time, copyButton, saveButton, button('丢弃', () => remove(item)));
      card.append(image, actions); list.append(card);
    }
    batch.hidden = screenshots.length < 2; panel.hidden = screenshots.length === 0 && notice.hidden;
    placePanel();
  }

  function formatTime(seconds) {
    const value = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
    return [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60].map(n => String(n).padStart(2, '0')).join(':');
  }
  function title() {
    return (document.title.replace(/_哔哩哔哩_bilibili$/, '').replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_').replace(/[. ]+$/g, '').trim().slice(0, 100) || '哔哩哔哩视频');
  }

  const frameStates = new WeakMap();
  function trackFrames(video) {
    if (frameStates.has(video)) return;
    const state = { duration: 0, samples: 0, previous: null };
    frameStates.set(video, state);
    const reset = () => { state.previous = null; };
    video.addEventListener('seeking', reset);
    video.addEventListener('loadedmetadata', () => { state.duration = 0; state.samples = 0; reset(); });
    if (!video.requestVideoFrameCallback) return;
    const sample = (_, frame) => {
      const previous = state.previous;
      if (!video.paused && !video.seeking && previous && frame.presentedFrames === previous.presentedFrames + 1) {
        const delta = frame.mediaTime - previous.mediaTime;
        if (delta >= 1 / 240 && delta <= 1) {
          state.samples++; state.duration += (delta - state.duration) / state.samples;
        }
      }
      state.previous = video.paused || video.seeking ? null : frame;
      video.requestVideoFrameCallback(sample);
    };
    video.requestVideoFrameCallback(sample);
  }

  function frameDuration(video) {
    const streams = window.__playinfo__?.data?.dash?.video;
    const stream = Array.isArray(streams) && streams.find(item => item.width === video.videoWidth && item.height === video.videoHeight);
    const [numerator, denominator = 1] = String(stream?.frameRate ?? stream?.frame_rate ?? '').split('/').map(Number);
    const fps = numerator / denominator;
    // shortcut: 无帧回调样本和匹配的流信息时按 30 fps，浏览器提供逐帧 API 后替换。
    return Number.isFinite(fps) && fps > 0 && fps <= 240 ? 1 / fps : frameStates.get(video)?.duration || 1 / 30;
  }

  function stepFrame(player, direction) {
    const video = player?.querySelector('.bpx-player-video-wrap video');
    if (!video || (video.readyState < 2 && !video.seeking) || !video.videoWidth) { message('逐帧移动失败：视频画面尚未加载，请稍后重试。'); return; }
    try {
      video.pause();
      const duration = frameDuration(video);
      const end = Number.isFinite(video.duration) ? Math.max(0, video.duration - duration / 2) : Infinity;
      video.currentTime = Math.max(0, Math.min(end, video.currentTime + direction * duration));
    } catch (error) { message('逐帧移动失败：' + (error?.message || String(error)) + '，请等待视频加载后重试。'); }
  }

  function capture(player) {
    const video = player?.querySelector('.bpx-player-video-wrap video');
    if (video?.seeking) { video.addEventListener('seeked', () => capture(player), { once: true }); return; }
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) { message('截图失败：视频画面尚未加载，请稍后重试。'); return; }
    const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const time = formatTime(video.currentTime); const order = ++sequence;
    const filename = title() + ' @' + time.replaceAll(':', '-') + ' ' + Date.now() + '-' + order + '.png';
    try {
      const context = canvas.getContext('2d');
      if (!context) throw new Error('浏览器无法创建画布');
      context.drawImage(video, 0, 0);
      canvas.toBlob(blob => {
        canvas.width = canvas.height = 0;
        if (!blob) { message('截图失败：浏览器无法生成图片。'); return; }
        const item = { blob, url: URL.createObjectURL(blob), filename, time, order, saved: false };
        screenshots.push(item); screenshots.sort((a, b) => b.order - a.order);
        notice.hidden = true; render();
      }, 'image/png');
    } catch (error) {
      canvas.width = canvas.height = 0;
      message(error?.name === 'SecurityError' ? '截图失败：浏览器限制了此视频的画面读取。' : '截图失败：' + (error?.message || String(error)));
    }
  }

  // ZIP STORE writer adapted from dongchedi-360 (MIT); see ATTRIBUTIONS.md.
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    let crc = value;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    return crc >>> 0;
  });
  async function zip(items) {
    if (items.length > 65535) throw new Error('截图数量超过 ZIP 支持范围');
    const local = [], directory = []; let offset = 0, directorySize = 0;
    for (const item of items) {
      const bytes = new Uint8Array(await item.blob.arrayBuffer());
      const name = new TextEncoder().encode(item.filename);
      if (bytes.length > 0xffffffff || offset + 30 + name.length + bytes.length > 0xffffffff) throw new Error('截图总量超过 ZIP 支持范围');
      let crc = 0xffffffff;
      for (let i = 0; i < bytes.length; i++) {
        crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 0xff];
        if (i > 0 && i % 1048576 === 0) await new Promise(resolve => setTimeout(resolve, 0));
      }
      crc = (crc ^ 0xffffffff) >>> 0;
      const header = new Uint8Array(30 + name.length), view = new DataView(header.buffer);
      view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true); view.setUint16(6, 0x0800, true); view.setUint16(12, 0x21, true);
      view.setUint32(14, crc, true); view.setUint32(18, bytes.length, true); view.setUint32(22, bytes.length, true); view.setUint16(26, name.length, true); header.set(name, 30);
      local.push(header, bytes);
      const entry = new Uint8Array(46 + name.length), central = new DataView(entry.buffer);
      central.setUint32(0, 0x02014b50, true); central.setUint16(4, 20, true); central.setUint16(6, 20, true); central.setUint16(8, 0x0800, true); central.setUint16(14, 0x21, true);
      central.setUint32(16, crc, true); central.setUint32(20, bytes.length, true); central.setUint32(24, bytes.length, true); central.setUint16(28, name.length, true); central.setUint32(42, offset, true); entry.set(name, 46);
      directory.push(entry); directorySize += entry.length; offset += header.length + bytes.length;
    }
    if (offset + directorySize + 22 > 0xffffffff) throw new Error('截图总量超过 ZIP 支持范围');
    const end = new Uint8Array(22), view = new DataView(end.buffer);
    view.setUint32(0, 0x06054b50, true); view.setUint16(8, items.length, true); view.setUint16(10, items.length, true);
    view.setUint32(12, directorySize, true); view.setUint32(16, offset, true);
    return new Blob([...local, ...directory, end], { type: 'application/zip' });
  }
  const saveAll = button('全部保存 ZIP', async () => {
    if (saving) return;
    saving = true; saveAll.disabled = true; saveAll.textContent = '正在打包…';
    const items = screenshots.slice();
    try {
      const blob = await zip(items); save(blob, title() + '_截图.zip');
      items.forEach(item => { item.saved = true; });
    } catch (error) { message('打包失败：' + (error?.message || String(error))); }
    finally { saving = false; saveAll.disabled = false; saveAll.textContent = '全部保存 ZIP'; }
  });
  batch.append(saveAll, button('全部丢弃', () => {
    screenshots.splice(0).forEach(item => URL.revokeObjectURL(item.url)); render();
  }));

  function addButtons() {
    refreshFrame = null;
    for (const controls of document.querySelectorAll('.bpx-player-control-bottom-right')) {
      const player = controls.closest('.bpx-player-container');
      if (!player) continue;
      const video = player.querySelector('.bpx-player-video-wrap video');
      if (video) trackFrames(video);
      let group = controls.querySelector('.bss-controls');
      if (!group) {
        group = document.createElement('div'); group.className = 'bss-controls';
        group.addEventListener('dblclick', event => event.stopPropagation());
      }
      const definitions = [
        ['bss-prev', '后退一帧', '<polygon points="6 3 20 12 6 21 6 3" transform="translate(24 0) scale(-1 1)"/>', () => stepFrame(group.closest('.bpx-player-container'), -1)],
        ['bss-trigger', '截图', '<path fill-rule="evenodd" d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z M12 9a4 4 0 1 0 0 8 4 4 0 1 0 0-8z M12 11a2 2 0 1 1 0 4 2 2 0 1 1 0-4z"/>', () => capture(group.closest('.bpx-player-container'))],
        ['bss-next', '前进一帧', '<polygon points="6 3 20 12 6 21 6 3"/>', () => stepFrame(group.closest('.bpx-player-container'), 1)],
      ];
      for (const [index, [className, label, icon, action]] of definitions.entries()) {
        let control = group.querySelector('.' + className);
        if (!control) {
          control = document.createElement('button'); control.type = 'button';
          control.className = 'bss-control ' + className + (className === 'bss-trigger' ? '' : ' bss-step');
          control.title = label + (className === 'bss-trigger' ? '（Ctrl + Alt + C）' : ''); control.setAttribute('aria-label', label);
          control.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg>';
          control.addEventListener('click', event => { event.stopPropagation(); action(); });
        }
        if (group.children[index] !== control) group.insertBefore(control, group.children[index] || null);
      }
      const anchor = controls.querySelector(':scope > .bpx-player-ctrl-quality') || controls.firstElementChild;
      if (group.parentElement !== controls || (anchor !== group && group.nextElementSibling !== anchor)) controls.insertBefore(group, anchor);
    }
  }
  const observer = new MutationObserver(records => {
    const selector = '.bpx-player-ctrl-quality, .bpx-player-control-bottom-right, .bss-controls, .bss-control, .bpx-player-video-wrap video';
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && (node.matches(selector) || node.querySelector(selector))))) {
      if (refreshFrame == null) refreshFrame = requestAnimationFrame(addButtons);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  addButtons();

  document.addEventListener('keydown', event => {
    if (!event.ctrlKey || !event.altKey || event.metaKey || event.repeat || event.key.toLowerCase() !== 'c') return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    const players = [...document.querySelectorAll('.bpx-player-container')].filter(player => {
      const rect = player.getBoundingClientRect(), css = getComputedStyle(player);
      return rect.width > 0 && rect.height > 0 && css.display !== 'none' && css.visibility !== 'hidden' && (!document.fullscreenElement || document.fullscreenElement.contains(player));
    });
    if (!players.length) return;
    players.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height);
    event.preventDefault(); capture(players[0]);
  });
  window.addEventListener('beforeunload', event => {
    if (screenshots.some(item => !item.saved)) { event.preventDefault(); event.returnValue = ''; }
  });
  window.addEventListener('pagehide', event => {
    if (!event.persisted) screenshots.forEach(item => URL.revokeObjectURL(item.url));
  });
})();
