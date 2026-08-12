// ABOUTME: Renders a random knowledge entry card from the Wikipedia Random Summary API.
// ABOUTME: Handles fallback content, deduplication, crossfade, and scroll progress.
const API_URL = 'https://en.wikipedia.org/api/rest_v1/page/random/summary';
const STORAGE_KEY = 'random-fact-seen';
const MAX_SEEN = 100;
const MAX_RETRIES = 3;
const CROSSFADE_MS = 300;

function getSeenIds() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || [];
  } catch { return []; }
}

function addSeenId(pageid) {
  try {
    let seen = getSeenIds();
    seen.push(pageid);
    if (seen.length > MAX_SEEN) seen = seen.slice(Math.floor(seen.length / 2));
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
  } catch { /* sessionStorage unavailable */ }
}

export function parseAuthored(block) {
  const rows = [...block.children];
  const data = {
    image: '', title: '', description: '', categories: [], readTime: '',
  };
  rows.forEach((row) => {
    const cells = [...row.children];
    if (cells.length < 2) return;
    const key = (cells[0].textContent || '').trim().toLowerCase();
    const value = cells[1];
    switch (key) {
      case 'image': {
        const img = value.querySelector('img');
        data.image = img ? img.src : value.textContent.trim();
        break;
      }
      case 'title': data.title = value.textContent.trim(); break;
      case 'description': data.description = value.textContent.trim(); break;
      case 'categories':
        data.categories = value.textContent.trim().split(',').map((c) => c.trim()).filter(Boolean);
        break;
      case 'read time': data.readTime = value.textContent.trim(); break;
      default: break;
    }
  });
  return data;
}

