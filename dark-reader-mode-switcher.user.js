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

    function buildOptions() {
        const opts = {
            brightness: 90,
            contrast: 90,
            sepia: 0,
            grayscale: 15
        };
        // 只有当用户设置了自定义背景色时，才传入覆盖参数
        if (customBg && /^#[0-9a-f]{6}$/i.test(customBg)) {
            opts.darkSchemeBackgroundColor = customBg;
            opts.darkSchemeTextColor = '#e0e0e0';
        }
        return opts;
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

    if (enabled && typeof DarkReader !== 'undefined' && DarkReader.enable) {
        DarkReader.enable(buildOptions());
    } else if (!enabled && typeof DarkReader !== 'undefined' && DarkReader.disable) {
        DarkReader.disable();
    }

    // ============================================================
    // 切换深色模式（按域名）
    // ============================================================
    function toggleDarkMode() {
        enabled = !enabled;
        GM_setValue(storageKey, enabled);
        if (enabled) {
            DarkReader.enable(buildOptions());
        } else {
            DarkReader.disable();
        }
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
    function promptBackgroundColor() {
        const presets = [
            'GitHub暗色 (#0d1117)',
            '午夜蓝 (#0d1117)',
            '柔和深灰 (#1a1a1a)',
            '深灰 (#1e1e1e)',
            '蓝灰 (#16181d)',
            '暖灰 (#1c1b19)',
            '石墨灰 (#2b2b2b)',
            '炭灰 (#2d2d2d)',
            '深蓝 (#0a1929)',
            '暗夜绿 (#0d1f17)',
            '靛蓝 (#1a1a2e)',
            '紫灰 (#1a1620)',
            '纯黑 (#000000)'
        ];

        const current = customBg || '（空，使用默认）';
        const tip =
            '请输入背景色（当前：' + current + '，全局生效）\n\n' +
            '支持格式：\n' +
            '  • 中文色名：GitHub暗色 / 柔和深灰 / 深灰 / 蓝灰 / 暖灰\n' +
            '  • HEX：#0d1117 或 0d1117\n' +
            '  • RGB：rgb(13,17,23) 或 13,17,23\n' +
            '  • HSL：hsl(215,28%,7%)\n' +
            '  • 英文色名：charcoal / midnightblue\n\n' +
            '预设：\n  ' + presets.join('\n  ') + '\n\n' +
            '留空则清空背景色（使用 DarkReader 默认算法）';

        const input = window.prompt(tip, customBg || '');
        if (input === null) return; // 取消

        let color;
        if (input.trim() === '') {
            // 留空 => 清空背景色，不覆盖
            color = '';
        } else {
            color = parseColor(input);
            if (!color) {
                try {
                    GM_notification({
                        text: '❌ 无法识别的颜色：' + input + '\n可试试：GitHub暗色 / 蓝灰 / #0d1117',
                        title: '深色模式切换器',
                        timeout: 3500,
                    });
                } catch (e) {}
                return;
            }
        }

        customBg = color;
        GM_setValue(bgStorageKey, color);

        if (enabled) {
            try {
                DarkReader.disable();
            } catch (e) {}
            DarkReader.enable(buildOptions());
        }

        updateMenu();
        try {
            GM_notification({
                text: color ? ('🎨 背景色已全局设为 ' + color) : '🎨 背景色已清空（使用默认算法）',
                title: '深色模式切换器',
                timeout: 2000,
            });
        } catch (e) {}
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
            promptBackgroundColor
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
                enabled ? DarkReader.enable(buildOptions()) : DarkReader.disable();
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
                enabled ? DarkReader.enable(buildOptions()) : DarkReader.disable();
                updateMenu();
            }
        }
    }, 2000);

    window.__darkMode = {
        toggle: toggleDarkMode,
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
            if (enabled) {
                DarkReader.disable();
                DarkReader.enable(buildOptions());
            }
            updateMenu();
            return customBg;
        },
    };

})();