---
name: Lithophane Studio
description: An offline lithophane studio set like a cyanotype sun-print, where printed depth reads as Prussian blue.
colors:
  pr-900: "#0b1a33"
  pr-850: "#0e2140"
  pr-800: "#122a4f"
  pr-700: "#16325c"
  pr-600: "#1f4374"
  pr-500: "#2e5a8f"
  pr-400: "#4a76aa"
  ramp-mid: "#9db3cc"
  on-blue: "#e3ebf4"
  on-blue-2: "#9fb6d1"
  on-blue-3: "#8ea6c4"
  rule-blue: "#28497a"
  paper: "#eef1ee"
  paper-2: "#e4e9e7"
  field: "#fbfcfb"
  rule: "#c3cdd3"
  rule-2: "#d6dde0"
  ink: "#0b1a33"
  ink-2: "#36506f"
  ink-3: "#4c6484"
  sens: "#c9d63c"
  sens-hi: "#d8e352"
  sens-ink: "#1f2405"
  rust: "#a3461c"
  view-hi: "#1d3f6b"
  view-mid: "#102644"
  view-lo: "#081629"
typography:
  brand:
    fontFamily: "Segoe UI Variable Display, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.45
  body:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  section-head:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.2
  label:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  hint:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, -apple-system, sans-serif"
    fontSize: "11.5px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
rounded:
  xs: "3px"
  sm: "4px"
  field: "5px"
  md: "6px"
  r: "7px"
  round: "50%"
spacing:
  hair: "2px"
  xs: "6px"
  sm: "8px"
  md: "10px"
  lg: "14px"
  xl: "16px"
components:
  button-export:
    backgroundColor: "{colors.sens}"
    textColor: "{colors.sens-ink}"
    rounded: "{rounded.r}"
    padding: "0 16px"
    height: "34px"
  button-export-hover:
    backgroundColor: "{colors.sens-hi}"
  button-top:
    backgroundColor: "{colors.pr-900}"
    textColor: "{colors.on-blue}"
    rounded: "{rounded.md}"
    padding: "0 11px"
    height: "30px"
  button-top-hover:
    backgroundColor: "{colors.pr-800}"
  generator-item:
    backgroundColor: "{colors.pr-700}"
    textColor: "{colors.on-blue}"
    typography: "{typography.title}"
    rounded: "{rounded.r}"
    padding: "8px 10px"
  generator-item-hover:
    backgroundColor: "{colors.pr-600}"
  generator-item-current:
    backgroundColor: "{colors.sens}"
    textColor: "{colors.sens-ink}"
  number-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.field}"
    height: "26px"
  select:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "0 28px 0 9px"
    height: "30px"
  segmented:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    padding: "2px"
  segmented-pressed:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "24px"
  viewport-segmented:
    textColor: "{colors.on-blue-2}"
    rounded: "{rounded.r}"
    padding: "2px"
  viewport-segmented-pressed:
    backgroundColor: "{colors.pr-600}"
    textColor: "{colors.on-blue}"
    rounded: "{rounded.field}"
    height: "26px"
  icon-button:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.field}"
    size: "28px"
  tab:
    textColor: "{colors.ink-3}"
    typography: "{typography.body}"
    padding: "8px 10px 9px"
  tab-selected:
    textColor: "{colors.ink}"
  photo-slot:
    backgroundColor: "{colors.paper-2}"
    rounded: "{rounded.field}"
  toast:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r}"
    padding: "9px 14px"
---

# Design System: Lithophane Studio

## Overview

**Creative North Star: "The Cyanotype Sun-Print"**

A lithophane is light passing through varying thickness, and the studio is set like the blueprint process that records the same thing: depth reads as Prussian blue, paper reads as thin. The shell (top bar, generator rail) and the 3D viewport are deep Prussian; the settings column is a rag-paper white sheet laid on top of it, with iron-black ink and blue-tinted secondary text. Every photo the owner drops in is shown not as a photograph but as its exposure: the same four-stop thickness ramp drawn in the thumbnails, the ramp bar and the printed model's own logic.

It is a dense, desktop-grade working screen, not a page. Three fixed columns, 13px body type, tabular figures on every measurement, one-device-pixel rules. The only warm light in the whole world is the backlit preview, where the lamp glows through the print exactly as it will on the shelf. The one action colour, iron-salt yellow-green, marks only what can be pressed or dragged right now.

The world refuses the category default of a grey slicer panel with one blue accent: there is no neutral grey anywhere, and the blue is the ground, not the accent.

