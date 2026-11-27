# DualSense OBS Overlay

This OBS overlay has the same feel as the controller diagrams in PS5 game tutorials and on-screen prompts. It shows button presses, stick movement, and trigger pressure as you play. With WebHID, it also shows two-finger touchpad trails.

<img src="docs/preview.webp" width="900" alt="DualSense overlay at rest on the left. On the right, Cross and R2 are pressed and the left stick is tilted.">

[Open the configuration page](https://litomore.github.io/dualsense-obs-overlay/) · [Open the transparent overlay](https://litomore.github.io/dualsense-obs-overlay/overlay.html)

Both pages also work offline. Download or clone the repository and open `overlay/preview.html` or `overlay/overlay.html` directly.

The original code and documentation are licensed under the MIT License. Third-party artwork and trademarks belong to their respective rights holders. [MIT License](LICENSE) · [Artwork and trademark notice](NOTICE.md)

## Set up the OBS browser source

1. Open the configuration page, leave **Input** on **Gamepad API**, and choose whether to **Show PS logo**. Right-click **Open transparent overlay** and copy its link.
2. In OBS, add a **Browser** source, clear **Local file**, and paste the link into **URL**. Set the size to **400 × 300** and clear **Custom CSS**.
3. Press a physical controller button. The overlay shows the first connected controller by default.

To change settings on the overlay, right-click the Browser source in OBS, select **Interact**, then click the illustrated touchpad. Choose the input API, controller slot, PS logo, or green background and select **Apply**. Leave the slot empty for automatic selection. The panel stays hidden during normal use, including when the controller disconnects. While open, it is visible in the source.

OBS remembers your choices for each source URL when browser storage is available. Sources with the same URL share those saved settings. Copy **Overlay URL** from the panel to reuse the configuration elsewhere.

Existing local OBS sources should point to `overlay/overlay.html` after updating. Keep any query parameters from the old URL.

## Choose an input API

| Input | What this overlay displays | How to use it in OBS |
| --- | --- | --- |
| Gamepad API (default) | Buttons, sticks, triggers, and a touchpad click when the browser maps it as a button. Finger positions and swipe trails require WebHID in this overlay. | Use the transparent overlay URL directly in a Browser source. Press a controller button to activate input. |
| WebHID | Buttons, sticks, triggers, touchpad clicks, and up to two finger positions and trails on supported controllers. | Open the WebHID overlay in desktop Chrome or Edge, authorize the controller there, and capture the window in OBS. |

Xbox and third-party XInput gamepads can use the default Gamepad API when the browser supplies a standard mapping. For WebHID, choose **Connect WebHID controller** and select the gamepad. The overlay reads Xbox Wireless Bluetooth layouts and compatible XUSB gamepad HID layouts. A/B/X/Y light ×/○/□/△ on the DualSense artwork. If the controller is missing from the picker or its HID layout is unsupported, select **Gamepad API**.

Some XUSB drivers combine LT and RT into one centered HID axis. On those devices the overlay shows the difference in pressure. Choose Gamepad API for independent triggers when the browser exposes both. [Microsoft’s XUSB gamepad mapping](https://learn.microsoft.com/en-us/windows/win32/xinput/directinput-and-xusb-devices#gamepad)

OBS Browser Source’s **Page permissions** control access to OBS itself. We found no supported HID device chooser in the browser source shipped with OBS Studio 33.0.3. WebHID’s first connection requires the browser reading the device to grant access. A grant in Chrome applies to that browser profile and origin. [OBS Browser Source](https://obsproject.com/kb/browser-source) · [OBS browser permission handler](https://github.com/obsproject/obs-browser/blob/08a0ada1d77b7003735823ff07cf1be1fb427ac1/browser-client.cpp#L316-L329) · [Chrome WebHID guide](https://developer.chrome.com/docs/capabilities/hid)

For touch trails in OBS, open the green-background overlay in Chrome or Edge, click the illustrated touchpad, and select **Connect WebHID controller**. Close the panel after pairing. In OBS, capture the browser window, crop to the controller area, and apply a green **Chroma Key** filter. [Open WebHID overlay for window capture](https://litomore.github.io/dualsense-obs-overlay/overlay.html?input=hid&chroma=1)

## Overlay URL options

| Overlay URL | Effect |
| --- | --- |
| `overlay.html` | Gamepad API input and a neutral, capsule-shaped center button |
| `overlay.html?logo=1` | Show the PlayStation logo. Use `?logo=0` for the neutral button. |
| `overlay.html?input=gamepad&p=2` | Read the browser’s second gamepad slot. Gamepad API is the default when you omit `input`. |
| `overlay.html?input=hid` | Read WebHID reports, including touchpad coordinates on supported controllers. |
| `overlay.html?chroma=1` | Use a green background for chroma key window capture. |

For example, a repository extracted to `C:\Overlays` can use `file:///C:/Overlays/overlay/overlay.html?logo=1`. The configuration page includes the selected input and logo in its overlay link. To change an existing OBS source, edit its URL.

The overlay samples input on a timer and can also redraw when WebHID reports arrive. It synchronizes when the page becomes visible again. Browsers may throttle background timers. If **Shutdown source when not visible** is enabled in OBS, sampling stops while the source is shut down.

## Preview and skins

| Use | File |
| --- | --- |
| Transparent overlay | Open `overlay/overlay.html` locally |
| Manual testing | Open `overlay/preview.html` to test buttons and sliders or drag across the touchpad |
| Classic Gamepad Viewer | [Setup instructions](docs/USAGE.txt) |
| Classic CSS with neutral center button | [Neutral skin](skins/without-ps-logo/skin.css) |
| Classic CSS with PS logo | [PS logo skin](skins/with-ps-logo/skin.css) |

Pressing L3 or R3 lights the fixed rim around that stick. The cap changes color with stick deflection. WebHID touchpad tracking supports DualSense, DualSense Edge, and both generations of DualShock 4. A touchpad click highlights the whole pad. Touching or swiping draws a separate contact and trail for each finger. If the page keeps waiting for Bluetooth touch coordinates, try USB.

Simulated USB and Bluetooth reports have been used to verify buttons, triggers, two-finger input, disconnection, and reconnection. Testing a physical controller alongside a specific game is still pending. When reporting an issue, include the controller model, connection type, OS, browser, OBS version, and steps to reproduce it.

## Edit and package

- The standalone pages embed the shared controller logic and the Xbox HID report reader. [Controller and rendering](src/controller.js) · [Xbox HID report layouts](src/xbox-hid.js)
- The layered SVGs and two skin variants are available separately. When editing a standalone SVG, also update the artwork embedded in the corresponding styles. [Artwork and skins](skins/)
- Run `python3 scripts/package.py` to embed the shared script and styles in both standalone pages and build `dist/dualsense.zip` with the MIT License and third-party notices.

## Deploy to GitHub Pages

In the repository’s **Settings → Pages → Build and deployment**, select **GitHub Actions** once. Each push to `main` then builds and deploys the configuration page at the site root, the transparent overlay at `overlay.html`, and both classic stylesheets under `skins/`. After the first successful run, use the deployment URL in the repository’s **About → Website** field. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Artwork and trademarks

This independent community project has no affiliation with, sponsorship from, or endorsement by Sony Interactive Entertainment or the OBS Project. PlayStation names identify compatible hardware. Both center-button options use recovered controller artwork for which the repository has no documented redistribution grant. [Artwork and trademark notice](NOTICE.md)
