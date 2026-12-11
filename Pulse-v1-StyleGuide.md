# Pulse v.1 Style Guide

All design tokens live in `tailwind.config.cjs` → `TOKENS` object and are auto-exported as CSS custom properties (`--color-*`, `--font-size-*`, `--radius-*`, `--button-*`) via the Tailwind plugin. CSS component classes live in `src/index.css` → `@layer components`.

**Rule: never hardcode color hex values, font sizes, or radii in component files. Always use Tailwind token classes or CSS variables.**

---

## Typography

### Page titles — `<h1>`

All `<h1>` elements must use the `.heading-page` class (defined in `src/index.css`):

```tsx
<h1 className="heading-page">...</h1>
```

| Property    | Value                            | Token                     |
| ----------- | -------------------------------- | ------------------------- |
| font-size   | 2.25rem (36px)                   | `--font-size-3xl`         |
| font-weight | 800 (extrabold)                  | Tailwind `font-extrabold` |
| line-height | 1.25 (tight)                     | Tailwind `leading-tight`  |
| color       | `#0F172B` (near-black)           | `--color-text-primary`    |

Files where `.heading-page` is applied: `DashboardPage.tsx`, `SessionsPage.tsx`, `NotFoundPage.tsx`.

### Subtitles / section labels

```tsx
<p className="text-pulse-dark-grey text-2xl md:text-3xl font-medium">...</p>
```

| Property    | Value                     | Token / class          |
| ----------- | ------------------------- | ---------------------- |
| color       | `#575757`                 | `text-pulse-dark-grey` |
| font-size   | 24px → 36px (responsive)  | `text-2xl md:text-3xl` |
| font-weight | 500                       | `font-medium`          |

### Body text