**Key Characteristics:**
- Two-value palette: Prussian blue and rag paper; secondary tones are tints of the blue, never grey.
- One action colour (yellow-green) on pressables and the crop handles only.
- One thickness ramp, defined once and drawn identically everywhere.
- Device-pixel hairlines as the only structural lines.
- Tabular figures for every number, size and count.
- Hidden parts are struck through, never removed.

## Colors

A cyanotype pair, Prussian blue on rag paper, with a single iron-salt yellow-green for action and one warm light reserved for the backlit view.

### Primary
- **Prussian Blue scale** (pr-900 through pr-400): the ground of the shell and the ink of depth. pr-900 is the top bar; pr-700 is the rail, the active tab underline, section heads on paper, slider fill, checked switches and the focus ring on paper; pr-800/pr-600 are hover fills on the blue shell; pr-600 fills pressed viewport toggles and in-text links on paper; pr-500 is the field focus border and the drop-target ring; pr-400 is the text-selection fill and the focused project-name border; pr-850 backs the focused project name and the crop stage.
- **Faded Exposure** (ramp-mid): the mid-light stop of the thickness ramp and the brand mark's lower crescent; not used as a UI fill.

### Secondary
- **Iron-Salt Yellow-Green** (sens): the action colour. Fills the Export button and the current generator, strokes the crop-frame corner handles, and is the focus ring on the blue shell. sens-hi is its hover; sens-ink is the near-black olive text that sits on it.

### Tertiary
- **Rust** (rust): printability warnings on paper, paired with the warning icon. Never decorative.

### Neutral
- **Rag Paper** (paper): the settings column and the toast surface; also the thin end of the thickness ramp.
- **Paper Shade** (paper-2): segmented-control wells and photo-slot backs.
- **Field White** (field): input, select, icon-button and pressed-segment surfaces, a step brighter than the paper.
- **Pale Iron Rule** (rule) and **Lighter Rule** (rule-2): hairlines and field strokes on paper.
- **Iron Ink** (ink): primary text on paper, identical in value to pr-900, so the darkest blue and the ink are one material.
- **Blue Ink 2** (ink-2) and **Blue Ink 3** (ink-3): field labels and secondary/hint text on paper; blue-tinted, never grey.
- **On-Blue** (on-blue, on-blue-2, on-blue-3): primary, secondary and tertiary text on the Prussian shell and viewport.
- **Blue Rule** (rule-blue): hairlines and control strokes on the shell and over the viewport.
- **Viewport Depth** (view-hi, view-mid, view-lo): the radial gradient behind the Model view, brightest just above centre.

