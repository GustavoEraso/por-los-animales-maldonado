import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getFirstChatUrl,
  parseOpenGraphHtml,
  splitTextByLinks,
  trimUrlPunctuation,
} from '../src/lib/chatLinks';

test('trims sentence punctuation from URLs', () => {
  assert.equal(trimUrlPunctuation('https://example.com/nota.'), 'https://example.com/nota');
  assert.equal(trimUrlPunctuation('https://example.com/nota)'), 'https://example.com/nota');
  assert.equal(trimUrlPunctuation('https://example.com/a_(b)'), 'https://example.com/a_(b)');
});

test('splits a message into text and linked URLs', () => {
  const segments = splitTextByLinks('Mirá esto: https://example.com/nota, está buenísimo.');
  assert.deepEqual(segments, [
    { type: 'text', text: 'Mirá esto: ' },
    { type: 'link', text: 'https://example.com/nota', href: 'https://example.com/nota' },
    { type: 'text', text: ', está buenísimo.' },
  ]);
});

test('accepts www links and finds the first URL', () => {
  assert.equal(getFirstChatUrl('Entrá a www.example.com/ref'), 'https://www.example.com/ref');
  assert.equal(getFirstChatUrl('Sin links acá'), null);
});

test('parses Open Graph metadata with fallbacks and relative images', () => {
  const html = `
    <html>
      <head>
        <title>Fallback title</title>
        <meta property="og:title" content="Perrito busca hogar &amp; familia" />
        <meta name="description" content="Descripción de la nota" />
        <meta property="og:image" content="/images/perrito.jpg" />
        <meta property="og:site_name" content="PLAM" />
      </head>
    </html>
  `;
  assert.deepEqual(parseOpenGraphHtml(html, 'https://example.com/nota'), {
    url: 'https://example.com/nota',
    title: 'Perrito busca hogar & familia',
    description: 'Descripción de la nota',
    image: 'https://example.com/images/perrito.jpg',
    siteName: 'PLAM',
  });
});

test('returns null when HTML has no preview metadata', () => {
  assert.equal(parseOpenGraphHtml('<html><body>Hola</body></html>', 'https://example.com'), null);
});
