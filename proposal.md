# Mini Khata — Application Specification

## Overview

**Mini Khata** is a client-side personal ledger web application for recording informal credit/debit transactions between the user and parties (people or accounts). It runs entirely in the browser with no backend: data persists in `localStorage`.

The app follows **Spec-Driven Development (SDD)** and a strict **Model–View–Controller (MVC)** layout within a single `app.js` file. The UI is a **pure reflection** of application state—no DOM scraping, no inline visibility hacks, and no mixing of data logic with rendering.

## File Structure

The project is intentionally limited to exactly four deliverable files:

| File | Role |
|------|------|
| `index.html` | Semantic markup, accessibility, structure |
| `style.css` | Premium dark theme, glassmorphism, layout, responsiveness |
| `app.js` | MVC: state, business logic, rendering, events |
| `proposal.md` | This specification document |

No subdirectories, build tools, or asset folders. All visual styling lives **strictly** in `style.css`.

---

## Domain Model

### Entry

Each ledger entry is an object:

```json
{
  "id": 1716652800000,
  "partyName": "string",
  "amount": 100.50,
  "type": "take | give",
  "date": "YYYY-MM-DD",
  "note": "string (optional)"
}
```

| Field | Description |
|-------|-------------|
| `id` | Unique timestamp-based identifier |
| `partyName` | Counterparty name |
| `amount` | Positive number |
| `type` | `take` = Jama (receive) · `give` = Udhar (give) |
| `date` | ISO date string (`YYYY-MM-DD`) |
| `note` | Optional description |

- **`take` (Jama / Take)** — Value the user receives; **increases** net balance.
- **`give` (Udhar / Give)** — Value the user gives; **decreases** net balance.

### Application State

```javascript
State = {
  entries: Entry[],      // authoritative list (single source of truth)
  searchQuery: string    // lowercase filter term; "" = no filter
}
```

**Single source of truth:** Balance, analytics, table rows, empty states, and CSV export are all derived from `State` through Model functions. The View never reads the DOM for calculations. The Controller updates state via the Model, then triggers a full re-render through `View.render()`.

**Persistence:** `localStorage` key `khataEntries` — JSON-serialized array of entries.

---

## Architecture (`app.js`)

`app.js` is organized into three clearly commented sections:

### Model — State & Data Logic

| Responsibility | Functions |
|----------------|-----------|
| Initialization | `init()` — load from `localStorage` |
| Persistence | `persist()` — save `State.entries` |
| Mutations | `addEntry()`, `deleteEntry()`, `setSearchQuery()` |
| Queries | `getFilteredEntries()`, `getSortedFilteredEntries()` |
| Calculations | `computeNetBalance()`, `computeAnalytics()` |
| Export | `generateCSV()` |
| View snapshot | `buildRenderPayload()`, `createEntryFromForm()` |

All filtering, sorting, balance math, analytics percentages, and CSV generation happen **only** in the Model.

### View — UI Rendering & DOM Updates

- Caches DOM references once (`cacheElements()`)
- `render(payload)` — complete UI sync from Model payload:
  - Net balance display and tone class (`positive` / `negative` / neutral)
  - Analytics progress bar `width` and legend text
  - Transaction table (full rebuild from filtered array)
  - Entry count and empty / no-match states
- `escapeHtml()` for safe text insertion
- No business logic; no reading form/table DOM for totals

### Controller — Event Listeners & User Actions

| Event | Flow |
|-------|------|
| Form submit | `createEntryFromForm` → `addEntry` → `persist` → `syncUI()` |
| Search `input` | `setSearchQuery` → `syncUI()` |
| Delete click (delegated) | `deleteEntry` → `persist` → `syncUI()` |
| Download CSV | `generateCSV()` → Blob download |
| Init | `Model.init()` → bind events → `syncUI()` |

`syncUI()` always calls `View.render(Model.buildRenderPayload())`.

---

## Features (Implemented)

### 1. Search / Filter

**UI:** Search input in the Transaction History section (`#searchInput`).

**Behavior:**

