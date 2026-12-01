// ==UserScript==
// @name         Dark Reader深色模式切换器
// @version      2.0
// @description  基于 DarkReader 引擎，一键切换任意网页为深色/夜间模式。支持域名独立记忆、单快捷键控制（Ctrl+Shift+D切换）、跨域 CSS 加载，菜单实时反馈。脚本菜单支持背景色设置（默认为空，不覆盖网页背景）
// @author       yingming006
// @match        *://*/*
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_notification
// @grant        GM_xmlhttpRequest
// @require      https://cdn.jsdelivr.net/npm/darkreader@4.9.130/darkreader.min.js
// @run-at       document-start
// @license      MIT
// @namespace https://greasyfork.org/users/452911
// @downloadURL https://update.greasyfork.org/scripts/591557/Dark%20Reader%E6%B7%B1%E8%89%B2%E6%A8%A1%E5%BC%8F%E5%88%87%E6%8D%A2%E5%99%A8.user.js
// @updateURL https://update.greasyfork.org/scripts/591557/Dark%20Reader%E6%B7%B1%E8%89%B2%E6%A8%A1%E5%BC%8F%E5%88%87%E6%8D%A2%E5%99%A8.meta.js
// ==/UserScript==

(function () {
    'use strict';
    var LINK_ID = 'dynamic-theme-with-link';
    var STYLE_ID = 'dynamic-theme-with-style';

    /** 移除浏览器已注入的主题样式元素 */
    function purge() {
        var el = document.getElementById(LINK_ID);
        if (el && el.parentNode) el.parentNode.removeChild(el);
        el = document.getElementById(STYLE_ID);
        if (el && el.parentNode) el.parentNode.removeChild(el);
    }

    /** 空操作的主题 API */
    var fake = {
        applyColorTheme: function (name) {
            console.log('[ThemeBlocker] blocked theme: ' + (name || 'unknown'));
        },
        removeThemeStyle: purge
    };

    function overrideTheme() {
        if (!window._COLOR_THEME_) return;
        if (window._COLOR_THEME_.applyColorTheme === fake.applyColorTheme) return;
        try {
            window._COLOR_THEME_.applyColorTheme = fake.applyColorTheme;
        } catch (e) {
            try {
                Object.defineProperty(window, '_COLOR_THEME_', {
                    value: fake, writable: true, configurable: true
                });
            } catch (e2) {
                window._COLOR_THEME_ = fake;
            }
        }
    }

    if (!window._COLOR_THEME_) {
        try {
            Object.defineProperty(window, '_COLOR_THEME_', {
                value: fake,
                writable: false,
                configurable: false
            });
        } catch (e) {
            window._COLOR_THEME_ = fake;
        }
    } else {
        overrideTheme();
        purge();
    }

    var observer = new MutationObserver(function () {
        purge();
        overrideTheme();
    });

    if (document.documentElement) {
        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });
    }

    window.addEventListener('_urlchange', function () {
        overrideTheme();
        purge();
    });

    var count = 0;
    var timer = setInterval(function () {
        purge();
        overrideTheme();
        if (++count >= 10) clearInterval(timer);
    }, 500);

    window.addEventListener('load', function () {
        purge();
    });

    // ============================================================
    // 背景色配置
    // ============================================================
    // 默认背景色为空字符串，表示不覆盖网页背景，使用 DarkReader 默认算法
    const DEFAULT_BG = '';

    // 中文/常用色名 → HEX 映射
    const COLOR_MAP = {
        // 中文
        '纯黑': '#000000', '黑色': '#000000',
        '深灰': '#1e1e1e', '深灰色': '#1e1e1e',
        '柔和深灰': '#1a1a1a', '暗灰': '#1a1a1a',
        '蓝灰': '#16181d', '蓝灰色': '#16181d', '冷灰': '#16181d',
        '暖灰': '#1c1b19', '暖灰色': '#1c1b19',
        '石墨灰': '#2b2b2b', '石墨': '#2b2b2b',
        '炭灰': '#2d2d2d', '炭黑': '#2d2d2d',
        '午夜蓝': '#0d1117', 'github暗色': '#0d1117', 'github': '#0d1117',
        '深蓝': '#0a1929', '深蓝灰': '#0a1929',
        '暗夜绿': '#0d1f17', '墨绿': '#0d1f17',
        '暗棕': '#1a1410', '深棕': '#1a1410',
        '紫灰': '#1a1620', '暗紫灰': '#1a1620',
        '海蓝': '#0b1a2a',
        '靛蓝': '#1a1a2e',
        '银灰': '#c0c0c0', '浅灰': '#d3d3d3', '白色': '#ffffff',
        // 英文
        'black': '#000000', 'darkgray': '#1e1e1e', 'darkgrey': '#1e1e1e',
        'gray': '#808080', 'grey': '#808080',
        'charcoal': '#2d2d2d', 'graphite': '#2b2b2b',
        'midnightblue': '#0d1117', 'navy': '#0a1929',
        'white': '#ffffff', 'silver': '#c0c0c0'
    };

    // 输入 → 合法 HEX 色值；返回 null 表示无法解析
    function parseColor(input) {
        if (!input) return null;
        let s = String(input).trim().toLowerCase();

        // 移除全角空格
        s = s.replace(/[\u3000\s]+/g, '');

        // 中文/英文色名
        if (COLOR_MAP[s]) return COLOR_MAP[s];

        // #rgb / #rrggbb
        let m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
        if (m) {
            let hex = m[1];
            if (hex.length === 3) {
                hex = hex.split('').map(c => c + c).join('');
            }
            return '#' + hex.toLowerCase();
        }

        // rgb(r,g,b) / rgba(...)
        m = s.match(/^rgba?\((\d{1,3}),(\d{1,3}),(\d{1,3})(?:,[\d.]+)?\)$/);
        if (m) {
            const r = Math.min(255, parseInt(m[1], 10));
            const g = Math.min(255, parseInt(m[2], 10));
            const b = Math.min(255, parseInt(m[3], 10));
            return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
        }

        // 逗号分隔的 r,g,b
        m = s.match(/^(\d{1,3}),(\d{1,3}),(\d{1,3})$/);
        if (m) {
            const r = Math.min(255, parseInt(m[1], 10));
            const g = Math.min(255, parseInt(m[2], 10));
            const b = Math.min(255, parseInt(m[3], 10));
            return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
        }

        // hsl(h,s%,l%)
        m = s.match(/^hsl\((\d{1,3}),(\d{1,3})%,(\d{1,3})%\)$/);
        if (m) {
            const h = parseInt(m[1], 10) / 360;
            const sat = parseInt(m[2], 10) / 100;
            const light = parseInt(m[3], 10) / 100;
            const rgb = hslToRgb(h, sat, light);
            return '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
        }

        return null;
    }

    function hslToRgb(h, s, l) {
        let r, g, b;
        if (s === 0) {
            r = g = b = l;
        } else {
            const hue2rgb = (p, q, t) => {
                if (t < 0) t += 1;
                if (t > 1) t -= 1;
                if (t < 1 / 6) return p + (q - p) * 6 * t;
                if (t < 1 / 2) return q;
                if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
                return p;
            };
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hue2rgb(p, q, h + 1 / 3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1 / 3);
        }
        return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
    }

    // ============================================================
    // 基础变量
    // ============================================================
    const hostname = window.location.hostname || 'unknown';
    const safeHost = hostname.replace(/[^a-zA-Z0-9.-]/g, '');
    const storageKey = 'darkMode_' + safeHost;      // 开关：按域名独立
    const bgStorageKey = 'darkBg_global';           // 背景色：全局统一

    let enabled = GM_getValue(storageKey);
    if (enabled === undefined) enabled = true;

    // 背景色默认为空，只有明确设置了才使用
    let customBg = GM_getValue(bgStorageKey);
    if (customBg === undefined || customBg === null) {
        customBg = DEFAULT_BG;
    } else if (customBg !== '' && !/^#[0-9a-f]{6}$/i.test(customBg)) {
        customBg = DEFAULT_BG;
    }

    let menuCommandId = null;
    let bgMenuCommandId = null;

    function buildOptions(bgOverride) {
        const opts = {
            brightness: 90,
            contrast: 90,
            sepia: 0,
            grayscale: 15
        };
        const bg = (bgOverride === undefined) ? customBg : bgOverride;
        // 只有当用户设置了自定义背景色时，才传入覆盖参数
        if (bg && /^#[0-9a-f]{6}$/i.test(bg)) {
            opts.darkSchemeBackgroundColor = bg;
            opts.darkSchemeTextColor = '#e0e0e0';
        }
        return opts;
    }

    /** 按当前开关与背景色应用主题 */
    function applyTheme() {
        if (typeof DarkReader === 'undefined') return;
        try { DarkReader.disable(); } catch (e) {}
        if (enabled) {
            try { DarkReader.enable(buildOptions()); } catch (e) {}
        }
    }

    // ============================================================
    // 跨域 CSS 加载
    // ============================================================
    function setupFetchMethod() {
        if (typeof DarkReader === 'undefined' || !DarkReader.setFetchMethod) return;
        try {
            DarkReader.setFetchMethod((url) => {
                return new Promise((resolve) => {
                    GM_xmlhttpRequest({
                        method: 'GET',
                        url: url,
                        onload: (resp) => resolve(new Response(resp.responseText, {
                            status: resp.status || 200,
                            headers: { 'Content-Type': 'text/css' },
                        })),
                        onerror: () => resolve(new Response('', { status: 200, headers: { 'Content-Type': 'text/css' } })),
                        ontimeout: () => resolve(new Response('', { status: 200, headers: { 'Content-Type': 'text/css' } })),
                    });
                });
            });
        } catch (e) {}
    }

    setupFetchMethod();

    applyTheme();

    // ============================================================
    // 切换深色模式（按域名）
    // ============================================================
    function toggleDarkMode() {
        enabled = !enabled;
        GM_setValue(storageKey, enabled);
        applyTheme();
        updateMenu();
        try {
            GM_notification({
                text: enabled ? '🌙 已开启深色模式' : '☀️ 已关闭深色模式',
                title: '深色模式切换器',
                timeout: 2000,
            });
        } catch (e) {}
    }

    // ============================================================
    // 设置背景色（全局）
    // ============================================================
    var panelPreviewTimer = null;

    /** 用指定背景色立即重新渲染主题（面板实时预览用，总是临时开启） */
    function previewBg(bg) {
        if (typeof DarkReader === 'undefined') return;
        try { DarkReader.disable(); } catch (e) {}
        try { DarkReader.enable(buildOptions(bg)); } catch (e) {}
    }

    /** 打开背景色设置面板（右下角浮动，悬停/点选全页实时预览） */
    function openColorPanel() {
        var oldHost = document.getElementById('dark-bg-panel-host');
        if (oldHost && oldHost.parentNode) oldHost.parentNode.removeChild(oldHost);
        if (panelPreviewTimer) { clearTimeout(panelPreviewTimer); panelPreviewTimer = null; }

        var selected = customBg || '';

        var host = document.createElement('div');
        host.id = 'dark-bg-panel-host';
        host.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2147483647;';
        var shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;

        var style = document.createElement('style');
        style.textContent = [
            '.panel{width:264px;background:#1e2128;color:#e8eaed;border:1px solid #3a3f4a;',
            'border-radius:14px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.55);',
            'font-family:system-ui,-apple-system,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;',
            'font-size:13px;box-sizing:border-box;}',
            '.hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;font-weight:600;}',
            '.x{background:transparent;border:0;color:#9aa3b0;font-size:14px;cursor:pointer;padding:2px 6px;border-radius:6px;}',
            '.x:hover{background:#2a2e37;color:#fff;}',
            '.grid{display:grid;grid-template-columns:repeat(7,1fr);gap:7px;}',
            '.sw{padding:0;border:1px solid #4a5060;border-radius:7px;overflow:hidden;cursor:pointer;background:transparent;line-height:0;}',
            '.sw:hover{border-color:#8a93a1;}',
            '.sw.sel{border:2px solid #4a7dfc;}',
            '.sw canvas{width:100%;height:26px;display:block;}',
            '.row{display:flex;gap:8px;align-items:center;margin-top:12px;}',
            '.picker{width:38px;height:28px;padding:0;border:1px solid #4a5060;border-radius:7px;background:#2a2e37;cursor:pointer;}',
            '.hex{flex:1;height:28px;border-radius:7px;border:1px solid #4a5060;background:#2a2e37;color:#e8eaed;',
            'padding:0 8px;font-size:12px;box-sizing:border-box;font-family:inherit;}',
            '.hex.err{border-color:#e05252;}',
            '.hint{min-height:15px;margin-top:6px;font-size:11px;color:#8b93a1;line-height:15px;}',
            '.hint.err{color:#e05252;}',
            '.btns{display:flex;gap:7px;margin-top:10px;}',
            '.btns button{flex:1;height:28px;border-radius:7px;border:1px solid #4a5060;background:#2a2e37;',
            'color:#c7cdd8;font-size:12px;cursor:pointer;font-family:inherit;}',
            '.btns button:hover{background:#343a45;}',
            '.btns .primary{background:#4a7dfc;border-color:#4a7dfc;color:#fff;}',
            '.btns .primary:hover{background:#5c8bff;}'
        ].join('');
        shadow.appendChild(style);

        var panel = document.createElement('div');
        panel.className = 'panel';
        panel.innerHTML =
            '<div class="hdr"><span>🎨 背景色（全局）</span>' +
            '<button class="x" id="db-close" title="关闭（不保存）">✕</button></div>' +
            '<div class="grid" id="db-grid"></div>' +
            '<div class="row">' +
            '<input type="color" class="picker" id="db-picker" title="调色板取色">' +
            '<input type="text" class="hex" id="db-hex" spellcheck="false" placeholder="#0d1117 / rgb() / 中文色名">' +
            '</div>' +
            '<div class="hint" id="db-hint">悬停色块即可全页实时预览</div>' +
            '<div class="btns">' +
            '<button id="db-reset">恢复默认</button>' +
            '<button id="db-cancel">取消</button>' +
            '<button id="db-apply" class="primary">应用</button>' +
            '</div>';
        shadow.appendChild(panel);

        var grid = panel.querySelector('#db-grid');
        var picker = panel.querySelector('#db-picker');
        var hexInput = panel.querySelector('#db-hex');
        var hintEl = panel.querySelector('#db-hint');

        var PRESETS = [
            { name: '默认（自动算法）', color: '' },
            { name: 'GitHub暗色', color: '#0d1117' },
            { name: '柔和深灰', color: '#1a1a1a' },
            { name: '深灰', color: '#1e1e1e' },
            { name: '蓝灰', color: '#16181d' },
            { name: '暖灰', color: '#1c1b19' },
            { name: '石墨灰', color: '#2b2b2b' },
            { name: '炭灰', color: '#2d2d2d' },
            { name: '深蓝', color: '#0a1929' },
            { name: '暗夜绿', color: '#0d1f17' },
            { name: '暗棕', color: '#1a1410' },
            { name: '紫灰', color: '#1a1620' },
            { name: '靛蓝', color: '#1a1a2e' },
            { name: '纯黑', color: '#000000' }
        ];

        /** 色块用 canvas 绘制，避免被 DarkReader 二次改色导致色值失真 */
        function drawSwatch(cv, color) {
            var ctx = cv.getContext('2d');
            if (!ctx) return;
            var w = cv.width, h = cv.height, x, y;
            if (color) {
                ctx.fillStyle = color;
                ctx.fillRect(0, 0, w, h);
                return;
            }
            for (y = 0; y < h; y += 6) {
                for (x = 0; x < w; x += 6) {
                    ctx.fillStyle = ((x / 6 + y / 6) % 2) ? '#3a3f4a' : '#2a2e37';
                    ctx.fillRect(x, y, 6, 6);
                }
            }
            ctx.strokeStyle = '#8b93a1';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(3, h - 3);
            ctx.lineTo(w - 3, 3);
            ctx.stroke();
        }

        var swatchEls = [];
        PRESETS.forEach(function (p) {
            var btn = document.createElement('button');
            btn.className = 'sw';
            btn.title = p.color ? (p.name + ' ' + p.color) : p.name;
            var cv = document.createElement('canvas');
            cv.width = 30;
            cv.height = 26;
            drawSwatch(cv, p.color);
            btn.appendChild(cv);
            btn.addEventListener('mouseenter', function () { schedulePreview(p.color); });
            btn.addEventListener('mouseleave', function () { schedulePreview(selected); });
            btn.addEventListener('click', function () { selectColor(p.color, false); });
            grid.appendChild(btn);
            swatchEls.push({ el: btn, color: p.color });
        });

        function markSelected() {
            swatchEls.forEach(function (s) {
                if ((s.color || '') === selected) s.el.classList.add('sel');
                else s.el.classList.remove('sel');
            });
        }

        function setHint(text, isErr) {
            hintEl.textContent = text;
            if (isErr) hintEl.classList.add('err');
            else hintEl.classList.remove('err');
        }

        function schedulePreview(color) {
            if (panelPreviewTimer) clearTimeout(panelPreviewTimer);
            panelPreviewTimer = setTimeout(function () {
                panelPreviewTimer = null;
                previewBg(color);
            }, 120);
        }

        function selectColor(color, keepInput) {
            selected = color || '';
            if (!keepInput) hexInput.value = selected;
            if (/^#[0-9a-f]{6}$/i.test(selected)) picker.value = selected;
            hexInput.classList.remove('err');
            markSelected();
            setHint(selected ? ('预览中：' + selected + '，点「应用」保存')
                             : '预览中：默认（自动算法），点「应用」保存');
            schedulePreview(selected);
        }

        function closePanel(save) {
            if (panelPreviewTimer) { clearTimeout(panelPreviewTimer); panelPreviewTimer = null; }
            document.removeEventListener('keydown', onDocKey, true);
            if (save) {
                customBg = selected;
                GM_setValue(bgStorageKey, customBg);
                updateMenu();
            }
            if (host.parentNode) host.parentNode.removeChild(host);
            applyTheme();
            if (save) {
                try {
                    GM_notification({
                        text: customBg ? ('🎨 背景色已全局设为 ' + customBg) : '🎨 背景色已清空（使用默认算法）',
                        title: '深色模式切换器',
                        timeout: 2000,
                    });
                } catch (e) {}
            }
        }

        function onDocKey(e) {
            if (e.key === 'Escape') {
                e.preventDefault();
                closePanel(false);
            }
        }

        // 初始化状态
        hexInput.value = selected;
        picker.value = /^#[0-9a-f]{6}$/i.test(selected) ? selected : '#0d1117';
        markSelected();

        picker.addEventListener('input', function () {
            selectColor(picker.value, true);
        });

        hexInput.addEventListener('input', function () {
            var v = hexInput.value.trim();
            if (v === '') {
                hexInput.classList.remove('err');
                setHint('留空只是不输入；想恢复默认请点「恢复默认」');
                return;
            }
            var c = parseColor(v);
            if (c) {
                selectColor(c, true);
            } else {
                hexInput.classList.add('err');
                setHint('无法识别：' + v + '（支持 #hex / rgb() / hsl() / 中文色名）', true);
            }
        });

        hexInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                closePanel(true);
            }
        });

        panel.querySelector('#db-reset').addEventListener('click', function () {
            selectColor('', false);
        });
        panel.querySelector('#db-cancel').addEventListener('click', function () { closePanel(false); });
        panel.querySelector('#db-close').addEventListener('click', function () { closePanel(false); });
        panel.querySelector('#db-apply').addEventListener('click', function () { closePanel(true); });

        document.addEventListener('keydown', onDocKey, true);
        (document.body || document.documentElement).appendChild(host);
        hexInput.focus();
    }

    // ============================================================
    // 菜单更新
    // ============================================================
    function updateMenu() {
        if (menuCommandId !== null) GM_unregisterMenuCommand(menuCommandId);
        menuCommandId = GM_registerMenuCommand(
            enabled ? `🌙 关闭深色模式 (${hostname})` : `☀️ 开启深色模式 (${hostname})`,
            toggleDarkMode
        );

        if (bgMenuCommandId !== null) GM_unregisterMenuCommand(bgMenuCommandId);
        const bgLabel = customBg ? customBg : '默认';
        bgMenuCommandId = GM_registerMenuCommand(
            `🎨 设置背景色（当前 ${bgLabel}，全局）`,
            openColorPanel
        );
    }

    updateMenu();

    // ============================================================
    // 快捷键
    // ============================================================
    document.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() === 'd' && (e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey) {
            e.preventDefault();
            toggleDarkMode();
        }
    });

    // 页面重新可见时，同步全局开关 + 全局背景色
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            const s = GM_getValue(storageKey);
            const b = GM_getValue(bgStorageKey);
            let changed = false;
            if (s !== undefined && s !== enabled) {
                enabled = s;
                changed = true;
            }
            // 同步背景色（包括空值）
            const normalizedB = (b === undefined || b === null) ? '' : b;
            if (normalizedB !== customBg) {
                customBg = normalizedB;
                changed = true;
            }
            if (changed) {
                applyTheme();
                updateMenu();
            }
        }
    });

    // SPA 域名变化时：只同步全局背景色；开关仍按域名
    let lastHost = hostname;
    setInterval(() => {
        if (window.location.hostname !== lastHost) {
            lastHost = window.location.hostname;
            const k = 'darkMode_' + lastHost.replace(/[^a-zA-Z0-9.-]/g, '');
            const s = GM_getValue(k);
            const b = GM_getValue(bgStorageKey); // 全局
            let changed = false;
            if (s !== undefined && s !== enabled) {
                enabled = s;
                changed = true;
            }
            const normalizedB = (b === undefined || b === null) ? '' : b;
            if (normalizedB !== customBg) {
                customBg = normalizedB;
                changed = true;
            }
            if (changed) {
                applyTheme();
                updateMenu();
            }
        }
    }, 2000);

    window.__darkMode = {
        toggle: toggleDarkMode,
        openPanel: openColorPanel,
        status: () => enabled,
        getBg: () => customBg,
        setBg: (input) => {
            if (input === '' || input === null || input === undefined) {
                customBg = '';
            } else {
                const c = parseColor(input);
                if (c) customBg = c;
            }
            GM_setValue(bgStorageKey, customBg);
            applyTheme();
            updateMenu();
            return customBg;
        },
    };

})();