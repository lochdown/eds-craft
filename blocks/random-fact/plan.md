# Random Fact Block — Implementation Plan

## Phase 1: Test Scaffolding

- [ ] Create `random-fact.test.js` with failing tests for:
  - `parseAuthored` extracts title, description, image src, categories array, read time from block DOM
  - `parseAuthored` handles missing rows gracefully (returns empty defaults)
  - `computeReadTime` returns 1 for short text, correct minutes for longer text
  - `fetchRandomFact` returns parsed JSON on 200
  - `fetchRandomFact` retries up to 3 times when pageid is already seen
  - `fetchRandomFact` throws on network error / non-2xx
  - Dedup array in sessionStorage is capped at 100 (oldest half dropped)
  - `renderFact` populates title, description, image, categories, read time
  - `renderFact` applies `.no-thumbnail` class when thumbnail missing

## Phase 2: Core JS (`random-fact.js`)

- [ ] `parseAuthored(block)` — iterate block children, match row keys, return `{ image, title, description, categories, readTime }`
- [ ] `computeReadTime(text)` — `Math.max(1, Math.ceil(wordCount / 200))` + format string
- [ ] `fetchRandomFact(attempt)` — fetch API, check dedup in sessionStorage, retry or return, cap array
- [ ] `buildSkeleton()` — returns DOM fragment with shimmer elements
- [ ] `buildCard()` — returns empty card DOM structure (content + image areas)
- [ ] `buildError(onRetry)` — returns error DOM with retry button
- [ ] `renderFact(card, data, fallback)` — populate card elements from API data, set img src or gradient fallback, compute read time, split categories
- [ ] `crossfadeOut(card)` — set opacity 0, return promise resolving after 300ms
- [ ] `crossfadeIn(card)` — set opacity 1
- [ ] `decorate(block)` — orchestrate: parse authored → clear block → append skeleton/card/error → fetch → render → attach CTA + retry listeners

## Phase 3: CSS (`random-fact.css`)

- [ ] CSS custom properties (design tokens from DESIGN.md)
- [ ] Mobile layout: flex column, image order -1, full-width card
- [ ] Desktop layout (≥900px): CSS grid 1fr 1fr, text left / image right
- [ ] Card styling: background, border, radius, shadow, max-width
- [ ] Typography: title (Playfair Display), body (Inter), status label, category tags
- [ ] CTA button: pill shape, primary colour, hover state with deeper shadow
- [ ] Image area: aspect-ratio, object-fit cover, border-radius on right side (desktop)
- [ ] Bookmark button: absolute position bottom-right, hidden on mobile
- [ ] Skeleton shimmer: gradient animation, shape placeholders
- [ ] Crossfade: `.random-fact-card { transition: opacity 300ms ease }`
- [ ] State visibility: `.is-loading` shows skeleton, `.is-loaded` shows card, `.is-error` shows error
- [ ] Progress bar: track + fill, read-time label
- [ ] CTA text toggle: show desktop span ≥900px, mobile span <900px
- [ ] `@media (prefers-reduced-motion: reduce)` — disable shimmer + crossfade

## Phase 4: Scroll Progress Bar

- [ ] `initProgressBar(card)` — create IntersectionObserver with 20 thresholds on `.random-fact-description`
- [ ] Update `.random-fact-progress-fill` width based on intersection ratio
- [ ] Guard with `matchMedia('(max-width: 899px)')` — only init on mobile
- [ ] On content swap: disconnect old observer, init new one
- [ ] On viewport resize crossing 900px: disconnect/reconnect appropriately

## Phase 5: Integration & Verification

- [ ] Run test suite — all tests pass
- [ ] Author a test page (Google Doc or local HTML) with Random Fact table
- [ ] `aem up` — verify desktop layout matches mockup
- [ ] `aem up` — verify mobile layout matches mockup
- [ ] Verify CTA fetches new content with crossfade
- [ ] Verify error state appears on network disconnect + retry works
- [ ] Verify missing thumbnail shows brand gradient
- [ ] Verify dedup prevents immediate repeats
- [ ] Verify progress bar animates on mobile scroll
- [ ] Verify `prefers-reduced-motion` disables animations
- [ ] Verify screen reader announces new content (VoiceOver)

## Dependencies

- None beyond what's already in the boilerplate (`scripts/aem.js` utilities)
- No new npm packages required
- Wikipedia API is public, no auth, open CORS

## Risks

| Risk | Mitigation |
|------|-----------|
| Wikipedia API rate limits | Generous for anonymous reads; no mitigation needed |
| CLS from dynamic content | Fixed `min-height` on card matching skeleton dimensions |
| Trusted Types violation | DOM APIs only, no innerHTML |
| sessionStorage unavailable (private browsing) | Wrap in try/catch, dedup silently disabled |