1. Controller listens to `input` events and calls `Model.setSearchQuery(value)`.
2. `searchQuery` is stored in `State` (trimmed, lowercased).
3. Model filters `State.entries` by matching against party name, note, type labels (`take`/`jama`/`give`/`udhar`), date, and amount string.
4. View **completely re-renders** the table from `getSortedFilteredEntries()` (newest first).
5. Entry count and empty-state copy reflect filter status.

**Constraints:**

- No `display: none` or CSS-based row hiding.
- Non-matching entries are **not** present in the DOM.
- Net balance remains computed over **all** entries (full ledger); only the visible list and CSV respect the filter.

---

### 2. CSV Export

**UI:** “Download CSV” button (`#downloadCsv`) in the table toolbar.

**Behavior:**

1. Controller handles click; no CSV logic in View or Controller beyond triggering download.
2. Model `generateCSV()` builds the string from **filtered, sorted** entries (same dataset as the visible table).
3. Columns: `Date`, `Party`, `Note`, `Type`, `Amount`.
4. Party and note fields are quoted; internal double quotes escaped per CSV convention.
5. Type column uses human labels: `Jama/Take` or `Udhar/Give`.
6. Browser download via Blob; filename pattern: `mini-khata-YYYY-MM-DD.csv`.

**Constraints:**

- CSV is generated **only** from `State` via the Model—never from scraped table HTML.

---

### 3. Analytics Progress Bar

**UI:** “Transaction Mix” card with stacked progress track (`#jamaBar`, `#udharBar`) and legend labels (`#jamaLabel`, `#udharLabel`).

**Behavior:**

1. Model `computeAnalytics()` sums amounts across **all** entries:
   - `jamaTotal` — sum of `take` amounts
   - `udharTotal` — sum of `give` amounts
2. Percentages: `jamaPercent = jamaTotal / (jamaTotal + udharTotal) × 100` (and likewise for Udhar). If combined total is zero, both percentages are `0`.
3. View applies percentages **only** as CSS `width` on progress segments and updates legend text with amounts and rounded percentages.

**Visual mapping (see Design System):**

- Jama segment: neon green gradient with glow
- Udhar segment: coral / soft red gradient with glow

**Constraints:**

- All math lives in the Model; View does not calculate ratios.

---

### 4. Delete Entry

**UI:** Per-row “Delete” button (`.btn-delete`) with `data-id` attribute.

**Behavior:**

1. Controller uses event delegation on `#entriesTableBody`.
2. On click: `Model.deleteEntry(id)` removes the entry from `State.entries` by `id`.
3. `Model.persist()` writes updated array to `localStorage`.
4. `syncUI()` performs a **full re-render** (balance, analytics bar, table, counts).

**Constraints:**

- State array is updated **before** any UI update.
- No partial DOM row removal without going through `syncUI()`.

---

## Design System — Premium Dark Theme

All styling is defined in `style.css` using CSS custom properties, glassmorphism, neon accents, and motion. No theme logic in HTML or JavaScript.

### Design intent

A **high-end, futuristic fintech** aesthetic: deep dark surfaces, frosted glass cards, soft neon highlights for Jama vs Udhar, and smooth interactive feedback—readable, accessible, and mobile-friendly.

### Color palette

| Token | Value / role |
|-------|----------------|
| `--bg-deep` | `#0d0d12` — base canvas |
| `--bg-mid` | `#121218` — gradient mid-tone |
| `--bg-surface` | `#1e1e2f` — elevated surface reference |
| `--glass-bg` | `rgba(30, 30, 47, 0.55)` — card fill |
| `--neon-jama` | `#39ff88` — primary Jama / positive accent |
| `--neon-udhar` | `#ff6b6b` — primary Udhar / negative accent |
| `--neon-udhar-coral` | `#ff8a7a` — softer Udhar highlight |
| `--accent` | `#7c6cf0` — primary actions (buttons, focus) |
| `--text` | `#f0f0f5` — primary copy |
| `--text-muted` | `#8b8ba3` — secondary copy |

