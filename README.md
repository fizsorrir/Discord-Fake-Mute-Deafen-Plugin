# Discord-Fake-Mute-Deafen-Plugin

A BetterDiscord plugin that simulates mute/deafen state in Discord (fake mute / fake deafen), with a discreet button next to the microphone control.

## What it does

- Adds a small icon next to the microphone button.
- Opens a compact panel when you click the icon.
- Lets you toggle:
  - **Fake Mute**: shows your microphone as muted.
  - **Fake Deafen**: shows you as deafened (and also muted).
- Clean blue UI.
- Panel credit: `btc`.

## Injector (CMD)

This repo includes a simple injector to install the plugin into BetterDiscord.

### Files

- `inject.cmd` - launcher (double-click this)
- `inject.ps1` - injector logic
- `FakeVoice.plugin.js` - the plugin

### How to use

1. Download this repo (or the plugin + injector files) and keep them in the same folder.
2. Double-click `inject.cmd`.
3. Choose a target:
   - Discord Stable
   - Discord Canary
   - Discord PTB
   - Discord Development
   - Discord Portable / Custom path
   - All detected Discord installs
4. Restart Discord and enable the plugin in BetterDiscord.

The injector copies every `*.plugin.js` file from its folder into `%APPDATA%\BetterDiscord\plugins`, so you can reuse it for future plugins too.

## Manual Installation (BetterDiscord)

1. Download the [`FakeVoice.plugin.js`](./FakeVoice.plugin.js) file.
2. In Discord, open **User Settings**.
3. Go to **Plugins** (BetterDiscord).
4. Click **Open Plugins Folder**.
5. Place the `FakeVoice.plugin.js` file in that folder.
6. Enable the plugin in the list.

## Usage

1. Join a voice channel.
2. Click the Fake Voice icon next to the microphone.
3. Enable **Fake Mute** or **Fake Deafen**.
4. If the status asks for sync, mute/unmute once in Discord.

## Notes

- Requires BetterDiscord installed on the target Discord build.
- The injector installs plugin files; it does not patch Discord binaries.
- The plugin is JavaScript (BetterDiscord plugin format) and works on current Discord desktop builds, including newer builds with Rust-based components, as long as BetterDiscord is supported.
- If Discord updates its internals, the plugin may need adjustments.
- Use at your own risk.

## Credits

- `btc`

