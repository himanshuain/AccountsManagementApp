# Styling and Layout TODO

This file records the styling, layout, border-radius, and animation findings from a static review of the personal `shop-manager` app, using the `styling-and-layout` skill. The code fixes below have been applied. Runtime/browser QA has not been run. Priorities reflect likely user impact.

## [x] P1 — Fix invalid CSS math in shared components

**Findings**

- [FormDatePicker.jsx](src/components/form/FormDatePicker.jsx#L189) uses `calc(100vw-2rem)` in a Tailwind arbitrary value. CSS math requires whitespace around binary `-`; Tailwind arbitrary values need underscores to encode those spaces.
- [ChatInputBar.jsx](src/components/gpay/ChatInputBar.jsx#L25) uses `calc(1.25rem+env(...))` with no operator whitespace.

**Plan**

1. Encode the required whitespace in the arbitrary values, for example `calc(100vw_-_2rem)` and `calc(1.25rem_+_env(...))`.
2. Inspect the generated CSS or browser-computed values to confirm both declarations apply.
3. Check the date picker at narrow widths and the fixed chat input against the bottom safe area on mobile.

**Done when:** both utilities compile to valid CSS and neither element overflows or sits behind mobile browser controls.

## [x] P1 — Use dynamic viewport units for sheets and drawers

**Findings**

All remaining `vh` sizing in the app has been changed to `dvh`, including active and legacy UI. Representative active locations:

- [person/[type]/[id]/page.js](src/app/(gpay)/person/[type]/[id]/page.js#L233) — transaction drawer `h-[92vh]`.
- [person/[type]/[id]/page.js](src/app/(gpay)/person/[type]/[id]/page.js#L2800) — profile sheet `max-h-[80vh]`.
- [ProfileSheet.jsx](src/components/gpay/ProfileSheet.jsx#L144) — profile drawer `h-[85vh]`.
- [settings/page.js](src/app/(gpay)/settings/page.js#L287) — income drawer `max-h-[90vh]`.
- [settings/page.js](src/app/(gpay)/settings/page.js#L913) — backup drawer `max-h-[85vh]`.
- [settings/page.js](src/app/(gpay)/settings/page.js#L1335) — biometric drawer `max-h-[90vh]`.

**Plan**

1. Replace these `vh` units with `dvh`, preserving each sheet's intended fraction and max-versus-fixed height behavior.
2. Review the shared `DragCloseDrawer` height contract so callers use the same viewport-unit convention.
3. Check open, drag, and scroll behavior with mobile browser chrome expanded and collapsed, and with a software keyboard visible where relevant.

**Done when:** sheets remain fully usable as the dynamic viewport changes and their content still scrolls within the sheet.

## [x] P1 — Replace layout-property animations where they cause avoidable reflow

**Findings**

- The supplier spending, supplier list, and customer list sections on [the home page](src/app/(gpay)/page.js#L680) animate `height` from `0` to `auto`.
- Settings' “Protected Sections” block also animates height in [settings/page.js](src/app/(gpay)/settings/page.js#L1401).
- The expanded details in [IncomeItem.jsx](src/components/settings/IncomeItem.jsx#L129) used the same height animation.

**Plan**

1. Review each animated section's content size and whether the height animation is needed for the interaction.
2. Prefer opacity and transform for entrance/exit where that gives a clear result without animating layout.
3. If a height reveal is essential, keep it limited to small content and verify it does not stutter with populated lists or on lower-powered mobile devices.
4. Avoid adding shared-layout animation to long supplier, customer, or transaction lists.

**Done when:** large content is not repeatedly laid out during animation and the sections still open and close clearly.

## [x] P2 — Animate progress fills with transforms instead of width

**Findings**

Progress values are rendered with dynamic `width` and `transition-all`, which animates a layout property. Examples include [PaymentProgress.jsx](src/components/gpay/PaymentProgress.jsx#L57), [LumpsumPaymentDrawer.jsx](src/components/gpay/LumpsumPaymentDrawer.jsx#L177), and [the person profile](src/app/(gpay)/person/[type]/[id]/page.js#L2490). The shared [NavigationProgress.jsx](src/components/NavigationProgress.jsx#L55) uses width in the same way.

**Plan**

1. Identify all progress fills that interpolate width and distinguish animated fills from values that should update immediately.
2. For animated fills, keep the fill at full width and apply `scaleX(progress / 100)` with `transform-origin: left`.
3. Replace broad `transition-all` with a transform-only transition on those fills.
4. Verify zero, partial, and complete values, including RTL if the app ever supports it.

**Done when:** progress changes animate without width/layout interpolation and percentages still display correctly.

## [x] P2 — Configure reduced motion for JavaScript-driven animations

**Finding**

[globals.css](src/app/globals.css#L859) reduces CSS animation and transition durations. Motion-based transitions, including the drawer slide in [drag-close-drawer.jsx](src/components/ui/drag-close-drawer.jsx#L163), should also be checked explicitly; the CSS media rule alone may not control Motion's JavaScript-driven animation.

**Plan**

1. Check the installed `motion` package's reduced-motion support and configure user preference at the app boundary or use its reduced-motion hook for interactions that need custom behavior.
2. Preserve essential state changes and feedback while reducing nonessential movement.
3. Test CSS and Motion animations with the operating system's reduced-motion setting enabled.

**Done when:** reduced-motion preference shortens or removes nonessential CSS and Motion movement while controls remain understandable and functional.

## [x] P2 — Establish one overlay z-index scale

**Finding**

Overlay layers mixed `z-50`, `z-[100]`, `z-[9999]`, `z-[99999]`, and `2147483647`, including MUI autocomplete poppers, image viewers, drawers, and global overlays. Sonner also ships with an extremely high default stack level. Examples: [FormDrawerUI.jsx](src/components/form/FormDrawerUI.jsx#L27), [PhotoViewer.jsx](src/components/PhotoViewer.jsx#L28), [ImageViewer.jsx](src/components/ImageViewer.jsx#L234), [autocomplete.jsx](src/components/ui/autocomplete.jsx#L229), and [sonner.jsx](src/components/ui/sonner.jsx#L9).

**Plan**

1. Inventory the app's sticky UI, drawers/dialogs, popovers, toasts, lightboxes, and blockers.
2. Define named overlay levels in one shared theme/configuration and use the same levels in Tailwind, MUI, custom portals, and Sonner's root style.
3. Keep intentional exceptions for third-party portals documented and as narrow as possible.
4. Keep Popper's viewport overflow prevention enabled, and manually check autocomplete inside a drawer, image viewer above/below other dialogs as intended, and offline blocker/toast layering.

**Done when:** every overlay has a deliberate place in the shared order, with no extreme one-off values or unintended coverage.

## [x] P2 — Make scrollbars discoverable on desktop

**Finding**

[globals.css](src/app/globals.css#L785) hides scrollbars globally. It defines `.show-scrollbar-desktop`, but no source file uses that class, so desktop scroll regions may have no scrollbar cue.

**Plan**

1. Remove the global hide rule or scope it to touch-oriented/mobile contexts.
2. Keep explicit scrollbar hiding on horizontal carousels that already use `scrollbar-none`.
3. Add a visible, theme-aware scrollbar treatment to desktop regions where it helps users discover overflow.
4. Test drawers, profile history, settings lists, and horizontal chip/photo carousels with mouse and touch input.

**Done when:** desktop scroll areas remain discoverable and mobile carousels retain their intended appearance and usability.

## [x] P2 — Consolidate component corner radii and border colors

**Findings**

- The shared `--radius` is 8px and common surface styles use 12px and 16px, while active components add 10px, 14px, and 22px values. Examples: [globals.css](src/app/globals.css#L248), [FormPhotoStrip.jsx](src/components/form/FormPhotoStrip.jsx#L80), and [PhotoInputPill.jsx](src/components/gpay/PhotoInputPill.jsx#L103).
- Some photo tiles and form surfaces use explicit black borders in light mode and white borders in dark mode instead of the semantic `border-border` token. Examples: [ImageUpload.jsx](src/components/ImageUpload.jsx#L887) and [FormDrawerUI.jsx](src/components/form/FormDrawerUI.jsx#L76).

**Plan**

1. Define a small radius scale for controls, cards/sheets, and thumbnails based on the current visual direction; keep circular controls and sheet top corners as intentional special cases.
2. Map repeated literal radii to those shared tokens/utilities and align the matching skeletons with their real components.
3. Replace hardcoded light/dark border pairs with semantic border tokens where the different contrast is not intentional; add a named token only for a deliberate image-edge treatment.
4. Compare light and dark screenshots of home cards, drawers, photo upload tiles, profile transaction cards, and skeletons for consistency.

**Done when:** repeated component types use consistent corner and edge treatments across light and dark themes without losing intentional pill/circle shapes.

## [x] P3 — Give the virtual list a bounded default height

**Finding**

[VirtualizedList.jsx](src/components/VirtualizedList.jsx#L65) now provides a bounded `min(70dvh, 24rem)` default height and allows flex parents to override it. The component is currently not referenced elsewhere in `src`.

**Plan**

1. The component now has a bounded default height; call sites can override it with a bounded parent layout.
2. Ensure the virtualized list is inside a flex/grid layout with the necessary `min-h-0` and `min-w-0` constraints.
3. Confirm the total-size wrapper and absolute translated rows continue to work with measured/dynamic row heights.

**Done when:** any future call site has a bounded scroll area and long content scrolls without collapsing or expanding the page unexpectedly.

## [x] P3 — Fix legacy dashboard styling too

The `(dashboard)` layout redirects to the current route group, so these are not current-screen fixes. If the legacy pages are restored, update them before re-enabling them.

**Findings and plan**

1. In [customers/page.js](src/app/(dashboard)/customers/page.js#L3127) and [suppliers/page.js](src/app/(dashboard)/suppliers/page.js#L1750), replace `vh` drawer calculations with `dvh` and encode whitespace around `calc()` operators using underscores.
2. In the customer/supplier sticky section buttons, fix `w-[calc(100%+2rem)]` using a valid spaced arbitrary value such as `w-[calc(100%_+_2rem)]` (or replace the width math with layout padding/margins).
3. Recheck sticky behavior if changing ancestor overflow; avoid clipping sticky bars with `overflow-hidden` ancestors.

**Done when:** restored legacy screens pass the same viewport, CSS math, and sticky/overflow checks as the current app.

## Suggested implementation order

1. [x] Fix `calc()` utilities and convert viewport heights across active, shared, and legacy screens.
2. [x] Replace layout-height animations, move progress fills to transforms, and configure reduced motion.
3. [x] Centralize overlay ordering across Tailwind, MUI, and portals.
4. [x] Make desktop scrollbars visible and normalize custom radii/borders.
5. [x] Give the virtual list a bounded default and fix the legacy dashboard code.

## Browser QA still recommended

- [ ] Check representative mobile and desktop screens in light and dark themes.
- [ ] Open drawers, popovers, autocomplete, toasts, lightboxes, and the offline blocker together to confirm stacking.
- [ ] Check expanded home/settings sections, progress fills, and long lists for smoothness.
- [ ] Repeat with the operating system's reduced-motion preference enabled.

## Responsive and mobile code review

The source review found and fixed these additional issues:

- [x] Remove `maximumScale: 1` from the root viewport metadata. It prevented users from pinch-zooming on mobile.
- [x] Replace the settings' fixed three-column action grid with two columns, and let a single-item section use both columns. This keeps labels readable at phone widths.
- [x] Remove the fixed 88px width from each person tile in the four-column people grid. The old tiles could overflow their grid tracks on narrow phones. Tiles now shrink to their track, and long amount labels truncate.
- [x] Reduce the people-grid skeleton's horizontal padding so its 64px avatar placeholder fits inside narrow grid columns.

These checks were source-only. Visual checks at actual mobile/tablet/desktop sizes remain unchecked because browser/computer use was explicitly declined for this pass.

## Transitions and scrolling review

- [x] Replace broad `transition-all` declarations in shared active screens and base components with transitions limited to the properties that change. This avoids animating incidental size/layout changes.
- [x] Fix the touch-only pressed-scale rule. Its old `transform: none` also disabled persistent transforms such as a FAB's open-state rotation. The revised rule neutralizes only active scale variables.
- [x] Make programmatic scrolling use instant behavior when `prefers-reduced-motion` is enabled, while retaining smooth scrolling otherwise.
- [x] Remove the overlapping timer, animation-frame, and effect scroll attempts after creating a transaction. The list now scrolls once per successful update.
- [x] Contain overscroll on the full-height person history so reaching its edge does not chain into the page.
- [x] Remove the redundant overflow scroller inside the profile drawer, which already provides a bounded scroll region.
- [x] Replace the unconfigured `animate-scale-in` utility with the installed animation plugin's entry classes.
- [x] Give the quick-action menu a real fade/slide animation, safe-area-aware spacing above its FAB, and conditional rendering so closed menu items cannot receive keyboard focus.

Visual transition timing, gesture feel, and scroll chaining still need a manual device/browser pass.