`color-scheme: dark` is set on `html` for native control theming.

### Background & atmosphere

- Multi-layer **fixed** background: radial purple / green / coral glows over a vertical gradient (`#121218` → `#0d0d12`).
- Subtle **grid overlay** via `body::before` with radial mask for depth.
- No external image assets; effects are CSS-only.

### Glassmorphism (cards)

Applied to `.balance-card`, `.analytics-card`, `.form-card`, `.table-card`:

- Semi-transparent fill + `backdrop-filter: blur(16px)`
- Thin luminous border (`rgba(255, 255, 255, 0.08)`)
- Gradient edge highlight pseudo-element
- Hover: slight **lift** (`translateY(-3px)`), stronger border, deeper shadow

### Typography

- **Inter** loaded via `@import` (Google Fonts) in `style.css`.
- App title: gradient clip (white → violet → neon green) with soft drop-shadow glow on hover.
- Section headings: uppercase, wide letter-spacing, muted color.
- Balance amount: large tabular numerals with **neon text-shadow** when positive (Jama green) or negative (Udhar red).

### Neon & semantic color usage

| UI element | Treatment |
|------------|-----------|
| Positive balance / Jama cells | `--neon-jama` + green glow |
| Negative balance / Udhar cells | `--neon-udhar` + coral glow |
| Progress bar (Jama) | Green gradient + `box-shadow` glow |
| Progress bar (Udhar) | Coral-to-red gradient + glow |
| Primary button | Violet gradient + accent glow |
| Secondary (CSV) | Glass violet tint, border glow on hover |
| Delete button | Translucent red background; full coral glow on hover |

### Forms & inputs

- Dark translucent inputs on glass cards.
- Focus ring: violet glow (`--accent-glow`); search field uses subtle **green** focus accent.
- Custom-styled `<select>` (dark dropdown arrow via inline SVG data URI).

### Motion & interaction

- Default transition: `0.25s cubic-bezier(0.4, 0, 0.2, 1)`.
- Cards: staggered **fade-rise** entrance animation on load.
- Buttons: hover lift + intensified glow; active press scale on primary.
- Table rows: hover background tint + inset highlight.
- **`prefers-reduced-motion`:** animations and hover transforms minimized for accessibility.

### Responsive layout

- **Desktop:** Two-column form grid; full data table with header row.
- **≤640px:** Single-column form; toolbar stacks; table becomes **card rows** with `data-label` pseudo-labels; glass-styled row cards with horizontal slide on hover.

### Accessibility (unchanged by theme)

- Semantic landmarks (`header`, `main`, `section`)
- Associated labels, `aria-live` on balance, table `caption`, `scope` on headers
- Visible focus states (enhanced for dark theme)
- `.visually-hidden` utility for screen-reader-only text

---

## UI / UX Summary

| Area | Specification |
|------|----------------|
| Theme | Premium dark only; no light mode toggle |
| Layout | Centered max-width container (~900px) |
| Cards | Glassmorphism with hover elevation |
| Data viz | Stacked neon progress bar for Jama vs Udhar mix |
| Interactions | Smooth hovers; no DOM-based filtering |
| Persistence | Automatic on add/delete |

---

## Non-Goals

- Multi-user sync, authentication, or server API
- Edit-in-place for existing entries
- CSV import
- Light theme or theme switcher
- Files or folders beyond the four deliverables

---

## Verification Checklist

- [ ] Add Jama and Udhar entries; net balance updates with correct sign/color glow
- [ ] Analytics bar shows correct green/red proportions and legend amounts
- [ ] Search filters the table; entry count shows “filtered”; clearing search restores full list
- [ ] CSV download contains only filtered rows when search is active
- [ ] Delete removes entry, updates balance/bar/table, and survives page refresh
- [ ] No DOM scraping for totals, filters, or export
- [ ] MVC sections in `app.js` remain separated (Model / View / Controller)
- [ ] Dark glass theme renders on desktop and mobile (card table on narrow screens)
- [ ] Exactly four project files: `index.html`, `style.css`, `app.js`, `proposal.md`