| Use               | Classes                                          |
| ----------------- | ------------------------------------------------ |
| Primary body      | `text-pulse-black text-base` (16px, #0F172B)     |
| Secondary body    | `text-pulse-dark-grey text-sm` (14px, #575757)   |
| Muted / captions  | `text-pulse-grey text-xs` (12px, #898989)        |
| Section heading   | `text-pulse-black text-xl font-bold` (20px)      |
| Card title        | `text-pulse-black text-lg font-bold` (18px)      |

### Font scale (TOKENS.fontSize)

| Class       | Size  | Usage                  |
| ----------- | ----- | ---------------------- |
| `text-xs`   | 12px  | Labels, captions       |
| `text-sm`   | 14px  | Secondary text         |
| `text-base` | 16px  | Body                   |
| `text-lg`   | 18px  | Large body             |
| `text-xl`   | 20px  | Sub-headings           |
| `text-2xl`  | 24px  | Section titles         |
| `text-3xl`  | 36px  | Page titles (h1)       |
| `text-hero` | 64px  | Landing hero desktop   |

---

## Colors

All colors come from `TOKENS.colors` in `tailwind.config.cjs`.

| Token class            | Hex       | Usage                         |
| ---------------------- | --------- | ----------------------------- |
| `text-pulse-black`     | `#0F172B` | Primary text, headings        |
| `text-pulse-dark-grey` | `#575757` | Secondary text, subtitles     |
| `text-pulse-grey`      | `#898989` | Muted, placeholders           |
| `bg-pulse-bg`          | `#FDFDF9` | App background (cream)        |
| `bg-pulse-bg2`         | `#F4F6FB` | Input backgrounds             |
| `bg-white`             | `#FFFFFF` | Card surfaces                 |
| `text-pulse-primary`   | `#222A76` (dark text `#8EA2FF`, dark fill `#4A5FC4`) | CTA, links, accents |
| `text-pulse-brand-blue` / `bg-pulse-brand-blue` | `#222A76` (dark: `#8EA2FF`) | Brand navy: `pulse` wordmark, Home greeting name, Welcome hero line 2 and numbered dots. Resolves through `--color-brand-blue`, so dark mode swaps to `#8EA2FF` (navy is unreadable as text on dark) |
| `text-pulse-accent`    | `#2E38A0` | Hover state of primary (active `#1E256B`; dark hover `#556BD5`) |
| `border-pulse-divider` | `#DAE1ED` | Borders, dividers             |
| `text-pulse-error`     | `#DC3545` | Error messages                |
| `text-pulse-positive`  | `#22C55E` | Success states                |
| `text-pulse-negative`  | `#E88050` | Warning states                |

### Page background gradient

All main pages use this gradient (applied on the outermost div):

```tsx
style={{ background: 'linear-gradient(to top left, #E8EAF6 0%, #FDFDF9 55%)' }}
```

Dark theme `.page-gradient`: `#252B4C 0%, #181D35 60%`.

---

## Layout

### Page wrapper pattern

All authenticated pages follow this structure:

```tsx
<div
  className="min-h-full flex items-center justify-center"
  style={{ background: 'linear-gradient(to top left, #E8EAF6 0%, #FDFDF9 55%)' }}
>
  <div className="w-full max-w-2xl px-4 md:px-6 py-6 md:py-10 flex flex-col gap-8">
    ...
  </div>
</div>
```

- Outer: `min-h-full flex items-center justify-center` + gradient background
- Inner: `w-full max-w-2xl` (672px), centered, responsive padding

### Page header pattern

```tsx
<div className="text-center py-2">
  <h1 className="heading-page">{title}</h1>
  <p className="mt-3 text-pulse-dark-grey text-2xl md:text-3xl font-medium">{subtitle}</p>
</div>
```

### Fixed single-view setup screen (sticky CTA + inner-scroll panels)

Some screens must fit a laptop viewport (≈768px tall, also 1280×720) with **no page scroll** and a **CTA that never moves**, regardless of how much variable content the body holds. Pattern:

```tsx
// Root fills the AppLayout <main> height and never scrolls the page.
<div className="bg-pulse-bg h-full min-h-0 flex flex-col overflow-hidden relative">
  {/* COMPACT, centered header — keep it tight (one h1 line + a short
      subtitle). No border/divider between header and body. */}
  <header className="shrink-0 px-5 md:px-10 pt-5 md:pt-6 pb-4 text-center max-w-[100rem] w-full mx-auto">
    <h1 className="heading-page !text-2xl md:!text-3xl leading-tight">…</h1>
    <p className="mt-1.5 text-pulse-dark-grey text-base md:text-lg font-medium max-w-2xl mx-auto">…</p>
  </header>

  {/* BODY absorbs the remaining height. flex-1 min-h-0 is mandatory so
      children can shrink below their content size and scroll internally. */}
  <div className="flex-1 min-h-0 px-5 md:px-10 pb-5 max-w-[110rem] w-full mx-auto">
    <div className="h-full min-h-0 grid lg:grid-cols-[…] gap-7 items-stretch
                    overflow-y-auto lg:overflow-visible scrollbar-app">
      {/* Each column/card: h-full min-h-0 + overflow-y-auto so a tall
          panel scrolls itself instead of growing the page. */}
    </div>
  </div>

  {/* STICKY footer — rendered AFTER the body as a shrink-0 flex child, so
      the CTA is pinned to the bottom and is invariable across every state
      (accordion open/close, scenario/vertical change, text edits, language
      change, animation). A top border here is fine; never put a divider at
      the header↔body boundary. */}
  <footer className="shrink-0 border-t border-pulse-divider bg-pulse-bg/90 backdrop-blur px-5 md:px-10 py-3.5 flex justify-center">
    <button className="bg-pulse-primary text-white rounded-full px-10 py-2.5 …">{cta}</button>
  </footer>
</div>
```

Rules:
- The CTA lives in the `shrink-0` footer **outside** the `flex-1 min-h-0` body. This is what guarantees it never moves.
- **No-layout-scroll policy (on the lg target 1366×768 / 1280×720): no layout container scrolls.** Cards are sized to their content and the whole thing must fit. The grid is `overflow-y-auto lg:overflow-visible` — the body scrolls as one unit only on small/stacked screens, never on the laptop target. Compact paddings/gaps/sizes (e.g. `p-4 lg:p-5`, `gap-3 lg:gap-4`, tighter accordion rows) to make everything fit while keeping air/elegance, and spread content across the width (`max-w-[112rem]`, 3 columns).
- **The only acceptable scroll is intrinsic, not layout:** (a) a `<textarea>`'s own scroll when the user types past its `max-h-*` — make them symmetric and **`resize-y`** with a sensible `min-h`/`max-h` so the user can grow/shrink them; (b) one **self-contained** compact internal scroll inside a single variable control that can expand arbitrarily (the taxonomy/Context cascade selector, capped at `max-h-32`) — kept *inside that control* so it never makes its parent card scroll. Everything else (scenario accordion box, topics chip list) wraps/sizes to content with **no** `overflow`/`max-height`.
- Fixed sub-controls stay put: e.g. the topics "add" input sits **above** the chip list (order: label → add-control → chips wrapping below), so it doesn't drift down as chips accrue.
- Requires the page to be a direct child of a definite-height container (AppLayout `<main className="flex-1">` inside `h-screen`), so `h-full` resolves.
- **Beware global element selectors leaking from dependencies:** `@neurologyca/circumplex`'s `CircumplexDashboard.css` ships an **unscoped** `header { border-bottom: 1px solid #2a2a35 }` that bundles globally once `CircumplexScatter` is imported and paints a line under *every* app `<header>`. Neutralize it per-element with an explicit `border-0` on headers that must be borderless (the setup header does this).

### Animated accordion (open/close)

For collapsible panels whose **collapsed state must NOT be in the DOM**, use `framer-motion` `AnimatePresence` + a `motion.div` that tweens `height: 0 → auto` and `opacity`, with `overflow-hidden` to clip during the reveal. Keep the existing `{isOpen && …}` mount guard — `AnimatePresence` defers unmount until the exit tween finishes.

```tsx
const reduceMotion = useReducedMotion() // respects prefers-reduced-motion
<AnimatePresence initial={false}>
  {isOpen && (
    <motion.div
      initial={reduceMotion ? false : { height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
      className="overflow-hidden"
    >
      …panel…
    </motion.div>
  )}
</AnimatePresence>
```

Because the exiting panel lingers for its tween, tests that assert disappearance after toggling must `await waitFor(() => expect(queryByTestId(...)).toBeNull())` rather than checking synchronously.

---

## Inputs

### Textarea

```tsx
<div className="flex-1 bg-pulse-bg2 rounded-input shadow-card-hover px-4 py-3 border border-pulse-divider flex items-center">
  <textarea
    rows={1}
    className="w-full resize-none bg-transparent text-pulse-black placeholder-pulse-grey text-sm focus:outline-none leading-normal p-0"
  />
</div>
```

- Container: `flex items-center` for vertical centering of the text
- Textarea: `p-0` to remove browser default padding, `leading-normal` for consistent line height
- Placeholder text: use double quotes (`"text"`) in i18n keys
- Focus state on a wrapper (e.g. an input bar): `focus-within:border-pulse-primary focus-within:ring-[3px] focus-within:ring-pulse-primary/15`. Never toggle focus styles with inline `onFocus`/`onBlur` handlers.
- Send button next to an auto-growing textarea: wrap it in a box exactly one textarea line tall (`flex items-center`, e.g. `h-[2.3125rem]` = 21px line + 16px padding) inside an `items-end` row, so it is centered on a single line and stays at the bottom when the text grows. Never offset it with ad hoc `pb-*`.

### Text input

```tsx
<input className="flex-1 bg-pulse-bg2 rounded-input px-4 py-2.5 text-sm border border-pulse-divider focus:outline-none focus:border-pulse-primary" />
```

Or use the `.input-field` component class for full-width form inputs.

### Filter bar (list filters, e.g. `SessionsPage`)

- A `role="group"` + `aria-label` row inside the list card: `grid grid-cols-1 sm:grid-cols-[1fr_1fr_1.5fr_auto] gap-3 items-end`.
- Each field: visible `<label>` (`text-xs font-medium text-pulse-dark-grey`) linked by `htmlFor`/`id`, control with `.input-field text-sm` (native `type="date"` and `<select>`).
- "Clear filters" is a `.btn-outline text-sm`, `disabled:opacity-40` while no filter is active.
- The count next to the section title switches to "{{count}} of {{total}}" while filtering (`aria-live="polite"`); no matches shows a centered `text-sm text-pulse-dark-grey` notice, not the empty-state `StatePanel`.

---

## Buttons

Use component classes from `src/index.css`. Padding and font-size auto-adapt mobile/desktop via `TOKENS.button`.

| Class          | Usage                              |
| -------------- | ---------------------------------- |
| `.btn-primary` | Primary CTA (navy, white text)     |
| `.btn-outline` | Secondary (transparent, navy text; hover `#E8EAF6`, active `#D4D7EE`, dark `#1E2333` / `#182030`) |

Round icon buttons (send, close):

```tsx
<button className="w-10 h-10 rounded-full bg-pulse-primary text-white flex items-center justify-center hover:bg-pulse-accent transition-colors disabled:opacity-40">
```

Selectable chips (single-select groups):

```tsx
// Unselected
<button className="rounded-full px-3 py-1 text-xs font-medium border border-pulse-divider text-pulse-dark-grey hover:border-pulse-primary hover:text-pulse-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary" aria-pressed={false}>
// Selected
<button className="rounded-full px-3 py-1 text-xs font-medium border bg-pulse-primary text-white border-pulse-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary" aria-pressed={true}>
```

---

## Cards

Use `.card` component class or manually:

```tsx
<div className="bg-white rounded-card border border-pulse-divider shadow-card p-4 md:p-5">
```

Card titles in fixed-width cards (e.g. home `DashboardCard`) must wrap: never `whitespace-nowrap`; use `min-w-0 break-words` on the title and its flex parent. Spanish labels are often much longer than English ones. The same applies to short labels in pills/chips: never `truncate`; drop to one column on narrow layouts (`grid-cols-1 lg:grid-cols-2`) instead of clipping the text.

### Capture screen (`/capture`)

- Background `page-gradient`; content max width `max-w-4xl`; every surface is a `.card` with `rounded-2xl` media inside.
- Primary actions in the capture flow are pills: `rounded-full bg-pulse-primary px-7 py-3 text-sm font-semibold text-white shadow-card`, hover `bg-pulse-accent shadow-card-hover`, `active:scale-[0.97]`, trailing arrow icon that nudges right on hover, `disabled:opacity-40`. Cancel is an outline pill that turns `pulse-error` on hover.
- Kind badge: `rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider` on `bg-pulse-primary/10 text-pulse-primary` (or `pulse-error` for the answer step), with a live indicator: equalizer bars (`wavebar` keyframe) while the question is read, a small pinging dot while recording. A ping is only allowed on these small 8px dots, never on large icons.
- Progress: segmented bar (`h-1.5 rounded-full`, `bg-pulse-divider` track, `bg-pulse-primary` fill, current segment half-filled at 60% opacity). Remaining time: thin bar plus `tabular-nums` seconds.
- Camera ring on the check screen: `ring-4` `ring-pulse-pop-green` when centered, `ring-pulse-negative` otherwise (there is no `pulse-warning` color token).
- The check screen (`CaptureCenterStep`) must fit a laptop viewport without scrolling: grid `md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]`, card `p-5 md:p-6`. Tips are short chips (`engine2.capture.tips.*`, two to six words each) stacked one per row (`flex flex-col gap-2`): `rounded-xl bg-pulse-bg2 px-3 py-2.5 text-[0.8125rem] font-medium`, with a 28px `bg-pulse-primary/10` icon tile (camera, face, sun, person, mic). Do not restate what the live face check already says (centering, distance, light); the only sentence is `engine2.capture.keepTabOpen`. The "center first" hint is `sr-only` (linked with `aria-describedby` to the disabled Start button).
- Spoken-language picker (2026-11-16): always shown under the camera preview (after the device pickers), same `DeviceSelect` field with a speech-bubble icon, `engine2.capture.spokenLanguage.*`. It declares the language the person will speak in; it is independent of the interface language. Until a language is chosen it shows a disabled placeholder option (`spokenLanguage.choose`), Start stays disabled and a `text-xs text-pulse-dark-grey` line (`spokenLanguage.required`, linked by `aria-describedby`) explains why.
- Step buttons (question "Next", answer "Submit response") are disabled until the step clock runs and its minimum is reached; under them a `text-xs text-pulse-dark-grey tabular-nums` line reads "Available in N s". A question step also shows its presentation time as the thin time bar.
- Device pickers (camera / microphone) sit under the camera preview in a `sm:grid-cols-2` grid, only when more than one device exists. Native `<select>` with `input-field rounded-xl pl-9 pr-9 text-sm appearance-none`, a leading `text-pulse-primary` icon and a trailing chevron, with a visible uppercase `text-xs` label linked by `htmlFor`.
- Calibration badge (`bg-pulse-primary/10` with a pulsing `bg-pulse-primary` dot) and progress ring (`text-pulse-primary`) use the brand navy, not green. Green stays only for the "face centered" ring, where it means OK.
- The calibration keeps the black fixation dot in the middle (the person looks at it). Visible copy is only the capturing badge on top and the instruction text below; the title and the `text-4xl tabular-nums` countdown number are hidden (`hidden`, kept in code), so progress shows only through the filling ring. It must also fit a laptop viewport without scrolling: the ring box is a fixed `h-52` (the camera feed is invisible there), never `aspect-[4/3]` (in the `max-w-md` card that adds ~130px and pushes the page into a scroll).

### Empty, error and loading states

A section shows exactly **one** state at a time: loading, error, empty or content. Never render an error message and an empty message together.

- **Error / empty (section level):** use `StatePanel` (`src/components/StatePanel.tsx`). It is a `.card` with a 56px tinted icon tile (`bg-pulse-bg2`, `text-pulse-error` for errors, `text-pulse-primary` for empty), a `text-lg font-bold` title, a `text-sm text-pulse-dark-grey` message and one pill action. Error → outline pill "Retry" with a refresh icon; empty → filled `bg-pulse-primary` pill with a chevron that leads somewhere useful (e.g. `/guided-sessions`). Used by `SessionsPage` and `ProtocolCatalog`. Inside a modal or another card pass `bare` (no card surface, tighter padding), as in the baseline section of `SettingsModal` and `BaselineModal`. `message` is optional.
- **Error (secondary, non-blocking):** when the main content still works (e.g. a secondary list above the main content), use a compact inline pill instead of a panel: `rounded-full border border-pulse-divider bg-pulse-bg2`, error icon, text and a small outline "Retry" pill.
- **Loading:** use the `.skeleton-shimmer` class (defined in `src/index.css`, dark-mode aware, disabled under `prefers-reduced-motion`) on placeholder blocks that mirror the final layout.
- **Motion:** one entrance animation per change, never stacked. The route transition in `AppLayout` is opacity-only (180ms, ease `[0.22, 1, 0.36, 1]`); never translate the route container, because moving an `h-full` child inside the scrolling `<main>` flashes the scrollbar. Pages must not add their own fade on top of it (headers and `StatePanel` render static); only in-page state switches (`AnimatePresence`, 200ms opacity) and list rows (50ms stagger) animate. No looping or `animate-ping` effects on state icons. Always gate with `useReducedMotion()`.

### Results page (Engine 2.0, `Results2Page`)

Blocks in `src/engine2/components/ResultsBlocks.tsx`. Page container `max-w-6xl`, sections separated by `gap-10`, each section titled with `SectionHeading` (`text-xl font-bold text-pulse-black` + optional `text-xs text-pulse-grey` meta on the right).

- **Key insight** (`InsightHero`): compact row, `rounded-card bg-pulse-primary text-white shadow-card px-4 py-3.5 md:px-5 md:py-4`. Left: 36px `rounded-xl bg-white/15` icon tile (pulse icon, springs in). Right: uppercase `text-xs tracking-wider text-white/70` eyebrow, `text-base md:text-lg font-bold` title, `text-sm text-white/85` body. A one-shot light sweep (`via-white/15` gradient) crosses it when it enters the viewport. The only filled-primary surface on the page.
- **Indicator card** (`IndicatorCard`): `<li>` in a `grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3` list. White card with an 88px ring: track `stroke-pulse-divider`, fill `var(--hci-<key>)`. The value is always printed in the centre (`text-pulse-error` when negative) and the label has a matching color dot, so color is never the only signal. Hover lifts `-translate-y-0.5` + `shadow-card-hover` (off under reduced motion). The card's `aria-label` carries label + value.
- **Indicator groups** (`IndicatorGroups`, Measurement only): one block per group, `flex flex-col gap-5` between groups. Group title = Animated accordion pattern: a `<button>` inside `<h3>` (`text-sm font-semibold text-pulse-black`, hover `text-pulse-primary`, `focus-visible:ring-2`), followed by the count (`text-xs text-pulse-grey tabular-nums`) and a 14px chevron that rotates 180° in 200ms; `aria-expanded` + `aria-controls`. Body: the same indicator card grid. All groups start open.
- **Interpretation card** (`InterpretationCard`): white card with a 4px left accent bar and a severity badge (dot + text, `rounded-full border bg-pulse-bg2`). Tones: `info` = `pulse-primary`, `watch` = `pulse-negative`, `alert` = `pulse-error`, none = `pulse-divider` bar and no badge.
- **Chart cards**: `rounded-card border border-pulse-divider bg-white p-4 md:p-6 shadow-card` under a `SectionHeading`.
- **Timeline playback** (`HciPlayback`): SVG measured with `ResizeObserver` (height 380, 280 under 560px). Grid `stroke-pulse-divider`, axis text `fill-pulse-grey tabular-nums`. Each HCI is a monotone-cubic line in `var(--hci-<key>)`: a ghost at 0.16 opacity for the whole session plus the lit line clipped up to the playhead (2px, 2.4px with 5 or fewer visible; gradient area only with 3 or fewer). Playhead `stroke-pulse-black` at 0.5 opacity with the time above it; one dot per line (`--color-surface` fill, HCI stroke). Meters panel `rounded-card border bg-pulse-bg2 p-4` (`lg` right column, 15rem): clock `text-2xl font-bold tabular-nums`, one row per visible HCI with value and a 6px bar; the current top value's label turns `text-pulse-black`. Controls reuse the segmented-pill pattern (`rounded-full border bg-pulse-bg2 p-0.5`, active `bg-white shadow-card`) for All/None and speed, a filled `bg-pulse-primary` pill for Play/Pause, and HCI chips (dot + label, inactive `opacity-40` with a hollow dot). Hovering a chip dims the other lines, dots and meters. Color is never the only signal: every meter prints its value and every chip its name. The scrubber sits under the chart, sized to the plot's time axis (`marginLeft: M.l - 8`, `width: plotW + 16`) so seconds line up; it uses `.range-scrub` (`src/index.css`: 4px `pulse-divider` track, 16px `pulse-primary` thumb with a white border, focus halo, dark overrides; keep the thumb size equal to `SCRUB_THUMB`). Never use a native unstyled range next to a chart axis: thumb sizes differ per browser and the positions drift.
- **Indicator units (2026-11-16)**: the 0..100 indices print no "%" (they are not percentages). Only Attention carries "%", shown as the share of frames with attention (`displayIndicator`, × 100), with an `engine2.results.attentionNote` caption (`text-xs text-pulse-dark-grey`) under the grid. When the interpretation names the context's relevant indicators (`selected_ehcis`), they replace the six fixed rings and the meta reads `engine2.results.relevantMeta`.
- **Interpretation meta line**: under the interpretation heading, one `text-sm text-pulse-dark-grey` row with the main emotion (term in `font-semibold text-pulse-black`, untranslated: it is a catalogue term) and who the reading is for (`readingFor` / `defaultReading`). Interpretation states (`interpreting` with a 16px spinner, `stillInterpreting` / `notInterpreted` / `interpretationFailed`) use the dashed `rounded-card border-dashed` box, with an outline pill "Ask for the interpretation again" when it can be asked again; `degraded` adds a `role="status"` white notice above the reading.
- **By question**: one white `rounded-card border shadow-card p-5` per question in an `<ol>` (inside `Reveal`): uppercase `text-xs` eyebrow "Question N", the question in `text-base font-semibold`, a "What you said" label and the transcript (or the reason there is none, never an empty box) in `text-sm`, and the indicator means as static chips (`rounded-full bg-pulse-bg2 px-3 py-1 text-xs tabular-nums`).
- **Responsible use**: an always-visible `<aside>` at the end of the page (`rounded-card border bg-white px-5 py-4 text-xs`). In Wellness it adds the crisis help line (`role="note"`, same muted `text-xs text-pulse-dark-grey` as the rest of the aside), which also shows on the capture screen as a muted footer (`<footer>`, centered `text-xs text-pulse-dark-grey`, no box), hidden during the baseline measurement (nothing must compete with the fixation point). Never place it at the top or highlighted: it reads as alarming.
- **Interpretation text**: render Engine text with `RichText` (lists `list-disc`/`list-decimal pl-5 marker:text-pulse-grey`, `gap-1.5`; bold `font-semibold text-pulse-black`), never as raw text with `whitespace-pre-line`: the Engine writes Markdown.
- **Loading**: `ResultsSkeleton` (`.skeleton-shimmer` blocks mirroring hero, 6 indicators, 2 sections, chart). **Error**: `StatePanel` tone `error` with Retry.
- **Motion (documented exception to the global Motion rule, requested 2026-11-06)**: this page is scroll-driven. `Reveal` wraps every block (section headings, key insight, interpretation cards, chart cards, actions): opacity 0 → 1, y 28 → 0, scale 0.98 → 1, blur 4px → 0, 550ms, ease `[0.22, 1, 0.36, 1]`; blocks appear when scrolled into view and hide again when scrolled out, in both directions. **Anti-jitter rules (mandatory):** (1) never observe the element that moves: `Reveal` observes a static wrapper `div` and animates an inner `motion.div` (with `whileInView` on the moving element, its translated box crosses the threshold back and forth and the block vibrates); (2) hysteresis via `useRevealVisible`: show when the block is inside the viewport inset by 10% (`margin: '-10% 0px -10% 0px'`), hide only once it is completely out; (3) inner details (heading underline, accent bar, badge, insight sweep) read the block state from `RevealContext`, never their own observer; hiding is instant (no delay); (4) no blank first paint: `useRevealVisible` measures the block in a layout effect at mount and reveals it immediately if it is already on screen, instead of waiting for the observer's first async callback. Heavy charts (`HciTimeGraph`, `CircumplexScatter`) are wrapped in `DeferredMount`: they mount 450ms after their card is revealed, with a `.skeleton-shimmer` placeholder of similar height (`h-72` / `h-96`) meanwhile, so they never block the first paint of the rest of the page. Indicator cards follow the same pattern (static `<li>` observed, inner card animated): card, ring (`strokeDashoffset`) and count-up replay on every entry and reset on exit, 70ms stagger. Interpretation cards: 80ms offset on the second column, accent bar grows (`scaleY`), severity badge springs in. Section headings draw a 32px `bg-pulse-primary` underline. Hover: cards lift (`y -3/-4`) with `shadow-card-hover`. Page header slides down once on mount; state switch via `AnimatePresence mode="wait"` (200ms opacity). Everything is static under `useReducedMotion()` (`Reveal` renders a plain `div`).

Card carousels (`DashboardCardScroller`, e.g. the guided sessions on Home): each side has a full-height edge strip (`w-10 md:w-14`) that is itself the prev/next button, so a click anywhere in the margin scrolls. The strip carries the `from-pulse-bg` fade and a small 28px round arrow (`w-7 h-7 rounded-full border border-pulse-divider`, hover `border-pulse-primary text-pulse-primary`). Rendered only when the row overflows. With a mouse, press and drag on the row to scroll (`cursor-grab`); a drag never triggers the card click.

Home contexts edit mode (`ContextLayoutEditor`): a header strip (`rounded-2xl bg-pulse-primary/5 border border-pulse-primary/30 px-4 py-3`, `text-sm font-semibold` title, `text-xs` hint) with `.btn-outline` Cancel and `.btn-primary` Save. Below it, "Visible" and "Hidden" sections, each a drop zone (`min-h-[10rem] rounded-2xl border-2 border-dashed border-pulse-divider p-3`, `border-pulse-primary bg-pulse-primary/5` while a card is dragged over it). Each card keeps its exact Home size (same `flex` wrapper, card `h-full`); its controls are overlaid inside the card, over the image (`absolute top-4 left-4 right-4`): a grip handle button on the left (`aria-label`, arrow keys reorder) and a switch on the right (`role="switch"`, same track/knob as the Settings `Toggle`, with its state label), both on `rounded-full bg-white/90 shadow-sm` pills. Hidden cards render at `opacity-60` (the controls stay at full opacity); the dragged card at `opacity-40`. The card itself gets `tabIndex={-1}` (it is not an action in edit mode).

Settings → Tools option rows: full-width `<button>` (`rounded-xl border border-pulse-divider px-4 py-3`) with an icon, a `text-sm font-medium` title and a `text-xs text-pulse-grey` description. The icon aligns with the title line, not the center of the row: row `flex items-start gap-2`, icon inside a `flex h-5 items-center shrink-0` span (h-5 = the title's line height).

---

### Wordmark and text selection

- The wordmark reads `pulse` only (no "kopernica"), in NeuroFont with the flipped `e`, solid `var(--color-brand-blue)` (no gradient). Same on the Welcome header, the sidebar and the mobile header; the collapsed sidebar shows `p`. Until 2026-12-09 it was "kopernica pulse" with the `#3095FF → #0052D9` gradient (`.text-brand-gradient` in `src/index.css` is now unused).
- `.btn-primary` focus outline: `2px solid var(--color-brand-blue)` (`#222A76` light, `#8EA2FF` dark; `#2563EB` until 2026-12-09).
- `::selection` uses `--color-brand-blue-selection` (`rgba(34, 42, 118, 0.18)`, dark `rgba(142, 162, 255, 0.28)`), green until 2026-12-09.

## Border radii

| Class           | Value     | Usage            |
| --------------- | --------- | ---------------- |
| `rounded-card`  | 1rem      | Cards, modals    |
| `rounded-input` | 0.75rem   | Inputs           |
| `rounded-btn`   | 3.25rem   | Buttons (pill)   |
| `rounded-full`  | 50%       | Icon buttons     |
| `rounded-sm`    | 0.5rem    | Small accents    |

---

## Shadows

| Class               | Usage                             |
| ------------------- | --------------------------------- |
| `shadow-card`       | Default card surface              |
| `shadow-card-hover` | Input containers, hover elevation |
| `shadow-modal`      | Modals, dropdowns                 |

---

## Navigation

### Sidebar nav item

Active and inactive states are handled by `linkClass` in `AppLayout.tsx`. Do not override nav item styles in individual pages.

The active background (`bg-pulse-nav-active border border-pulse-nav-border`, brand blue: light `#E8EAF6` fill with navy `#222A76` border; dark theme `#1A1F3D` / `#3A4290`; green until 2026-12-04) is not part of `linkClass`: it is a `motion.span` with a shared `layoutId` that slides between items with a spring (`stiffness: 520, damping: 40`). Inactive items get `hover:bg-pulse-divider/50 hover:text-pulse-black`; every item has a `focus-visible:ring-2 ring-pulse-primary`.

### Sidebar privacy row

Privacy is a quiet secondary row, not a card: it reuses `linkClass` so it shares the rhythm of the nav items, sits just above the bottom-bar divider, and never competes with primary navigation.

```tsx
<button className={`group w-full ${linkClass({ isActive: false })}`}>
  <span className="text-pulse-grey group-hover:text-pulse-primary">{shieldCheck}</span>
  <span>{t('navPrivacy')}</span>
  <span className="ml-auto opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">{chevronRight}</span>
</button>
```

Collapsed sidebar: same button, icon only, with `title` and `aria-label`. Contact is not in the sidebar: it is the **Contact** section in Settings (`ContactContent`).

### Privacy modal layout

`max-w-3xl`, fixed height `h-[min(720px,90vh)]`. No accordion: every section is visible in one continuous scroll.

- **Index (md and up):** left `w-60` column, `bg-pulse-bg border-r`, one `text-xs` button per section (icon + title). The active one (scroll-spy) uses `bg-pulse-nav-active font-semibold` with a `text-pulse-primary` icon and `aria-current`. Clicking scrolls the content to that section (smooth unless reduced motion).
- **Content:** each `<section>` has a `w-7 h-7 rounded-lg bg-pulse-primary/10` icon chip + `text-sm font-semibold` `<h3>`; the body is indented to the title. The two notices (Data Protection, Confidentiality) are separated from the detailed sections by a divider.
- **Mobile:** the index is hidden; the content reads as a single column.

### Legal notice (`PrivacyNotice`)

Used by the privacy modal and Settings > Contact. Each block is a `<section>` with an `<h3>` in the section-label style (`text-xs font-semibold text-pulse-dark-grey uppercase tracking-wider`) and a `text-sm leading-relaxed text-pulse-dark-grey` paragraph. Emails inside the text are rendered as `mailto:` links (`text-pulse-primary underline`). Inside Contact it sits in a `rounded-xl border border-pulse-divider bg-pulse-bg2 p-4` box.

## Motion

Use `framer-motion` and always gate with `useReducedMotion()` (or Tailwind `motion-safe:`).

| Moment | Spec |
| --- | --- |
| Page entry (AppLayout `<Outlet />`) | opacity 0 → 1, y 8 → 0, 320ms, ease `[0.22, 1, 0.36, 1]` |
| Nav active pill | shared `layoutId`, spring 520 / 40 |
| Modal entry | backdrop opacity 180ms; panel opacity + y 12 → 0 + scale 0.98 → 1, 280ms, same ease |
| Accordion | height 0 → auto + opacity, 220ms (see Animated accordion) |

Motion answers user actions or marks a page change. No looping decoration, no staggered entrance on every card. Exception: the Engine 2.0 results page uses scroll-driven reveals (see Results page).

### Nav labels (i18n keys)

| Key           | EN        | ES          |
| ------------- | --------- | ----------- |
| `navHome`     | Home      | Inicio      |
| `navGuidedSessions` | Guided sessions | Sesiones guiadas |
| `navSessions` | Results   | Resultados  |

---

## Localization rules

- All placeholder text uses double quotes: `"text in double quotes"`
- All UI text must have keys in both `src/i18n/en.json` and `src/i18n/es.json`
- Never hardcode display strings in components

---

---

## Accessibility

All UI must meet WCAG 2.1 AA. These are non-negotiable requirements, not suggestions.

### Semantic HTML

- Use the correct element for the job. Never use `<div>` or `<span>` where a semantic element exists.
- `<main>` wraps the page content (done in `AppLayout.tsx`).
- `<nav>` wraps navigation (done in `AppLayout.tsx`).
- `<aside>` for the sidebar (done in `AppLayout.tsx`).
- `<header>` for the top bar (done in `AppLayout.tsx`).
- `<form>` wraps any group of form controls.
- `<button type="button">` for actions that do not submit a form.
- `<button type="submit">` for form submission.
- `<h1>` once per page; `<h2>` for sections within the page; never skip heading levels.
- `<ul>` / `<li>` for lists of items (chips, nav items, message lists).

### Interactive elements

Every clickable element must be a `<button>` or `<a>`. Never make a `<div>` or `<span>` clickable.

Icon-only buttons (no visible text) **must** have `aria-label`:

```tsx
<button aria-label={t('closeLabel')} ...>
  <CloseIcon />
</button>
```

Toggle buttons must reflect state with `aria-expanded` or `aria-pressed`:

```tsx
<button aria-expanded={isOpen} aria-label={t('languageToggleLabel')} ...>
```

Custom checkbox controls (styled `<button>` acting as checkbox) must use:

```tsx
<button role="checkbox" aria-checked={agreed} ...>
```

### Focus management

Never use `focus:outline-none` alone — it removes the focus indicator for keyboard users. Always pair it with a visible replacement:

```tsx
className="focus:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:ring-offset-1 rounded-sm"
```

The `focus-visible:ring-*` classes only show the ring when navigating by keyboard (not on mouse click), which is the correct UX.

Modals must trap focus: when a modal opens, focus moves to the first focusable element inside it. When it closes, focus returns to the trigger element. (Implement with a `useEffect` + `focus()` call or a library like `focus-trap-react`.)

### Form labels

Every `<input>`, `<select>`, and `<textarea>` must have an associated `<label>` via `htmlFor` + matching `id`:

```tsx
<label htmlFor="login-email">Email</label>
<input id="login-email" ... />
```

Use the `FieldGroup` component in `LoginPage.tsx` as the pattern for form fields — it handles the `htmlFor`/`id` link automatically via the `inputId` prop.

Never use `placeholder` as a substitute for a label — placeholders disappear on input and have low contrast.

### Modals / dialogs

```tsx
<div
  role="dialog"
  aria-modal="true"
  aria-labelledby="modal-title-id"
>
  <h2 id="modal-title-id">...</h2>
  <button aria-label={t('closeLabel')}>...</button>
</div>
```

- `role="dialog"` tells assistive tech this is a modal.
- `aria-modal="true"` prevents screen readers from reading background content.
- `aria-labelledby` points to the modal's visible title element.
- The close button always has `aria-label`.

### Error and status messages

Use `role="alert"` for error messages so screen readers announce them immediately:

```tsx
{error && <p role="alert" className="text-pulse-error text-sm">{error}</p>}
```

Use `aria-live="polite"` for non-critical status updates (loading states, success messages).

### Required consent (session start modals)

Pattern used by `ProtocolStartModal`. Hierarchy: the session description is the main content (`text-base text-pulse-black`, under a `text-xs uppercase tracking-wide text-pulse-grey` label); the legal text is secondary and sits inside a consent box (`rounded-xl border-2 border-pulse-divider bg-pulse-bg2 p-4`) in `text-xs text-pulse-dark-grey`, with the checkbox label in `text-sm font-medium`. The legal text is collapsed by default: its heading ("How we use your camera and microphone") is a full-width button inside the `<h3>` (`aria-expanded`, `aria-controls` while open, chevron that rotates 180° in 200ms) that opens the text with the Animated accordion pattern; the checkbox stays visible at all times.

Levelled families (protocols named `<Family> L<n> - <Title>` or `<Family> - Level <n>`, with or without `- 1 Question`, e.g. Clarity Under Pressure, Projected Authenticity and Speech Hiring) do not list one radio per protocol. A protocol of the group without a level (Speech Hiring's "full battery", every level in one session) is the Full session format: with it selected there is no carousel, only the "About this session" block (`engine2.aboutSession`, the protocol objective). A level without a title (Speech Hiring) shows "Level n" as the slot's only label, in `text-sm font-medium`. They show a format choice only when both formats exist: a segmented pill control (`rounded-full bg-pulse-bg2 p-1`, selected segment `bg-white text-pulse-primary shadow-card`, radios `sr-only`) reading "1 question" / "Full session" (1 question first and selected by default). Right under the toggle, a `text-sm text-pulse-dark-grey` line (`aria-live="polite"`, `engine2.formatQuestionCount` with plurals) says how many questions the selected protocol has, e.g. "This session has 5 questions."; hidden when the count is 0. Below it, "Difficulty level" is a compact vertical, cyclic carousel (`LevelCarousel`, `role="listbox"` with `aria-activedescendant`): a 135px viewport (52px slots) shows the selected level in the middle (`border-2 border-pulse-primary bg-pulse-primary/5`, full opacity) with most of each neighbour visible above and below (no border, `scale(0.9)`, opacity 0.5, clickable), faded at the edges with a vertical `mask-image` gradient. Each slot shows, centred, a small uppercase `text-[10px] text-pulse-grey` "Level n" and the level title (`text-sm font-medium`, truncated). The difficulty meter (bars per level) is hidden (`hidden`, code kept). It rotates with two stacked round outline arrow buttons to the right of the viewport (`w-8 h-8 rounded-full border border-pulse-divider`, `aria-label` "Previous level" / "Next level"), the mouse wheel (one step per 320ms, the modal does not scroll), a vertical swipe (30px) and ArrowUp/ArrowDown when focused; moves animate `translateY`, scale and opacity in 380ms with the modal ease `cubic-bezier(0.22, 1, 0.36, 1)`. Under it, a small outline pill "Random" button (`px-3 py-1 text-xs`) spins the carousel like a roulette (two laps, then on to a random level other than the current one; each tick's transition is linear and lasts exactly until the next tick, 55ms + 400ms x progress^2.2, so the ring moves continuously and slows down; the last slot lands in 620ms with the same ease) and announces the result in an `aria-live="polite"` region; controls are disabled while it spins. Under reduced motion moves are instant and Random jumps straight to the result. No dropdown and no objective there: the 1 Question objectives are written for integrators.

The primary CTA stays enabled even without consent. Clicking it without the checkbox:
- turns the box red (`border-pulse-error bg-pulse-error/5`, label and heading in `text-pulse-error`);
- scrolls the box into view (`scrollIntoView({ block: 'center' })`, instant under reduced motion) and focuses the checkbox;
- shakes the checkbox (`ring-2 ring-pulse-error ring-offset-2 motion-safe:animate-shake`, keyframe `shake` in `tailwind.config.cjs`); the checkbox is remounted via `key` so the shake replays on every blocked click;
- shows a `role="alert"` message linked with `aria-describedby` and sets `aria-invalid`. Checking the box clears the error.

### Images

- Decorative images (background art, illustrations with no informational value): `alt=""`
- Informational images: `alt` must describe the content.
- Never omit the `alt` attribute entirely.

### Color and contrast

- Never convey information by color alone (e.g., "the red items are errors" — also use an icon or text).
- All text must meet WCAG AA contrast:
  - Normal text: 4.5:1 minimum against background
  - Large text (18px+ bold or 24px+ normal): 3:1 minimum
- `text-pulse-dark-grey` (`#575757`) on `bg-pulse-bg` (`#FDFDF9`) passes AA for body text.
- Never hardcode hex colors in components — only token classes guarantee audited contrast.
- Interactive focus rings must have 3:1 contrast against adjacent colors.

### Keyboard navigation

- All interactive elements reachable and operable via Tab / Shift+Tab / Enter / Space.
- Never use `tabIndex={-1}` to hide a focusable element that is visually present (use it only for programmatic focus control, e.g., returning focus to a trigger after a modal closes).
- Dropdown menus must close on Escape.
- Modals must close on Escape.

### ARIA landmark roles

The page already has correct landmarks via semantic HTML in `AppLayout.tsx`. Do not add redundant `role="main"`, `role="navigation"` etc. on top of `<main>`, `<nav>` — that creates duplicate landmarks.

### Screen reader text (visually hidden)

For text that should be read by screen readers but not shown visually, use Tailwind's `sr-only` class:

```tsx
<span className="sr-only">{t('loading')}</span>
```

---

## What to never do

- Never use `text-[2.25rem]`, `text-4xl`, `text-5xl` for h1 — use `.heading-page`
- Never hardcode hex colors — use Tailwind token classes (`text-pulse-black`, `text-pulse-dark-grey`, etc.)
- Never add `font-semibold` or `font-bold` to h1 — `.heading-page` sets `font-extrabold`
- Never add `md:mx-8` margin to a content container — control width at the page level with `max-w-*`
- Never use single quotes in placeholder i18n values
- Never use `focus:outline-none` alone — always add `focus-visible:ring-*` alongside it
- Never make a `<div>` or `<span>` clickable — use `<button>` or `<a>`
- Never use `tabIndex={-1}` on a visually present interactive element
- Never use `placeholder` as a substitute for a `<label>`
- Never use `role="alert"` on elements that are always in the DOM — only on elements that appear dynamically to report errors
