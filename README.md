# Lithophane Studio

A lithophane generator that runs on your own computer. Nothing is uploaded, and once it is open it needs no internet connection.

## Use it in a browser

Open **https://cbik6.github.io/lithophane-studio/** in a current version of Chrome, Edge, Safari or Firefox, on Windows or a Mac. It runs entirely in your browser, so your photos stay on your computer. Saved settings are kept in that browser.

## Install as a desktop app (Windows)

Double-click **Install Lithophane Studio.cmd**. It copies the app to `%LOCALAPPDATA%\Programs\Lithophane Studio`, adds **Lithophane Studio** to the Start menu and the desktop, and lists it in Settings > Apps so it can be uninstalled like anything else. It opens in its own window with its own taskbar icon (Edge app mode; Chrome if Edge is missing). No admin rights are needed.

After changing the app, rebuild and run the installer again to update it; your saved settings are kept. You can also still double-click **Lithophane Studio.html** to open it in a browser tab, but that copy keeps its own saved settings (use Back up / Restore to move them).

## Generators

Every photo surface is one vertex per pixel at floor(size / resolution), with thickness = min + (255 - gray)/255 x (max - min). Framed surfaces get an overhang ramp along their top edge.

The curved lamp and the tree have **Size to the photos**, on by default: the whole photo is used. On the lamp you set the height and the diameter follows the photos, several photos getting widths in proportion to their shapes; on the tree the height follows the photo. Turn it off to set that size yourself; each photo is then cropped to the lithophane's shape. The light box has fixed panels, so its photos are always cropped to fit. There is one resolution setting, for the printed file; the 3D preview uses a slightly coarser mesh (1.5x, at least 0.3 mm) with the picture drawn at full detail.

- **Curved lamp** (prints as "Curved lithophane", plus "Top lithophane" if you add one): a flat lithophane with the same frame on all four sides, wrapped round with its flat back inside. The height is the whole print, frame and base included. The frame width is the band on every side (the picture starts that far in), the frame thickness runs from the back to the front of the frame, and the frame slopes down to the picture at the overhang angle inside that width. Up to 5 photos (4 with a top) sit side by side with picture spacing between them; a taper and waves can shape it. Settings saved before this change are converted so they print the same. The base (off by default) prints with the lamp and takes the bottom band's full-thickness part. The round top lithophane drops into a ledge in the top band.
- **Light box**: four sided with a bulb at the back, five sided with a battery light, or five sided with a cable tunnel. The first two print as "Box" and "Top": a solid block, hollowed out, with each lithophane's window cut through its wall and sloping out at the overhang angle on all four edges, the lithophanes fused in with the relief facing out, printed upright. The bulb box has a round socket hole with a snap ridge in its back; the battery box has a fifth window there instead. The top lithophane slides in from the back, flat side down, along grooves in the side and front walls; its back tab closes the slot. It prints standing on that tab. The cable tunnel type has slot-in panels, a frame and a cap. "Right" is the box's own right, which is on your left when you face the front.
- **Christmas tree**: a three-tier outline with a straight bottom and a round knob at the top, the picture recessed inside a frame lip as deep as the frame is wide; optional hang hole through the knob, tea-light clamp and reflector, tea-light stand, or a box with stand, LED pegs, diffuser and cable holes.

Export gives you a 3MF (all parts in one file) or STL (one per part, zipped). In the desktop app it saves straight into your Downloads folder (the installer sets that; close the app while it runs). Save writes a `.litho` project with your photos inside. The last session is also kept automatically.

**Saved settings** (left rail): save the current generator's settings and tone under a name, then click it to use the same settings on another photo. Star one to have new projects start with it. Back up writes them all to a file; Restore (or dropping that file on the app) loads them back.

## Changing the app

Edit the files in `src/`, then rebuild the single file:

```
node build.js
```

Tests:

```
node test/engine.test.js        # every part of every generator is a closed solid
node test/export.test.js        # full-resolution exports into test/out
python -I test/verify_files.py  # reads those files back and checks them
node test/presettest.js         # saved settings in the built app (headless Edge)
node test/photoshot.js <dir>    # preview screenshots with a real photo
```