export function computeReadTime(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

export async function fetchRandomFact(attempt = 0) {
  const resp = await fetch(API_URL);
  if (!resp.ok) throw new Error(`API error: ${resp.status}`);
  const data = await resp.json();
  const seen = getSeenIds();
  if (seen.includes(data.pageid) && attempt < MAX_RETRIES) {
    return fetchRandomFact(attempt + 1);
  }
  addSeenId(data.pageid);
  return data;
}

function buildSkeleton() {
  const skeleton = document.createElement('div');
  skeleton.className = 'random-fact-skeleton';
  const label = document.createElement('div');
  label.className = 'skeleton-label';
  const title = document.createElement('div');
  title.className = 'skeleton-title';
  const line1 = document.createElement('div');
  line1.className = 'skeleton-line';
  const line2 = document.createElement('div');
  line2.className = 'skeleton-line skeleton-line-short';
  const img = document.createElement('div');
  img.className = 'skeleton-image';
  skeleton.append(label, title, line1, line2, img);
  return skeleton;
}

function buildCard() {
  const card = document.createElement('div');
  card.className = 'random-fact-card';

  const content = document.createElement('div');
  content.className = 'random-fact-content';

  const statusLabel = document.createElement('span');
  statusLabel.className = 'random-fact-status';
  statusLabel.textContent = 'Discovery Awaits';

  const titleEl = document.createElement('h2');
  titleEl.className = 'random-fact-title';

  const desc = document.createElement('p');
  desc.className = 'random-fact-description';

  const tags = document.createElement('div');
  tags.className = 'random-fact-tags';

  const progress = document.createElement('div');
  progress.className = 'random-fact-progress';
  const progressTrack = document.createElement('div');
  progressTrack.className = 'random-fact-progress-track';
  const progressFill = document.createElement('div');
  progressFill.className = 'random-fact-progress-fill';
  progressTrack.append(progressFill);
  const readTimeLabel = document.createElement('span');
  readTimeLabel.className = 'random-fact-readtime';
  progress.append(progressTrack, readTimeLabel);

  const ctaDesktop = document.createElement('button');
  ctaDesktop.type = 'button';
  ctaDesktop.className = 'random-fact-cta';
  ctaDesktop.innerHTML = '';
  const ctaIcon = document.createElement('span');
  ctaIcon.className = 'random-fact-cta-icon';
  ctaIcon.textContent = '⇄';
  const ctaTextDesktop = document.createElement('span');
  ctaTextDesktop.className = 'random-fact-cta-text-desktop';
  ctaTextDesktop.textContent = 'Explore Next';
  const ctaTextMobile = document.createElement('span');
  ctaTextMobile.className = 'random-fact-cta-text-mobile';
  ctaTextMobile.textContent = 'Discover Random Entry';
  ctaDesktop.append(ctaIcon, ctaTextDesktop, ctaTextMobile);

  content.append(statusLabel, titleEl, desc, tags, progress, ctaDesktop);

  const imageArea = document.createElement('div');
  imageArea.className = 'random-fact-image';
  const img = document.createElement('img');
  img.className = 'random-fact-img';
  img.alt = '';
  const bookmark = document.createElement('button');
  bookmark.type = 'button';
  bookmark.className = 'random-fact-bookmark';
  bookmark.setAttribute('aria-label', 'Bookmark this entry');
  bookmark.textContent = '🔖';
  // eslint-disable-next-line no-console
  bookmark.addEventListener('click', () => { console.debug('bookmark: not yet implemented'); });
  imageArea.append(img, bookmark);

  card.append(content, imageArea);
  return card;
}

function buildError(onRetry) {
  const error = document.createElement('div');
  error.className = 'random-fact-error';
  const msg = document.createElement('p');
  msg.textContent = 'Unable to load a new discovery right now — please try again.';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'random-fact-retry';
  btn.textContent = 'Retry';
  btn.addEventListener('click', onRetry);
  error.append(msg, btn);
  return error;
}

export function renderFact(card, data, fallback) {
  const titleEl = card.querySelector('.random-fact-title');
  const descEl = card.querySelector('.random-fact-description');
  const imgEl = card.querySelector('.random-fact-img');
  const tagsEl = card.querySelector('.random-fact-tags');
  const readTimeEl = card.querySelector('.random-fact-readtime');
  const imageArea = card.querySelector('.random-fact-image');

  titleEl.textContent = data.title || fallback.title;
  const description = data.extract || fallback.description;
  descEl.textContent = description;

  const imgSrc = data.thumbnail?.source || data.originalimage?.source || fallback.image;
  if (imgSrc) {
    imgEl.src = imgSrc;
    imgEl.alt = data.title || fallback.title;
    imageArea.classList.remove('no-thumbnail');
  } else {
    imgEl.removeAttribute('src');
    imgEl.alt = '';
    imgEl.setAttribute('role', 'presentation');
    imageArea.classList.add('no-thumbnail');
  }

  tagsEl.textContent = '';
  const categories = data.description
    ? data.description.split(',').map((c) => c.trim()).filter(Boolean)
    : fallback.categories;
  if (categories.length) {
    categories.forEach((cat) => {
      const tag = document.createElement('span');
      tag.className = 'random-fact-tag';
      tag.textContent = cat;
      tagsEl.append(tag);
    });
  }

  readTimeEl.textContent = computeReadTime(description);
}

function crossfadeOut(card) {
  card.style.opacity = '0';
  return new Promise((resolve) => { setTimeout(resolve, CROSSFADE_MS); });
}

function crossfadeIn(card) {
  card.style.opacity = '1';
}

function initProgressBar(card, block) {
  const desc = card.querySelector('.random-fact-description');
  const fill = card.querySelector('.random-fact-progress-fill');
  if (!desc || !fill) return null;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      fill.style.width = `${Math.round(entry.intersectionRatio * 100)}%`;
    });
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });

  observer.observe(desc);
  block.dataset.progressObserver = 'active';
  return observer;
}

export default async function decorate(block) {
  const fallback = parseAuthored(block);
  block.textContent = '';
  block.setAttribute('aria-live', 'polite');

  const skeleton = buildSkeleton();
  const card = buildCard();

  let progressObserver = null;
  const mobileQuery = window.matchMedia('(max-width: 899px)');

  function manageProgress() {
    if (progressObserver) { progressObserver.disconnect(); progressObserver = null; }
    if (mobileQuery.matches && block.classList.contains('is-loaded')) {
      progressObserver = initProgressBar(card, block);
    }
  }

  mobileQuery.addEventListener('change', manageProgress);

  // eslint-disable-next-line no-use-before-define
  const errorEl = buildError(() => loadContent());
  block.append(skeleton, card, errorEl);
  block.classList.add('is-loading');

  async function loadContent() {
    block.classList.remove('is-error', 'is-loaded');
    block.classList.add('is-loading');
    try {
      const data = await fetchRandomFact();
      if (block.classList.contains('is-loaded')) await crossfadeOut(card);
      block.classList.remove('is-loading', 'is-error');
      block.classList.add('is-loaded');
      renderFact(card, data, fallback);
      crossfadeIn(card);
      manageProgress();
    } catch {
      block.classList.remove('is-loading', 'is-loaded');
      block.classList.add('is-error');
    }
  }

  card.querySelector('.random-fact-cta').addEventListener('click', async () => {
    await crossfadeOut(card);
    await loadContent();
    card.querySelector('.random-fact-cta').focus();
  });

  await loadContent();
}
