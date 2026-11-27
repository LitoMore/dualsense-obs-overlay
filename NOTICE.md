# Copyright, artwork, and trademarks

## Original work

LitoMore licenses the original code and documentation under the MIT License, including the controller logic in `src/controller.js`, the packaging script in `scripts/package.py`, and copies of the code embedded in the standalone HTML files. [MIT License](LICENSE)

## Artwork and trademarks

| Material | Source and rights |
| --- | --- |
| Controller outline, buttons, sticks, touchpad, and other SVG artwork | According to the project’s recovery records, the graphics came from a local cache of `gamepadobs.com`. The repository has no record identifying the original artist or documenting a verifiable redistribution license. |
| Embedded artwork and screenshots | The standalone pages in `overlay/` and the stylesheets in `skins/` embed the artwork. The preview screenshot depicts it. The same rights notice applies to the artwork wherever it appears. |
| PlayStation names and logos | PlayStation, DualSense, DUALSHOCK, the PS family logo, and the PlayStation Shapes Logo are trademarks or registered trademarks of Sony Interactive Entertainment Inc. Sony is a trademark or registered trademark of Sony Group Corporation. [Official trademark notice](https://www.playstation.com/en-us/legal/copyright-and-trademark-notice/) |

Third-party artwork and trademarks are outside the scope of the project’s MIT License. Copying, modifying, or redistributing them requires an applicable legal basis, such as permission from the rights holder. Both skins share the controller artwork. The standalone HTML files include the optional PS logo even when the default neutral icon is visible. Attribution and disclaimers do not confer redistribution rights.

This project is independently maintained. References to Sony, PlayStation, OBS Studio, and Gamepad Viewer describe hardware or software compatibility. Rights holders can contact the maintainers through repository Issues to supply attribution or permission records, or to request removal. Please identify the affected files and the basis of your rights.

## Technical references

- The WebHID input and touchpad implementation draws on the report handling in DS Toolbox and on public DualSense report documentation. [DS Toolbox](https://ds.evua.cc/) · [DualSense reports](https://github.com/nondebug/dualsense)
- The classic CSS skin follows the Gamepad Viewer controller layout. [Gamepad Viewer documentation](https://gamepadviewer.com/#docs)
