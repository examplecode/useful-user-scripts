// ==UserScript==
// @name         禁用 WebRTC
// @version      2.2
// @description  禁用 WebRTC 防止泄露真实ip，默认禁用 WebRTC，脚本菜单选项用于启用/禁用当前域名的 WebRTC
// @author       WorkBuddy
// @match        *://*/*
// @grant        unsafeWindow
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @run-at       document-start
// @namespace    https://greasyfork.org/users/452911
// @downloadURL https://update.greasyfork.org/scripts/507394/%E7%A6%81%E7%94%A8%20WebRTC.user.js
// @updateURL https://update.greasyfork.org/scripts/507394/%E7%A6%81%E7%94%A8%20WebRTC.meta.js
// ==/UserScript==

(function () {
  'use strict';

  const host = location.hostname;
  const KEY = 'enabledSites';
  let whitelist = GM_getValue(KEY, []);
  if (!Array.isArray(whitelist)) whitelist = [];

  const APIS = [
    'RTCPeerConnection',
    'webkitRTCPeerConnection',
    'mozRTCPeerConnection',
    'msRTCPeerConnection',
    'RTCSessionDescription',
    'webkitRTCSessionDescription',
    'mozRTCSessionDescription',
    'RTCIceCandidate',
    'webkitRTCIceCandidate',
    'mozRTCIceCandidate'
  ];

  // 沙箱 window 与页面真实 window（必须 @grant unsafeWindow）
  const sandboxWin = window;
  let pageWin = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || window;
  try { if (pageWin.wrappedJSObject) pageWin = pageWin.wrappedJSObject; } catch (e) {}

  const patched = new WeakSet();

  function kill(win) {
    if (!win) return;
    let done;
    try { done = patched.has(win); } catch (e) { done = false; }
    if (done) return;
    try { patched.add(win); } catch (e) {}
    for (const api of APIS) {
      try {
        Object.defineProperty(win, api, {
          value: undefined,
          writable: false,
          configurable: false,
          enumerable: false
        });
      } catch (e) {
        try { win[api] = undefined; } catch (e2) {}
      }
    }
  }

  // browserleaks 会回退读取 iframe.contentWindow，因此必须劫持 contentWindow
  function hookIframe(win) {
    try {
      const proto = win && win.HTMLIFrameElement && win.HTMLIFrameElement.prototype;
      if (!proto) return;
      const desc = Object.getOwnPropertyDescriptor(proto, 'contentWindow');
      if (!desc || typeof desc.get !== 'function' || desc.get.__rtcBlocked) return;
      const orig = desc.get;
      function wrapped() {
        let child;
        try { child = orig.call(this); } catch (e) { return undefined; }
        if (child) kill(child);
        return child;
      }
      wrapped.__rtcBlocked = true;
      Object.defineProperty(proto, 'contentWindow', {
        get: wrapped,
        configurable: true,
        enumerable: !!desc.enumerable
      });
    } catch (e) {}
  }

  const isWhitelisted = whitelist.indexOf(host) !== -1;
  const label = isWhitelisted
    ? '✅ WebRTC已启用（点击禁用）'
    : '❌ WebRTC已禁用（点击启用）';

  GM_registerMenuCommand(label, function () {
    const next = isWhitelisted
      ? whitelist.filter(function (s) { return s !== host; })
      : whitelist.concat([host]);
    GM_setValue(KEY, next);
    location.reload();
  });

  if (!isWhitelisted) {
    kill(sandboxWin);
    kill(pageWin);
    hookIframe(pageWin);
    if (sandboxWin !== pageWin) hookIframe(sandboxWin);

    // 兜底：已经插入 DOM 的 iframe 也处理一次
    try {
      const frames = pageWin.document.querySelectorAll('iframe');
      for (let i = 0; i < frames.length; i++) kill(frames[i].contentWindow);
    } catch (e) {}
  }
})();