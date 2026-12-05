# TWiT Player for LG webOS
Independent, unofficial TV app by Dan Merchant, adapted from [TwitPlayer](https://github.com/idanno/TwitPlayer) at commit `9fc9c47`. No affiliation with or support from TWiT. The app is free, has no login or analytics, and does not bundle any video. See [TWiT's developer guidelines](https://twit.tv/about/developer-guidelines).

## Install on an LG TV
1. Download `com.danmerchant.twitplayer_1.0.0_all.ipk` to a computer on the same network as the TV.
2. If that TV is already paired with [Device Manager for webOS](https://github.com/webosbrew/dev-manager-desktop), select the TV and install the local IPK in **Apps**. Alternatively, follow [LG’s Developer Mode setup](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app), then run `ares-install -d myTV com.danmerchant.twitplayer_1.0.0_all.ipk` on the paired computer. Neither route requires making changes to the firmware.
3. Open **TWiT Player**, choose **Latest** or **Shows**, and play a public episode. Check that the episode plays for 30 seconds, that skip works, and that Back returns to the episode. Reopen it to check Resume. If the app says it is showing a catalogue snapshot, note the exact LG model and firmware and retry once.

Arrow keys and OK select items. Back closes the player, then backs out of the episode. While watching, press OK or an arrow key to wake the controls. Public recorded video only; Club TWiT and live broadcasts are not included, just as in the current Apple app.

## Target and network behavior
- webOS 3.x (Chromium 38 / Node 0.12); no frameworks, JavaScript modules or CSS Grid.
- A bundled JS service requests only documented catalogue endpoints at `api.twit.tv`, because the public API did not return a browser CORS header. The TV's native video element plays the publisher’s original HTTPS MP4 or HLS URLs directly.
- If live catalogue refresh fails, the app shows a clearly dated snapshot of recent episodes, shows, and recent episodes for six shows. Playback still requires internet. On older firmware, the final proof is that the installed app can refresh and that the native video engine can open the publisher’s redirect chain with the TV’s HTTPS trust store. This has not yet been tested on the physical TV.

## Build and validate
With [LG’s webOS CLI](https://webostv.developer.lge.com/develop/tools/cli-installation) installed, run this inside `webos/`:
```sh
node tests/models.test.js
mkdir -p dist
ares-package app service/com.danmerchant.twitplayer.catalog -o dist
```
`tools/snapshot.js SHOWS_JSON LATEST_JSON [SHOW_ID SHOW_EPISODES_JSON ...]` regenerates `app/snapshot.js` from official public API responses. Use `tests/browser.test.js` with Playwright and Chromium installed for a desktop simulation of the remote, player and service. The simulation is not a substitute for a webOS 3.x device test.