Viewport-only values that live in code, not tokens: the Backlit view darkens to a Prussian near-black radial (#0c1a30 to #040a14); the model shades from Prussian (rgb 0.07, 0.17, 0.32) up to paper-white lithophane faces and pale-blue solid parts, with a pale-blue rim; the backlit glow is warm lamp light (rgb 1.0, 0.92, 0.76) scaled by transmitted thickness. Status dots use a muted green (#6fae7c) for ready, on-blue pulsing for busy, and a soft orange (#e07a4f) for error; viewport warnings use amber (#f0c27a).

### Named Rules
**The Pressable-Only Rule.** Yellow-green (sens) appears only on what can be pressed or dragged now: the Export button, the current generator, the crop handles, and the focus ring on the blue shell. It is never a highlight, a badge, a chart colour or a status.

**The No-Grey Rule.** Every neutral is tinted toward the blue or the paper. Secondary text on paper is ink-2/ink-3; on the shell it is on-blue-2/on-blue-3. A flat grey is a defect.

**The One Ramp Rule.** Thickness is drawn with one four-stop ramp (paper #eef1ee at the thin end, #9db3cc at 35%, #2e5a8f at 70%, pr-700 at the thick end). It is defined once in code (the RAMP constant) and written to the --ramp custom property; thumbnails and the ramp bar both read it. Never redraw it by hand.

**The Warm Light Rule.** The warm glow belongs to the Backlit preview alone, because it is the lamp's light. No warm colour enters the UI chrome.

## Typography

**Body Font:** Segoe UI Variable Text (with Segoe UI, system-ui, -apple-system, sans-serif)
**Brand Font:** Segoe UI Variable Display (with Segoe UI, system-ui), used only for the 15px wordmark

**Character:** A Windows-native instrument face chosen because the app is a double-clicked offline file on the owner's PC; it reads as the operating system's own tool. Hierarchy comes from weight and colour (Prussian section heads, blue-tinted labels), never from size jumps.

### Hierarchy
- **Brand** (600, 15px, line-height 1, -0.01em): the wordmark in the top bar only.
- **Title** (400, 13.5px): generator names in the rail; their one-line descriptions sit beneath at 11.5px in on-blue-3.
- **Body** (400, 13px, 1.45): base text; tab labels (600 when selected) and the Export button label (650).
- **Section head** (600, 12.5px, 1.2, pr-700): the head of each settings section, with an optional right-aligned 11.5px tabular count in ink-3.
- **Label** (400, 12.5px): field labels in ink-2, field values, parts list names.
- **Hint** (400, 11.5px, 1.45, tabular): hints, units, rail headings (600 in on-blue-2), part sizes, ramp captions (11px), the "guide" part tag (10.5px).

### Named Rules
**The Tabular Rule.** Every number the owner reads (sizes, counts, millimetres, triangle counts, slider values) sets in tabular figures.

**The Flat Ramp Rule.** The ramp spans 10.5px to 15px. Emphasis is weight (600) or colour (pr-700, ink), never a larger size.

## Layout

A fixed three-column working screen under a 48px top bar: generator rail (232px), settings column (344px), and a viewport that takes the rest at full height. The page itself never scrolls on desktop; only the settings column scrolls, with a thin rule-coloured scrollbar. Under 1100px the columns tighten to 200px and 320px and the viewport hint hides.

At 820px and below the screen stacks into one scrolling column: top bar (wordmark text, autosave note and button labels drop away, leaving icon buttons and the project name), the rail as a three-up generator grid with a two-column parts list, the viewport at 50vh, then the settings column. Photo slots cap at 96px each.

Spacing is tight and small-stepped: 2px inside segmented wells, 6-8px between related controls, 10px between fields, 14-16px section padding, sections separated by hairlines rather than gaps. Viewport overlays sit 12-14px from the edges: view mode and options top-left, status and dimensions bottom-left, format and Export bottom-right.

## Elevation & Depth

Flat by construction. Structure is drawn with device-pixel hairlines and tonal steps (paper, paper-2, field; pr-900, pr-700, pr-600), not shadows. Depth in this world belongs to the model in the viewport. The few shadows that exist are small and functional.

### Shadow Vocabulary
- **Control lift** (`box-shadow: 0 1px 2px rgba(11,26,51,.12)` to `.3`): pressed segment, switch knob, slider thumb; the knob sits on its track.
- **Export lift** (`box-shadow: 0 1px 0 rgba(255,255,255,.35) inset, 0 2px 6px rgba(8,22,41,.25)`): the Export button only, so it reads as the one physical thing on the viewport.
- **Toast** (`box-shadow: 0 8px 24px rgba(4,10,20,.45)`): the paper toast floating over the dark viewport.
- **Selection ring** (`box-shadow: 0 0 0 2px var(--paper), 0 0 0 4px var(--pr-700)`): the selected photo slot; pr-500 for a drop target.
- **Glass bar** (`background: rgba(8,22,41,.55); backdrop-filter: blur(6px)`): viewport control groups over the model.

### Named Rules
**The Hairline Rule.** Structural lines are one device pixel (`--hair`, set to 1/devicePixelRatio at runtime), in rule on paper and rule-blue on the shell. Never a fixed 1px CSS border where a structural line is meant.

## Shapes

Small, even corners on a dense grid: 3px on the ramp bar, 4px on segments and focus rings, 5px on fields, slots and icon buttons, 6px on top-bar buttons, parts rows and the crop stage, 7px on generator items, the Export button, viewport groups and the toast. Circular slots (round faces such as a lamp top) and switch knobs are full circles. Empty photo slots are dashed; filled ones are solid. The selected tab carries a 2px pr-700 underline with rounded ends.

## Components

### Buttons
- **Export (primary):** yellow-green fill with olive ink, 34px tall, 7px corners, 650 weight, a soft lift; brightens to sens-hi on hover, scales to .97 on press; disabled while exporting as a muted olive (#a7ae6a) with a wait cursor. The only filled button in the system.
- **Top-bar buttons:** outlined in rule-blue on pr-900, icon plus label, 30px tall; hover fills pr-800 with a pr-500 stroke. Labels hide on narrow windows.
- **Icon buttons (crop tools):** 28px square, field white with a rule stroke and ink-2 icon; hover darkens icon and stroke.
- **Press feedback:** every pressable scales slightly on :active (.95 to .98) with a 120ms ease-out (cubic-bezier(.23,1,.32,1)).

### Generator list (signature)
- **Style:** rows of icon (22px, 1.3 stroke), title and one-line description on the Prussian rail.
- **State:** hover fills pr-600; the current generator fills yellow-green with olive ink, because it is the live choice.

### Saved settings
- A rail section between the generators and the parts, listing only the current generator's saved settings: name over a tabular summary (thickness range and main size). The header carries a small "+ Save" text button; saving opens an inline name field with one yellow-green Save button, Enter saves and Escape cancels.
- **State:** the row whose settings match the current ones fills pr-600 with a 2px on-blue-2 inner left edge. Star (start new projects with these, filled when on) and delete appear on hover or focus; a starred row always shows its star. Applying and deleting answer with a toast carrying Undo; nothing asks for confirmation.
- Back up / Restore sit underneath as quiet on-blue-3 text buttons.

### Parts list (signature)
- Eye toggle, name, tabular size. A hidden part keeps its row: the name is struck through with a 1px line and dims to on-blue-3, the eye becomes eye-off. Parts are never removed from the list.
- One row per printed piece: parts that print fused together (the light box frame and its side lithophanes) share one row and one eye.

### Tabs
- Plain text tabs in ink-3 on paper; hover to ink; selected is 600 ink with a 2px pr-700 underline sitting on the column's hairline.

### Inputs / Fields
- **Number field:** 26px, field white, 5px corners, rule hairline, right-aligned tabular value with a unit suffix in ink-3; focus moves the stroke to pr-500.
- **Select and text field:** 30px, same material; custom chevron in ink-3.
- **Slider:** 3px track filled pr-700 up to the value and pale blue-grey (#c9d4dd) beyond; 13px field-white thumb ringed in pr-700, grows 1.15x while dragged.
- **Switch:** 30 x 17px, off pale blue-grey (#c4ced6), on pr-700, white knob.
- **Segmented control:** paper-2 well, field-white pressed segment at 600 weight.
- **Focus:** a 2px outline offset 2px: pr-700 on paper, yellow-green on the blue shell.

### Photo slots and crop editor (signature)
- Numbered slots in a grid, each showing its photo as a thickness exposure, labelled bottom-left ("Side 1", "Top") at 10.5px/600. Empty slots are dashed with a plus; selected is a pr-700 ring. A newly added photo "develops" from bleached paper to blue over 900ms.
- The crop stage is pr-850. The whole photo is drawn in the exact gray the print will use (after tone), because framing a photo needs the real picture; the blue exposure belongs to the slots. Outside the frame is dimmed with rgba(11,26,51,.62), the frame is stroked in paper white, with yellow-green L-shaped corner handles.

### Viewport controls
- Glass groups (rule-blue hairline, blurred Prussian translucency): Model/Backlit, outlines/explode/reset, and STL/3MF format. Pressed buttons fill pr-600 with white text.
- Status: a 7px dot plus tabular text in on-blue-2, emphasis in on-blue; a 2px indeterminate progress line runs along the top edge while generating.
- Toast: paper on the dark viewport, rising 8px into place.

### Icons
- An authored set on a 24px grid, 1.5 stroke, round caps and joins, drawn in currentColor at 16px (22px in the rail). New icons follow the same grid and stroke; no icon fonts or glyphs.

## Do's and Don'ts

### Do:
- **Do** keep Prussian blue as the ground of the shell and the viewport, and rag paper as the working surface.
- **Do** put yellow-green (sens) only on what can be pressed or dragged now.
- **Do** read thickness colour from the single RAMP / --ramp source wherever thickness is shown.
- **Do** draw structural lines with --hair (one device pixel).
- **Do** set every measurement in tabular figures.
- **Do** tint secondary text blue: ink-2/ink-3 on paper, on-blue-2/on-blue-3 on the shell.
- **Do** strike hidden parts through and keep them in place.
- **Do** keep the warm backlit glow inside the Backlit preview.

### Don't:
- **Don't** use flat greys for text, rules or surfaces.
- **Don't** use yellow-green as a highlight, badge, status or decoration.
- **Don't** introduce a second thickness gradient or hand-tuned ramp colours.
- **Don't** add drop shadows to cards or panels; depth belongs to the model.
- **Don't** add icon fonts or text glyphs as icons; extend the authored 24px set.
- **Don't** remove a hidden part from the parts list.
