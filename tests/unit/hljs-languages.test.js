import { test } from 'node:test';
import assert from 'node:assert/strict';
import hljs from 'highlight.js/lib/core';
import {
  HLJS_LANGUAGES,
  resolveHljsLanguage,
  withEmbeddedLanguages,
} from '../../lib/hljs-languages.js';

const definitions = Object.fromEntries(
  await Promise.all(
    HLJS_LANGUAGES.map(async (name) => [
      name,
      (await import(`highlight.js/lib/languages/${name}`)).default,
    ])
  )
);
HLJS_LANGUAGES.forEach((name) => hljs.registerLanguage(name, definitions[name]));

/** The languages a definition highlights inside itself, like CSS in an HTML <style>. */
function subLanguages(name) {
  const found = new Set();
  const seen = new Set();
  const walk = (mode) => {
    if (!mode || typeof mode !== 'object' || seen.has(mode)) return;
    seen.add(mode);
    [mode.subLanguage ?? []].flat().forEach((sub) => found.add(sub));
    for (const key of ['contains', 'variants', 'starts']) {
      [mode[key] ?? []].flat().forEach(walk);
    }
  };
  walk(hljs.getLanguage(name));
  return found;
}

test('hljs languages: every alias highlight.js knows resolves to its language', () => {
  for (const name of HLJS_LANGUAGES) {
    assert.equal(resolveHljsLanguage(name), name);
    for (const alias of hljs.getLanguage(name).aliases ?? []) {
      assert.equal(resolveHljsLanguage(alias), name, alias);
      assert.equal(resolveHljsLanguage(alias.toUpperCase()), name, alias);
    }
  }
  assert.equal(resolveHljsLanguage('text'), null);
  assert.equal(resolveHljsLanguage('mermaid'), null);
});

test('hljs languages: every embedded language that can load comes along', () => {
  for (const name of HLJS_LANGUAGES) {
    const loaded = withEmbeddedLanguages([name]);
    for (const sub of subLanguages(name)) {
      if (HLJS_LANGUAGES.includes(sub)) assert.ok(loaded.includes(sub), `${name} embeds ${sub}`);
    }
  }
  assert.deepEqual(withEmbeddedLanguages(['yaml']), ['yaml']);
  assert.deepEqual(withEmbeddedLanguages(['markdown']).sort(), [
    'css',
    'javascript',
    'markdown',
    'xml',
  ]);
});
