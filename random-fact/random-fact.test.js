/* eslint-env mocha */
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { JSDOM } from 'jsdom';

// Setup minimal DOM environment
let dom;
let document;

function setup() {
  dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
  document = dom.window.document;
  global.document = document;
  global.window = dom.window;
  global.sessionStorage = dom.window.sessionStorage;
  global.IntersectionObserver = class {
    observe() {}
    disconnect() {}
  };
  global.fetch = () => {};
}

function makeBlock(rows) {
  const block = document.createElement('div');
  block.className = 'random-fact';
  rows.forEach(([key, value]) => {
    const row = document.createElement('div');
    const cell1 = document.createElement('div');
    cell1.textContent = key;
    const cell2 = document.createElement('div');
    if (value.startsWith('<')) {
      cell2.innerHTML = value;
    } else {
      cell2.textContent = value;
    }
    row.append(cell1, cell2);
    block.append(row);
  });
  return block;
}

describe('parseAuthored', () => {
  beforeEach(setup);

  it('extracts title, description, image src, categories, read time', async () => {
    const { parseAuthored } = await import('./random-fact.js');
    const block = makeBlock([
      ['Image', '<img src="/media/reef.jpg">'],
      ['Title', 'The Great Barrier Reef'],
      ['Description', 'A coral reef system.'],
      ['Categories', 'Nature, Geography'],
      ['Read Time', '3 min read'],
    ]);
    const result = parseAuthored(block);
    assert.equal(result.title, 'The Great Barrier Reef');
    assert.equal(result.description, 'A coral reef system.');
    assert.equal(result.image, '/media/reef.jpg');
    assert.deepEqual(result.categories, ['Nature', 'Geography']);
    assert.equal(result.readTime, '3 min read');
  });

  it('handles missing rows gracefully', async () => {
    const { parseAuthored } = await import('./random-fact.js');
    const block = document.createElement('div');
    const result = parseAuthored(block);
    assert.equal(result.title, '');
    assert.equal(result.description, '');
    assert.equal(result.image, '');
    assert.deepEqual(result.categories, []);
    assert.equal(result.readTime, '');
  });
});

describe('computeReadTime', () => {
  beforeEach(setup);

  it('returns 1 min for short text', async () => {
    const { computeReadTime } = await import('./random-fact.js');
    assert.equal(computeReadTime('Hello world'), '1 min read');
  });

  it('returns correct minutes for longer text', async () => {
    const { computeReadTime } = await import('./random-fact.js');
    const text = 'word '.repeat(600);
    assert.equal(computeReadTime(text), '3 min read');
  });
});

describe('fetchRandomFact', () => {
  beforeEach(setup);

  it('returns parsed JSON on 200', async () => {
    const { fetchRandomFact } = await import('./random-fact.js');
    const mockData = { pageid: 1, title: 'Test', extract: 'Hello' };
    global.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(mockData) });
    const result = await fetchRandomFact();
    assert.equal(result.title, 'Test');
  });

  it('retries when pageid already seen', async () => {
    const { fetchRandomFact } = await import('./random-fact.js');
    sessionStorage.setItem('random-fact-seen', JSON.stringify([1]));
    let callCount = 0;
    global.fetch = () => {
      callCount += 1;
      const pageid = callCount === 1 ? 1 : 2;
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ pageid, title: `T${pageid}` }) });
    };
    const result = await fetchRandomFact();
    assert.equal(result.pageid, 2);
    assert.ok(callCount >= 2);
  });

  it('throws on network error / non-2xx', async () => {
    const { fetchRandomFact } = await import('./random-fact.js');
    global.fetch = () => Promise.resolve({ ok: false, status: 500 });
    await assert.rejects(() => fetchRandomFact(), /API error/);
  });
});

describe('dedup cap', () => {
  beforeEach(setup);

  it('caps seen array at 100 by dropping oldest half', async () => {
    await import('./random-fact.js');
    const ids = Array.from({ length: 101 }, (_, i) => i);
    sessionStorage.setItem('random-fact-seen', JSON.stringify(ids));
    const mockData = { pageid: 9999, title: 'New', extract: 'x' };
    global.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(mockData) });
    const { fetchRandomFact } = await import('./random-fact.js');
    await fetchRandomFact();
    const seen = JSON.parse(sessionStorage.getItem('random-fact-seen'));
    assert.ok(seen.length <= 52);
  });
});

describe('renderFact', () => {
  beforeEach(setup);

  it('populates title, description, image, categories, read time', async () => {
    const { renderFact } = await import('./random-fact.js');
    const card = document.createElement('div');
    card.innerHTML = `
      <h2 class="random-fact-title"></h2>
      <p class="random-fact-description"></p>
      <div class="random-fact-image"><img class="random-fact-img"></div>
      <div class="random-fact-tags"></div>
      <span class="random-fact-readtime"></span>
    `;
    const data = {
      title: 'Foo',
      extract: 'Bar baz qux.',
      thumbnail: { source: 'http://img.jpg' },
      description: 'Science, History',
    };
    const fallback = { title: '', description: '', image: '', categories: [], readTime: '' };
    renderFact(card, data, fallback);
    assert.equal(card.querySelector('.random-fact-title').textContent, 'Foo');
    assert.equal(card.querySelector('.random-fact-description').textContent, 'Bar baz qux.');
    assert.equal(card.querySelector('.random-fact-img').src, 'http://img.jpg');
    assert.equal(card.querySelectorAll('.random-fact-tag').length, 2);
    assert.match(card.querySelector('.random-fact-readtime').textContent, /min read/);
  });

  it('applies .no-thumbnail class when thumbnail missing', async () => {
    const { renderFact } = await import('./random-fact.js');
    const card = document.createElement('div');
    card.innerHTML = `
      <h2 class="random-fact-title"></h2>
      <p class="random-fact-description"></p>
      <div class="random-fact-image"><img class="random-fact-img"></div>
      <div class="random-fact-tags"></div>
      <span class="random-fact-readtime"></span>
    `;
    const data = { title: 'No Image', extract: 'text' };
    const fallback = { title: '', description: '', image: '', categories: [], readTime: '' };
    renderFact(card, data, fallback);
    assert.ok(card.querySelector('.random-fact-image').classList.contains('no-thumbnail'));
  });
});
