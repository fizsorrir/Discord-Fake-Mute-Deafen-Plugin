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

## Installation (BetterDiscord)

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

- The plugin intercepts the voice state payload sent by the client to apply the state flags.
- If Discord updates its internals, the plugin may need adjustments.
- Use at your own risk.

## Credits

- `btc`
