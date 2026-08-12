# Random Fact Block — Technical Design

## Overview

A responsive content card that surfaces random knowledge entries from the Wikipedia Random Summary API. Primary engagement driver for the Intellectus discovery platform, authored via EDS document-based tables.

## Files

```
blocks/random-fact/
  random-fact.js       # Block decoration, API fetch, state, DOM construction
  random-fact.css      # Layout, responsive, animation, skeleton styles
  random-fact.test.js  # Unit tests
  design.md            # This file
```

## DOM Structure

Root element: `<div class="random-fact" aria-live="polite">`

Three mutually-exclusive states controlled by class on root (`.is-loading`, `.is-loaded`, `.is-error`):

1. **Skeleton** — shimmer placeholders (label, title, lines, image rectangle)
2. **Card** — `.random-fact-card` containing:
   - `.random-fact-content`: status label, h2 title, description, category tags, progress bar, CTA button
   - `.random-fact-image`: img element + bookmark button (absolute positioned)
3. **Error** — message paragraph + retry button

All DOM built with `createElement`/`append`/`textContent` (no `innerHTML`) for Trusted Types compliance.

## API Integration

**Endpoint:** `https://en.wikipedia.org/api/rest_v1/page/random/summary`

**Field mapping:**

| API field | UI element |
|-----------|-----------|
| `title` | `.random-fact-title` (h2) |
| `extract` | `.random-fact-description` (p) |
| `thumbnail.source` / `originalimage.source` | `.random-fact-image img` |
| `description` | `.random-fact-tag` spans (split on comma) |
| Word count of `extract` ÷ 200 | `.random-fact-readtime` |

**Deduplication:**
- Seen `pageid` values stored in `sessionStorage` key `random-fact-seen`
- On fetch: if `pageid` already seen, retry up to 3 times
- Array capped at 100 entries (drop oldest half when exceeded)

**Error handling:**
- Non-2xx / network error → show error state with retry button
- Missing thumbnail → brand gradient placeholder (`#3525cd` → `#4f46e5`)
- Missing `description` → hide categories section

## CSS Layout

Mobile-first, single breakpoint at 900px.

| Viewport | Layout |
|----------|--------|
| < 900px | `flex-direction: column`; image first (`order: -1`); full-width CTA below card |
| ≥ 900px | `grid-template-columns: 1fr 1fr`; text left, image right |

**Design tokens (from DESIGN.md):**
- Card: `#ffffff` bg, `1px solid #c7c4d8` border, `0.75rem` radius, `0 4px 12px rgba(0,0,0,0.03)` shadow
- Title: Playfair Display 48px/700 (desktop), 32px/700 (mobile)
- Body: Inter 16px/1.6
- CTA: `#4f46e5` bg, `#fff` text, `border-radius: 9999px`
- Status dot: `#4f46e5`

## Animations

**Crossfade (300ms ease):** card opacity 1→0 on fetch start, 0→1 on render complete. Disabled by `prefers-reduced-motion: reduce`.

**Skeleton shimmer:** sliding gradient `background-size: 200% 100%`, 1.5s infinite. Also disabled by reduced motion.

## Scroll Progress Bar (Mobile)

`IntersectionObserver` on `.random-fact-description` with 20 thresholds. Fill width scales 0–100% as description visibility increases. Re-initialized on each content swap.

Guarded by `window.matchMedia('(max-width: 899px)')`.

Visual: 4px track (`#eceef0`) with fill in primary (`#4f46e5`), read-time label right-aligned.

## Bookmark Button

Semantic `<button>` with `aria-label="Bookmark this entry"`. Positioned absolute bottom-right of image area (desktop only, hidden on mobile). Click handler: `console.debug('bookmark: not yet implemented')`.

## Accessibility

- `aria-live="polite"` on root
- Focus returns to CTA after content swap
- `img alt` = API `title`; gradient fallback gets `role="presentation"`
- All interactives are `<button type="button">`
- Reduced motion media query disables all animations

## Authored Table (EDS Document)

```
| Random Fact |           |
|-------------|-----------|
| Image       | /media/.. |
| Title       | ...       |
| Description | ...       |
| Categories  | A, B      |
| Read Time   | 3 min read|
```

Authored content used as fallback when API unavailable.

## Testing

Unit tests (TDD): `parseAuthored`, `fetchRandomFact` (dedup + error), `computeReadTime`, `renderFact`, missing thumbnail handling, dedup cap.

Integration: manual via `aem up` with authored test page.
