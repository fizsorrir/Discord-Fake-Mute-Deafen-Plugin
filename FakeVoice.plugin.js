/**
 * @name FakeVoice
 * @author btc
 * @description Fake mute/deafen with a discreet control next to your microphone.
 * @version 1.1.0
 * @source https://github.com/fizsorrir/Discord-Fake-Mute-Deafen-Plugin
 * @updateUrl https://raw.githubusercontent.com/fizsorrir/Discord-Fake-Mute-Deafen-Plugin/main/FakeVoice.plugin.js
 */

module.exports = class FakeVoice {
    start() {
        this._handlers = null;
        this._observer = null;
        this._style = null;
        this._panel = null;
        this._launcher = null;
        this._socket = null;
        this._origSend = null;
        this._mountQueued = false;
        this._isDragging = false;
        this._dragOffsetX = 0;
        this._dragOffsetY = 0;

        window.fakeVoiceConfig = window.fakeVoiceConfig || {
            fakeMute: false,
            fakeDeafen: false
        };

        this._patchGateway();
        this._injectStyles();
        this._createPanel();
        this._mountLauncher();
        this._bindGlobalHandlers();
        this._observeLauncher();
        this._syncLauncherState();
        this._refreshStatus();
    }

    stop() {
        this._unpatchGateway();

        if (this._observer) {
            this._observer.disconnect();
            this._observer = null;
        }

        if (this._handlers) {
            document.removeEventListener("mousemove", this._handlers.mousemove);
            document.removeEventListener("mouseup", this._handlers.mouseup);
            document.removeEventListener("mousedown", this._handlers.mousedown);
            document.removeEventListener("keydown", this._handlers.keydown);
            window.removeEventListener("resize", this._handlers.resize);
            this._handlers = null;
        }

        if (this._panel) {
            this._panel.remove();
            this._panel = null;
        }

        if (this._launcher) {
            this._launcher.remove();
            this._launcher = null;
        }

        if (this._style) {
            this._style.remove();
            this._style = null;
        }

        if (window.triggerVoiceUpdate && window.triggerVoiceUpdate._fakeVoiceOwned) {
            delete window.triggerVoiceUpdate;
        }
    }

    _patchGateway() {
        const socket = this._findGatewaySocket();
        if (!socket) return;

        this._socket = socket;
        window._discordSocket = socket;

        if (!socket._fvPatched) {
            this._origSend = socket.send.bind(socket);
            const origSend = this._origSend;
            const self = this;

            socket.send = function (op, data) {
                if (op === 4 && data && typeof data === "object") {
                    window._lastOp4Payload = { ...data };

                    if (window.fakeVoiceConfig.fakeMute) {
                        data.self_mute = true;
                    }
                    if (window.fakeVoiceConfig.fakeDeafen) {
                        data.self_deaf = true;
                        data.self_mute = true;
                    }

                    self._updateStatus("Sincronizado", "ok");
                }

                return origSend(op, data);
            };

            socket._fvPatched = true;
            socket._fvOriginalSend = this._origSend;
        } else {
            this._origSend = socket._fvOriginalSend || socket.send.bind(socket);
        }

        const self = this;
        const trigger = () => {
            if (!window._discordSocket) {
                self._updateStatus("Socket não encontrado", "error");
                return;
            }
            if (!window._lastOp4Payload) {
                self._updateStatus("Mute e desmute 1x no Discord", "warn");
                return;
            }

            const payload = { ...window._lastOp4Payload };
            payload.self_mute = !!(window.fakeVoiceConfig.fakeMute || window.fakeVoiceConfig.fakeDeafen);
            payload.self_deaf = !!window.fakeVoiceConfig.fakeDeafen;

            window._discordSocket.send(4, payload);
            self._updateStatus("Estado de voz enviado", "ok");
        };
        trigger._fakeVoiceOwned = true;
        window.triggerVoiceUpdate = trigger;
    }

    _unpatchGateway() {
        if (this._socket && this._origSend && this._socket._fvPatched) {
            this._socket.send = this._origSend;
            this._socket._fvPatched = false;
            delete this._socket._fvOriginalSend;
        }
    }

    _findGatewaySocket() {
        let wpRequire;
        try {
            wpRequire = window.webpackChunkdiscord_app.push([[Symbol()], {}, (r) => r]);
            window.webpackChunkdiscord_app.pop();
        } catch (e) {
            return null;
        }

        for (const mod of Object.values(wpRequire.c || {})) {
            if (!mod?.exports) continue;

            for (const key of Object.keys(mod.exports)) {
                try {
                    const exp = mod.exports[key];
                    if (exp && typeof exp.getSocket === "function") {
                        const sock = exp.getSocket();
                        if (sock && typeof sock.send === "function" && typeof sock.voiceStateUpdate === "function") {
                            return sock;
                        }
                    }
                } catch (e) {}
            }
        }

        return null;
    }

    _injectStyles() {
        const existing = document.getElementById("fv-panel-style");
        if (existing) existing.remove();

        const style = document.createElement("style");
        style.id = "fv-panel-style";
        style.textContent = `
            #fv-control-panel {
                --fv-bg: rgba(10, 14, 20, 0.96);
                --fv-bg-soft: rgba(18, 24, 34, 0.92);
                --fv-border: rgba(88, 164, 255, 0.22);
                --fv-border-strong: rgba(88, 164, 255, 0.42);
                --fv-text: #edf4ff;
                --fv-muted: #97a8bf;
                --fv-accent: #58a6ff;
                --fv-accent-2: #2f7df0;
                --fv-accent-soft: rgba(88, 164, 255, 0.12);
                --fv-success: #67d79a;
                --fv-warn: #ffcc7a;
                --fv-error: #ff7a86;
                --fv-shadow: 0 18px 48px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(88, 164, 255, 0.06), 0 10px 28px rgba(20, 60, 120, 0.22);

                position: fixed;
                width: 300px;
                background:
                    radial-gradient(120% 90% at 0% 0%, rgba(88, 164, 255, 0.12) 0%, rgba(88, 164, 255, 0) 55%),
                    linear-gradient(180deg, rgba(17, 23, 33, 0.98) 0%, var(--fv-bg) 100%);
                border: 1px solid var(--fv-border);
                border-radius: 18px;
                box-shadow: var(--fv-shadow);
                font-family: "gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif;
                color: var(--fv-text);
                z-index: 999999;
                user-select: none;
                overflow: hidden;
                backdrop-filter: blur(16px) saturate(120%);
                -webkit-backdrop-filter: blur(16px) saturate(120%);
                transform-origin: bottom left;
                animation: fv-panel-in 160ms cubic-bezier(0.2, 0.9, 0.3, 1);
            }

            @keyframes fv-panel-in {
                from {
                    opacity: 0;
                    transform: translateY(8px) scale(0.98);
                }
                to {
                    opacity: 1;
                    transform: translateY(0) scale(1);
                }
            }

            #fv-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 14px 14px 12px 14px;
                border-bottom: 1px solid rgba(255, 255, 255, 0.06);
                cursor: grab;
            }

            #fv-header:active {
                cursor: grabbing;
            }

            .fv-title {
                display: flex;
                align-items: center;
                gap: 10px;
                min-width: 0;
            }

            .fv-logo {
                width: 36px;
                height: 36px;
                border-radius: 12px;
                display: grid;
                place-items: center;
                flex: 0 0 auto;
                color: #dcebff;
                background: linear-gradient(180deg, rgba(88, 164, 255, 0.28) 0%, rgba(47, 125, 240, 0.12) 100%);
                border: 1px solid rgba(88, 164, 255, 0.24);
                box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 6px 14px rgba(30, 80, 160, 0.18);
            }

            .fv-logo svg {
                width: 18px;
                height: 18px;
                display: block;
            }

            .fv-name {
                font-size: 14px;
                font-weight: 700;
                line-height: 1.2;
                letter-spacing: 0.2px;
                color: #f4f8ff;
            }

            .fv-sub {
                margin-top: 2px;
                font-size: 11px;
                line-height: 1.2;
                color: var(--fv-muted);
                letter-spacing: 0.15px;
            }

            .fv-close-btn {
                width: 28px;
                height: 28px;
                display: grid;
                place-items: center;
                border: 1px solid transparent;
                border-radius: 9px;
                background: transparent;
                color: #aebbd0;
                cursor: pointer;
                padding: 0;
                transition: background 140ms ease, color 140ms ease, border-color 140ms ease, transform 140ms ease;
            }

            .fv-close-btn:hover {
                background: rgba(255, 255, 255, 0.06);
                border-color: rgba(255, 255, 255, 0.06);
                color: #f2f7ff;
            }

            .fv-close-btn:active {
                transform: translateY(1px);
            }

            .fv-close-btn svg {
                width: 14px;
                height: 14px;
                display: block;
            }

            #fv-body {
                padding: 12px;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }

            .fv-card {
                display: flex;
                flex-direction: column;
                gap: 2px;
                padding: 4px;
                background: rgba(255, 255, 255, 0.03);
                border: 1px solid rgba(255, 255, 255, 0.05);
                border-radius: 14px;
                box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03);
            }

            .fv-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                padding: 11px 10px;
                border-radius: 10px;
                transition: background 140ms ease;
            }

            .fv-row:hover {
                background: rgba(255, 255, 255, 0.035);
            }

            .fv-row-label {
                display: flex;
                flex-direction: column;
                gap: 3px;
                min-width: 0;
            }

            .fv-row-title {
                font-size: 13px;
                font-weight: 600;
                color: #f2f7ff;
                line-height: 1.2;
            }

            .fv-row-desc {
                font-size: 11px;
                color: var(--fv-muted);
                line-height: 1.35;
            }

            .fv-switch {
                position: relative;
                display: inline-block;
                width: 44px;
                height: 24px;
                flex: 0 0 auto;
            }

            .fv-switch input {
                opacity: 0;
                width: 0;
                height: 0;
                position: absolute;
            }

            .fv-slider {
                position: absolute;
                cursor: pointer;
                inset: 0;
                background: #202833;
                border: 1px solid rgba(255, 255, 255, 0.1);
                transition: background 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
                border-radius: 999px;
            }

            .fv-slider::before {
                content: "";
                position: absolute;
                height: 16px;
                width: 16px;
                left: 3px;
                top: 3px;
                background: #cad5e3;
                border-radius: 50%;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
                transition: transform 180ms ease, background 180ms ease;
            }

            .fv-switch:hover .fv-slider {
                border-color: rgba(255, 255, 255, 0.18);
            }

            .fv-switch input:focus-visible + .fv-slider {
                outline: 2px solid rgba(88, 164, 255, 0.35);
                outline-offset: 2px;
            }

            .fv-switch input:checked + .fv-slider {
                background: linear-gradient(180deg, #67b2ff 0%, #3b8bf2 100%);
                border-color: rgba(120, 184, 255, 0.75);
                box-shadow: 0 0 0 3px rgba(88, 164, 255, 0.1), 0 0 16px rgba(88, 164, 255, 0.22);
            }

            .fv-switch input:checked + .fv-slider::before {
                transform: translateX(20px);
                background: #ffffff;
            }

            #fv-status-wrap {
                display: flex;
                align-items: center;
                gap: 9px;
                min-height: 36px;
                padding: 9px 10px;
                background: rgba(0, 0, 0, 0.18);
                border: 1px solid rgba(255, 255, 255, 0.05);
                border-radius: 11px;
            }

            #fv-status-dot {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: #8d98a8;
                box-shadow: 0 0 0 3px rgba(141, 152, 168, 0.14);
                flex: 0 0 auto;
                transition: background 160ms ease, box-shadow 160ms ease;
            }

            #fv-status {
                font-size: 11.5px;
                line-height: 1.35;
                color: #d7e3f2;
                letter-spacing: 0.1px;
            }

            #fv-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 0 2px 2px 2px;
            }

            #fv-footer-left {
                font-size: 10px;
                line-height: 1.2;
                color: #8395ab;
                letter-spacing: 0.2px;
            }

            #fv-credit {
                font-size: 10px;
                line-height: 1.2;
                color: #8fa8c7;
                letter-spacing: 0.35px;
                text-transform: lowercase;
            }

            #fv-launcher {
                all: unset;
                box-sizing: border-box;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                position: relative;
                flex: 0 0 auto;
                padding: 0;
                margin: 0;
                border: 0;
                background: transparent;
                line-height: 0;
                -webkit-app-region: no-drag;
                transition: color 140ms ease, background-color 140ms ease, transform 80ms ease;
            }

            #fv-launcher.fv-inline {
                width: 32px !important;
                height: 32px !important;
                min-width: 32px !important;
                min-height: 32px !important;
                max-width: 32px !important;
                max-height: 32px !important;
                padding: 0 !important;
                margin: 0 !important;
                border-radius: 4px;
                color: var(--interactive-normal, #b5bac1);
                background: transparent;
                align-self: center;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 0 !important;
                flex: 0 0 32px !important;
                overflow: visible;
            }

            #fv-launcher.fv-inline:hover {
                background: var(--background-modifier-hover, rgba(79, 84, 92, 0.16));
                color: var(--interactive-hover, #dbdee1);
            }

            #fv-launcher.fv-inline:active {
                background: var(--background-modifier-active, rgba(79, 84, 92, 0.24));
                color: var(--interactive-active, #f2f3f5);
                transform: translateY(0);
            }

            #fv-launcher.fv-inline:focus-visible {
                outline: 2px solid var(--brand-500, #5865f2);
                outline-offset: 2px;
                border-radius: 4px;
            }

            #fv-launcher.fv-inline.fv-open,
            #fv-launcher.fv-inline.fv-active {
                color: #7ab8ff;
            }

            #fv-launcher.fv-inline.fv-open {
                background: var(--background-modifier-selected, rgba(79, 84, 92, 0.32));
                color: var(--interactive-active, #f2f3f5);
            }

            #fv-launcher.fv-floating {
                position: fixed;
                bottom: 92px;
                left: 88px;
                width: 40px;
                height: 40px;
                border-radius: 12px;
                color: #bfd7f7;
                background: rgba(12, 17, 24, 0.96);
                border: 1px solid rgba(88, 164, 255, 0.28);
                box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(88, 164, 255, 0.08);
                z-index: 999999;
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
            }

            #fv-launcher.fv-floating:hover {
                color: #eef6ff;
                border-color: rgba(88, 164, 255, 0.44);
                background: rgba(18, 24, 34, 0.98);
            }

            #fv-launcher svg {
                width: 20px !important;
                height: 20px !important;
                min-width: 20px;
                min-height: 20px;
                display: block !important;
                flex: 0 0 auto;
                pointer-events: none;
                margin: 0 !important;
            }

            .fv-launcher-dot {
                position: absolute;
                right: 4px;
                bottom: 4px;
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #58a6ff;
                box-shadow: 0 0 0 2px var(--background-secondary, #2b2d31);
                opacity: 0;
                transform: scale(0.5);
                transition: opacity 140ms ease, transform 140ms ease;
                pointer-events: none;
            }

            #fv-launcher.fv-active .fv-launcher-dot {
                opacity: 1;
                transform: scale(1);
            }
        `;

        document.head.appendChild(style);
        this._style = style;
    }

    _createPanel() {
        const existing = document.getElementById("fv-control-panel");
        if (existing) existing.remove();

        const panel = document.createElement("div");
        panel.id = "fv-control-panel";
        panel.style.display = "none";
        panel.innerHTML = `
            <div id="fv-header">
                <div class="fv-title">
                    <div class="fv-logo" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M12 14.5C13.933 14.5 15.5 12.933 15.5 11V6C15.5 4.067 13.933 2.5 12 2.5C10.067 2.5 8.5 4.067 8.5 6V11C8.5 12.933 10.067 14.5 12 14.5Z" stroke="currentColor" stroke-width="1.7"/>
                            <path d="M7 10.5V11C7 13.7614 9.23858 16 12 16C14.7614 16 17 13.7614 17 11V10.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                            <path d="M12 16V20M9.5 20H14.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                        </svg>
                    </div>
                    <div>
                        <div class="fv-name">Fake Voice</div>
                        <div class="fv-sub">Controle local de voz</div>
                    </div>
                </div>
                <button class="fv-close-btn" id="fv-close-btn" type="button" title="Fechar" aria-label="Fechar painel">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                        <path d="M7 7L17 17M17 7L7 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                    </svg>
                </button>
            </div>
            <div id="fv-body">
                <div class="fv-card">
                    <div class="fv-row">
                        <div class="fv-row-label">
                            <span class="fv-row-title">Fake Mute</span>
                            <span class="fv-row-desc">Mostra seu microfone como mutado</span>
                        </div>
                        <label class="fv-switch">
                            <input type="checkbox" id="fv-toggle-mute" ${window.fakeVoiceConfig.fakeMute ? "checked" : ""}>
                            <span class="fv-slider"></span>
                        </label>
                    </div>
                    <div class="fv-row">
                        <div class="fv-row-label">
                            <span class="fv-row-title">Fake Deafen</span>
                            <span class="fv-row-desc">Mostra você como ensurdecido</span>
                        </div>
                        <label class="fv-switch">
                            <input type="checkbox" id="fv-toggle-deafen" ${window.fakeVoiceConfig.fakeDeafen ? "checked" : ""}>
                            <span class="fv-slider"></span>
                        </label>
                    </div>
                </div>
                <div id="fv-status-wrap">
                    <span id="fv-status-dot" aria-hidden="true"></span>
                    <span id="fv-status">Inicializando...</span>
                </div>
                <div id="fv-footer">
                    <span id="fv-footer-left">estado local</span>
                    <span id="fv-credit">btc</span>
                </div>
            </div>
        `;

        document.body.appendChild(panel);
        this._panel = panel;

        const muteToggle = panel.querySelector("#fv-toggle-mute");
        const deafenToggle = panel.querySelector("#fv-toggle-deafen");
        const closeBtn = panel.querySelector("#fv-close-btn");
        const header = panel.querySelector("#fv-header");

        muteToggle.addEventListener("change", (e) => {
            window.fakeVoiceConfig.fakeMute = !!e.target.checked;

            if (!window.fakeVoiceConfig.fakeMute) {
                window.fakeVoiceConfig.fakeDeafen = false;
                deafenToggle.checked = false;
            }

            this._syncLauncherState();
            if (typeof window.triggerVoiceUpdate === "function") window.triggerVoiceUpdate();
        });

        deafenToggle.addEventListener("change", (e) => {
            window.fakeVoiceConfig.fakeDeafen = !!e.target.checked;

            if (window.fakeVoiceConfig.fakeDeafen) {
                window.fakeVoiceConfig.fakeMute = true;
                muteToggle.checked = true;
            }

            this._syncLauncherState();
            if (typeof window.triggerVoiceUpdate === "function") window.triggerVoiceUpdate();
        });

        closeBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            this._closePanel();
        });

        header.addEventListener("mousedown", (e) => {
            if (e.target.closest("button")) return;
            if (!this._panel) return;

            this._isDragging = true;
            const rect = this._panel.getBoundingClientRect();
            this._dragOffsetX = e.clientX - rect.left;
            this._dragOffsetY = e.clientY - rect.top;
            this._panel.style.left = `${rect.left}px`;
            this._panel.style.top = `${rect.top}px`;
            this._panel.style.right = "auto";
            this._panel.style.bottom = "auto";
            e.preventDefault();
        });
    }

    _bindGlobalHandlers() {
        this._handlers = {
            mousemove: (e) => {
                if (!this._isDragging || !this._panel || this._panel.style.display === "none") return;

                const maxLeft = window.innerWidth - this._panel.offsetWidth - 8;
                const maxTop = window.innerHeight - this._panel.offsetHeight - 8;
                const nextLeft = Math.min(Math.max(8, e.clientX - this._dragOffsetX), Math.max(8, maxLeft));
                const nextTop = Math.min(Math.max(8, e.clientY - this._dragOffsetY), Math.max(8, maxTop));

                this._panel.style.left = `${Math.round(nextLeft)}px`;
                this._panel.style.top = `${Math.round(nextTop)}px`;
            },

            mouseup: () => {
                this._isDragging = false;
            },

            mousedown: (e) => {
                if (!this._panel || !this._launcher) return;
                if (this._panel.style.display === "none") return;
                if (this._panel.contains(e.target) || this._launcher.contains(e.target)) return;
                this._closePanel();
            },

            keydown: (e) => {
                if (e.key === "Escape") this._closePanel();
            },

            resize: () => {
                if (this._panel && this._panel.style.display !== "none") {
                    this._positionPanel();
                }
            }
        };

        document.addEventListener("mousemove", this._handlers.mousemove);
        document.addEventListener("mouseup", this._handlers.mouseup);
        document.addEventListener("mousedown", this._handlers.mousedown);
        document.addEventListener("keydown", this._handlers.keydown);
        window.addEventListener("resize", this._handlers.resize);
    }

            _ensureLauncherContent(launcher) {
        if (!launcher) return;
        if (!launcher.querySelector('svg') || !launcher.querySelector('.fv-launcher-dot')) {
            launcher.innerHTML = this._getLauncherIconMarkup();
        }
    }

    _copyDiscordButtonClasses(launcher, anchor) {
        if (!launcher || !anchor) return;
        const keep = new Set(Array.from(launcher.classList).filter((cls) => cls.startsWith('fv-')));
        launcher.className = '';
        keep.forEach((cls) => launcher.classList.add(cls));

        Array.from(anchor.classList).forEach((cls) => {
            if (!cls.startsWith('fv-')) launcher.classList.add(cls);
        });
    }

    _applyLauncherClasses(launcher, inline) {
        if (!launcher) return;
        launcher.classList.toggle('fv-inline', !!inline);
        launcher.classList.toggle('fv-floating', !inline);
    }

    _findMicAnchor() {
        const selectors = [
            'button[aria-label="Mute"]',
            'button[aria-label="Unmute"]',
            'button[aria-label*="Mute" i]',
            'button[aria-label*="Unmute" i]',
            'button[aria-label*="Turn Off Microphone" i]',
            'button[aria-label*="Turn On Microphone" i]',
            'button[aria-label*="Desativar microfone" i]',
            'button[aria-label*="Ativar microfone" i]',
            'button[aria-label*="Silenciar" i]',
            'button[aria-label*="microfone" i]'
        ];

        for (const selector of selectors) {
            const btn = document.querySelector(selector);
            if (!btn) continue;

            const bySection = btn.closest('section[aria-label="User area"]') || btn.closest('[class*="panels"]');
            const container = btn.closest('[class*="buttons"]') || btn.parentElement;
            if (container) {
                const settings = container.querySelector('button[aria-label*="User Settings" i], button[aria-label*="Configura" i]');
                if (settings) {
                    return {
                        anchor: settings,
                        container,
                        place: 'before'
                    };
                }
                return {
                    anchor: btn,
                    container,
                    place: 'after'
                };
            }

            if (bySection) {
                const buttons = bySection.querySelector('[class*="buttons"]');
                if (buttons) {
                    const settings = buttons.querySelector('button[aria-label*="User Settings" i], button[aria-label*="Configura" i]');
                    if (settings) return { anchor: settings, container: buttons, place: 'before' };
                    return { anchor: btn, container: buttons, place: 'after' };
                }
            }
        }

        const settingsBtn = document.querySelector('button[aria-label*="User Settings" i], button[aria-label*="Configura" i]');
        if (settingsBtn && settingsBtn.parentElement) {
            return { anchor: settingsBtn, container: settingsBtn.parentElement, place: 'before' };
        }

        return null;
    }

                _getLauncherIconMarkup() {
        return '\n            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="display:block;flex:0 0 auto;pointer-events:none;">\n                <path d="M12 3.25C10.2051 3.25 8.75 4.70507 8.75 6.5V11C8.75 12.7949 10.2051 14.25 12 14.25C13.7949 14.25 15.25 12.7949 15.25 11V6.5C15.25 4.70507 13.7949 3.25 12 3.25Z" stroke="currentColor" stroke-width="1.6"/>\n                <path d="M6.75 10.5V11C6.75 13.8995 9.10051 16.25 12 16.25C14.8995 16.25 17.25 13.8995 17.25 11V10.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>\n                <path d="M12 16.25V19.25" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>\n                <path d="M9.25 19.25H14.75" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>\n            </svg>\n            <span class="fv-launcher-dot"></span>\n        ';
    }
    _buildLauncher() {
        const launcher = document.createElement("button");
        launcher.id = "fv-launcher";
        launcher.type = "button";
        launcher.title = "Fake Voice";
        launcher.setAttribute("aria-label", "Abrir Fake Voice");
        launcher.setAttribute("aria-pressed", "false");
        launcher.innerHTML = this._getLauncherIconMarkup();

        launcher.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            this._togglePanel();
        });

        return launcher;
    }

    _mountLauncher() {
        const anchorInfo = this._findMicAnchor();
        const existing = document.getElementById("fv-launcher");

        if (existing) {
            const isInline = existing.classList.contains("fv-inline");
            const shouldInline = !!anchorInfo;
            if ((shouldInline && !isInline) || (!shouldInline && isInline)) {
                existing.remove();
            } else {
                this._launcher = existing;
                this._ensureLauncherContent(existing);
                this._applyLauncherClasses(existing, shouldInline);
                if (shouldInline && anchorInfo && anchorInfo.anchor && anchorInfo.anchor.parentElement) {
                    this._copyDiscordButtonClasses(existing, anchorInfo.anchor);
                    const targetAnchor = anchorInfo.anchor;
                    if (anchorInfo.place === "before") {
                        if (existing.nextElementSibling !== targetAnchor) {
                            targetAnchor.insertAdjacentElement("beforebegin", existing);
                        }
                    } else if (anchorInfo.place === "after") {
                        if (targetAnchor.nextElementSibling !== existing) {
                            targetAnchor.insertAdjacentElement("afterend", existing);
                        }
                    }
                }
                if (!existing._fvBound) {
                    existing.addEventListener("click", (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        this._togglePanel();
                    });
                    existing._fvBound = true;
                }
                this._syncLauncherState();
                return;
            }
        }

        const launcher = this._buildLauncher();

        if (anchorInfo && anchorInfo.anchor && anchorInfo.anchor.parentElement) {
            this._applyLauncherClasses(launcher, true);
            this._copyDiscordButtonClasses(launcher, anchorInfo.anchor);
            if (anchorInfo.place === "before") {
                anchorInfo.anchor.insertAdjacentElement("beforebegin", launcher);
            } else {
                anchorInfo.anchor.insertAdjacentElement("afterend", launcher);
            }
        } else {
            this._applyLauncherClasses(launcher, false);
            document.body.appendChild(launcher);
        }

        this._launcher = launcher;
        this._syncLauncherState();
    }

    _observeLauncher() {
        this._observer = new MutationObserver(() => {
            if (this._mountQueued) return;

            const launcher = document.getElementById("fv-launcher");
            const anchor = this._findMicAnchor();

            if (launcher && anchor && launcher.classList.contains("fv-inline")) return;
            if (launcher && !anchor && launcher.classList.contains("fv-floating")) return;

            this._mountQueued = true;
            requestAnimationFrame(() => {
                this._mountQueued = false;
                this._mountLauncher();
            });
        });

        this._observer.observe(document.body, { childList: true, subtree: true });
    }

        _syncLauncherState() {
        const launcher = this._launcher || document.getElementById("fv-launcher");
        if (!launcher) return;

        const active = !!(window.fakeVoiceConfig.fakeMute || window.fakeVoiceConfig.fakeDeafen);
        const open = !!(this._panel && this._panel.style.display !== "none");

        launcher.classList.toggle("fv-active", active);
        launcher.classList.toggle("fv-open", open);
        launcher.setAttribute("aria-pressed", open ? "true" : "false");
        launcher.title = active ? "Fake Voice (ativo)" : "Fake Voice";
    }

    _positionPanel() {
        if (!this._panel || !this._launcher) return;

        const wasHidden = this._panel.style.display === "none";
        if (wasHidden) {
            this._panel.style.display = "block";
            this._panel.style.visibility = "hidden";
        }

        const panelWidth = this._panel.offsetWidth || 300;
        const panelHeight = this._panel.offsetHeight || 260;
        const rect = this._launcher.getBoundingClientRect();

        let left = rect.left + (rect.width / 2) - (panelWidth / 2);
        let top = rect.top - panelHeight - 12;

        if (top < 8) top = rect.bottom + 12;
        if (left + panelWidth > window.innerWidth - 8) left = window.innerWidth - panelWidth - 8;
        if (left < 8) left = 8;

        this._panel.style.left = `${Math.round(left)}px`;
        this._panel.style.top = `${Math.round(top)}px`;
        this._panel.style.right = "auto";
        this._panel.style.bottom = "auto";
        this._panel.style.visibility = "visible";

        if (wasHidden) {
            this._panel.style.display = "none";
        }
    }

    _openPanel() {
        if (!this._panel) return;
        this._panel.style.display = "block";
        this._positionPanel();
        this._launcher?.classList.add("fv-open");
    }

    _closePanel() {
        if (!this._panel) return;
        this._panel.style.display = "none";
        this._launcher?.classList.remove("fv-open");
        this._isDragging = false;
    }

    _togglePanel() {
        if (!this._panel) return;
        if (this._panel.style.display === "none") this._openPanel();
        else this._closePanel();
    }

    _updateStatus(message, tone) {
        const status = this._panel?.querySelector("#fv-status") || document.getElementById("fv-status");
        const dot = this._panel?.querySelector("#fv-status-dot") || document.getElementById("fv-status-dot");
        if (!status || !dot) return;

        const tones = {
            ok: { color: "#67d79a", glow: "rgba(103, 215, 154, 0.18)" },
            warn: { color: "#ffcc7a", glow: "rgba(255, 204, 122, 0.18)" },
            error: { color: "#ff7a86", glow: "rgba(255, 122, 134, 0.18)" },
            idle: { color: "#8d98a8", glow: "rgba(141, 152, 168, 0.14)" }
        };

        const current = tones[tone] || tones.idle;
        status.textContent = message;
        dot.style.background = current.color;
        dot.style.boxShadow = `0 0 0 3px ${current.glow}`;
    }

    _refreshStatus() {
        if (window._discordSocket && window._lastOp4Payload) {
            this._updateStatus("Sincronizado", "ok");
        } else if (window._discordSocket) {
            this._updateStatus("Mute e desmute 1x no Discord", "warn");
        } else {
            this._updateStatus("Socket não encontrado", "error");
        }
    }
};
