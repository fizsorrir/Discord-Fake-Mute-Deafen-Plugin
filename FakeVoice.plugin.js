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
        if (this._layoutObserver) {
            this._layoutObserver.disconnect();
            this._layoutObserver = null;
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
                self._updateStatus("Socket nÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¾ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â£o encontrado", "error");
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
                width: min(300px, calc(100vw - 16px));
                max-width: calc(100vw - 16px);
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
                gap: 10px;
                padding: 14px 14px 12px 14px;
                border-bottom: 1px solid rgba(255, 255, 255, 0.06);
                cursor: grab;
                min-width: 0;
            }

            #fv-header:active {
                cursor: grabbing;
            }

            .fv-title {
                display: flex;
                align-items: center;
                gap: 10px;
                min-width: 0;
                flex: 1 1 auto;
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
                min-width: 28px;
                min-height: 28px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid transparent;
                border-radius: 9px;
                background: transparent;
                color: #aebbd0;
                cursor: pointer;
                padding: 0;
                margin-left: auto;
                flex: 0 0 auto;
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
                max-height: min(70vh, 420px);
                overflow: auto;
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
                box-sizing: border-box;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                position: relative;
                padding: 0;
                margin: 0;
                border: 0;
                background: transparent;
                line-height: 0;
                -webkit-app-region: no-drag;
                transition: color 140ms ease, background-color 140ms ease, transform 80ms ease;
                font: inherit;
                outline: none;
            }

            #fv-launcher.fv-inline {
                width: var(--custom-channel-status-icon-size, 32px) !important;
                height: var(--custom-channel-status-icon-size, 32px) !important;
                min-width: 24px !important;
                min-height: var(--custom-channel-status-icon-size, 32px) !important;
                max-width: var(--custom-channel-status-icon-size, 32px) !important;
                max-height: var(--custom-channel-status-icon-size, 32px) !important;
                padding: 0 !important;
                margin: 0 !important;
                border-radius: var(--radius-sm, 4px);
                color: var(--interactive-normal, #b5bac1);
                background: transparent;
                align-self: center;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 0 !important;
                flex: 0 1 auto !important;
                overflow: visible;
            }

            /* keep icon aligned when Discord wraps buttons / resizes the DM panel */
            [class*='buttons__'] > #fv-launcher.fv-inline,
            [class*='buttons_'] > #fv-launcher.fv-inline,
            [class*='buttons'] > #fv-launcher.fv-inline {
                margin: 0 !important;
                flex: 0 1 auto !important;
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
                min-width: 20px !important;
                min-height: 20px !important;
                display: block !important;
                flex: 0 0 auto;
                pointer-events: none;
                margin: 0 !important;
            }

            #fv-launcher.fv-inline.fv-compact {
                width: 28px !important;
                min-width: 28px !important;
                max-width: 28px !important;
                height: 28px !important;
                min-height: 28px !important;
                max-height: 28px !important;
            }
            #fv-launcher.fv-inline.fv-compact svg {
                width: 20px !important;
                height: 20px !important;
                min-width: 20px !important;
                min-height: 20px !important;
            }

            .fv-launcher-dot {
                position: absolute;
                right: 2px;
                bottom: 2px;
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

        // keep panel anchored when the user-area buttons reflow (DM width changes / Discord relayout)
        this._layoutObserver = new ResizeObserver(() => {
            this._refreshLayoutObserverTarget();
            if (this._panel && this._panel.style.display !== "none") this._positionPanel();
            this._syncLauncherState();
            // if the row reflowed and our button got misplaced, remount on next frame
            if (!this._mountQueued) {
                const launcher = document.getElementById("fv-launcher");
                const anchorInfo = this._findMicAnchor();
                const anchorEl = this._getAnchorElement(anchorInfo);
                const misplaced = launcher && anchorEl && launcher.classList.contains('fv-inline') && (
                    (anchorInfo?.place === 'before' ? launcher.nextElementSibling !== anchorEl : anchorEl.nextElementSibling !== launcher)
                );
                if (misplaced || (launcher && anchorEl && !launcher.classList.contains('fv-inline')) || (!launcher && anchorEl)) {
                    this._mountQueued = true;
                    requestAnimationFrame(() => { this._mountQueued = false; this._mountLauncher(); });
                }
            }
        });
        const buttons = this._getButtonsContainer();
        if (buttons) {
            this._layoutObserver.observe(buttons);
            this._buttonsObserved = buttons;
        }
        const panels = document.querySelector('[class*="panels_"]') || document.querySelector('[class*="panels"]');
        if (panels && panels !== buttons) this._layoutObserver.observe(panels);

    }

    _getLauncherIconMarkup() {
        // Ghost icon (same 20x20 size as Discord mic/deafen icons, tight viewBox for visual match)
        return `
            <svg viewBox="2.2 1.2 19.6 20.6" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false" style="display:block;pointer-events:none;">
                <path d="M12 1.8C7.36 1.8 3.6 5.56 3.6 10.2v10.05c0 .88.99 1.39 1.72.91l1.83-1.22c.29-.19.66-.16.91.09l1.26 1.18c.37.34.94.34 1.31 0L12 19.9l1.37 1.31c.37.34.94.34 1.31 0l1.26-1.18c.25-.25.62-.28.91-.09l1.83 1.22c.73.48 1.72-.03 1.72-.91V10.2c0-4.64-3.76-8.4-8.4-8.4Zm-2.55 7.05a1.65 1.65 0 1 1 0 3.3 1.65 1.65 0 0 1 0-3.3Zm5.1 0a1.65 1.65 0 1 1 0 3.3 1.65 1.65 0 0 1 0-3.3Z"/>
            </svg>
            <span class="fv-launcher-dot"></span>
        `;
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
        this._syncLauncherCompact(launcher);
    }

    _syncLauncherCompact(launcher) {
        if (!launcher || !launcher.classList.contains('fv-inline')) {
            launcher?.classList?.remove?.('fv-compact');
            return;
        }
        const container = launcher.closest('[class*="buttons__"]') || launcher.closest('[class*="buttons_"]') || launcher.closest('[class*="buttons"]') || launcher.parentElement;
        if (!container) {
            launcher.classList.remove('fv-compact');
            return;
        }
        const visibleButtons = Array.from(container.querySelectorAll('button, [role="button"]')).filter((el) => {
            const rect = el.getBoundingClientRect?.();
            return !!rect && rect.width > 0 && rect.height > 0;
        });
        // when the DM panel is narrow there are many buttons packed together; shrink a bit so nothing clips
        const tight = visibleButtons.length >= 5 || container.getBoundingClientRect().width < 210;
        launcher.classList.toggle('fv-compact', tight);
    }

    _findMicAnchor() {
        const selectors = [
            'button[aria-label="Mute"]',
            'button[aria-label="Unmute"]',
            'button[aria-label="Desativar microfone"]',
            'button[aria-label="Ativar microfone"]',
            'button[aria-label*="Mute" i]',
            'button[aria-label*="Unmute" i]',
            'button[aria-label*="microfone" i]'
        ];

        for (const selector of selectors) {
            const btn = document.querySelector(selector);
            if (!btn) continue;

            const container = btn.closest('[class*="buttons__"]')
                || btn.closest('[class*="buttons_"]')
                || btn.closest('[class*="buttons"]')
                || btn.parentElement;

            const settings = container
                ? (container.querySelector('button[aria-label*="User Settings" i]')
                    || container.querySelector('button[aria-label*="Configura" i]')
                    || container.querySelector('button[aria-label*="Settings" i]'))
                : null;

            if (settings && settings.parentElement === btn.parentElement) {
                return { anchor: settings, container, place: 'before' };
            }
            return { anchor: btn, container, place: 'after' };
        }

        // fallback: settings gear in the account area
        const settingsBtn = document.querySelector('[class*="panels"] button[aria-label*="User Settings" i], [class*="panels"] button[aria-label*="Configura" i], [class*="panels"] button[aria-label*="Settings" i]');
        if (settingsBtn) {
            const container = settingsBtn.closest('[class*="buttons__"]') || settingsBtn.closest('[class*="buttons_"]') || settingsBtn.closest('[class*="buttons"]') || settingsBtn.parentElement;
            return { anchor: settingsBtn, container, place: 'before' };
        }

        return null;
    }

    _getAnchorElement(anchorInfo) {
        if (!anchorInfo) return null;
        if (anchorInfo instanceof Element) return anchorInfo;
        return anchorInfo.anchor || null;
    }

    _getButtonsContainer() {
        const anchorInfo = this._findMicAnchor();
        const anchorEl = this._getAnchorElement(anchorInfo);
        return anchorEl?.closest?.('[class*="buttons__"]')
            || anchorEl?.closest?.('[class*="buttons_"]')
            || anchorEl?.closest?.('[class*="buttons"]')
            || anchorEl?.parentElement
            || document.querySelector('[class*="panels"] [class*="buttons__"]')
            || document.querySelector('[class*="panels"] [class*="buttons_"]')
            || document.querySelector('[class*="panels"] [class*="buttons"]')
            || null;
    }

    _refreshLayoutObserverTarget() {
        if (!this._layoutObserver) return;
        const buttons = this._getButtonsContainer();
        if (buttons && buttons !== this._buttonsObserved) {
            try { this._layoutObserver.observe(buttons); } catch {}
            this._buttonsObserved = buttons;
        }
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
        const anchorEl = this._getAnchorElement(anchorInfo);
        const existing = document.getElementById("fv-launcher");

        if (existing) {
            const shouldInline = !!anchorEl;
            const isInline = existing.classList.contains("fv-inline");
            if ((shouldInline && !isInline) || (!shouldInline && isInline)) {
                existing.remove();
            } else {
                this._launcher = existing;
                this._ensureLauncherContent(existing);
                this._applyLauncherClasses(existing, shouldInline);
                if (shouldInline && anchorEl && anchorEl.parentElement) {
                    this._copyDiscordButtonClasses(existing, anchorEl);
                    const place = anchorInfo?.place || 'after';
                    if (place === 'before') {
                        if (existing.nextElementSibling !== anchorEl) anchorEl.insertAdjacentElement('beforebegin', existing);
                    } else {
                        if (anchorEl.nextElementSibling !== existing) anchorEl.insertAdjacentElement('afterend', existing);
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

        if (anchorEl && anchorEl.parentElement) {
            this._applyLauncherClasses(launcher, true);
            this._copyDiscordButtonClasses(launcher, anchorEl);
            const place = anchorInfo?.place || 'after';
            if (place === 'before') anchorEl.insertAdjacentElement('beforebegin', launcher);
            else anchorEl.insertAdjacentElement('afterend', launcher);
        } else {
            this._applyLauncherClasses(launcher, false);
            document.body.appendChild(launcher);
        }

        this._launcher = launcher;
        this._syncLauncherState();
    }

    _observeLauncher() {
        this._observer = new MutationObserver(() => {
            if (this._mountQueued || this._syncingLauncher) return;

            const launcher = document.getElementById("fv-launcher");
            const anchorInfo = this._findMicAnchor();
            const anchorEl = this._getAnchorElement(anchorInfo);

            const inlineOk = launcher && anchorEl && launcher.classList.contains("fv-inline") && launcher.isConnected;
            const floatingOk = launcher && !anchorEl && launcher.classList.contains("fv-floating") && launcher.isConnected;

            // if inline but attached to wrong container/order when layout changes, remount
            let misplaced = false;
            if (inlineOk && anchorEl && anchorEl.parentElement) {
                const place = anchorInfo?.place || 'after';
                misplaced = place === 'before'
                    ? launcher.nextElementSibling !== anchorEl
                    : anchorEl.nextElementSibling !== launcher;
            }

            if ((inlineOk && !misplaced) || floatingOk) {
                // keep classes/size in sync without causing mutation loops
                if (inlineOk) {
                    this._syncingLauncher = true;
                    try {
                        this._copyDiscordButtonClasses(launcher, anchorEl);
                        this._syncLauncherCompact(launcher);
                    } finally {
                        this._syncingLauncher = false;
                    }
                }
                return;
            }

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
        this._syncLauncherCompact(launcher);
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