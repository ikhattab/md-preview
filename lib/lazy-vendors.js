/**
 * Lazy-loaded vendor modules (highlight.js, KaTeX, Pele for Mermaid diagrams)
 * Heavy deps are code-split via dynamic import().
 */

import { marked } from 'marked';
import { installHljsThemes } from './hljs-theme.js';
import { withEmbeddedLanguages } from './hljs-languages.js';
import { createLoader } from './loader.js';

// One chunk per language, loaded the first time a document uses it. Names in lib/hljs-languages.js.
const HLJS_LANG_LOADERS = {
  javascript: () => import('highlight.js/lib/languages/javascript'),
  typescript: () => import('highlight.js/lib/languages/typescript'),
  python: () => import('highlight.js/lib/languages/python'),
  bash: () => import('highlight.js/lib/languages/bash'),
  json: () => import('highlight.js/lib/languages/json'),
  css: () => import('highlight.js/lib/languages/css'),
  xml: () => import('highlight.js/lib/languages/xml'),
  markdown: () => import('highlight.js/lib/languages/markdown'),
  yaml: () => import('highlight.js/lib/languages/yaml'),
  sql: () => import('highlight.js/lib/languages/sql'),
  go: () => import('highlight.js/lib/languages/go'),
  rust: () => import('highlight.js/lib/languages/rust'),
  java: () => import('highlight.js/lib/languages/java'),
  php: () => import('highlight.js/lib/languages/php'),
};

let katexCssText = null;

// highlight.js itself and its color themes, without any language.
const hljsLoader = createLoader('hljs', 'Highlight.js', async () => {
  const [{ default: core }, lightInline, darkInline] = await Promise.all([
    import('highlight.js/lib/core'),
    import('highlight.js/styles/github.css?inline'),
    import('highlight.js/styles/github-dark.css?inline'),
  ]);
  installHljsThemes(lightInline.default, darkInline.default);
  return core;
});

/** @type {Map<string, ReturnType<typeof createLoader>>} */
const hljsLanguageLoaders = new Map();

function hljsLanguageLoader(name) {
  let loader = hljsLanguageLoaders.get(name);
  if (!loader) {
    const key = `hljs${name[0].toUpperCase()}${name.slice(1)}`;
    loader = createLoader(key, `Highlight.js ${name}`, async () => {
      const [core, mod] = await Promise.all([hljsLoader.ensure(), HLJS_LANG_LOADERS[name]()]);
      core.registerLanguage(name, mod.default);
      return true;
    });
    hljsLanguageLoaders.set(name, loader);
  }
  return loader;
}

const katexLoader = createLoader('katex', 'KaTeX', async () => {
  const [markedKatexMod, cssInline] = await Promise.all([
    import('marked-katex-extension'),
    import('katex/dist/katex.min.css?inline'),
  ]);
  katexCssText = cssInline.default;
  installKatexStyle();
  marked.use(
    markedKatexMod.default({
      throwOnError: false,
      nonStandard: true,
    })
  );
  return true;
});

// The lazy entry loads each diagram type's chunk the first time it's used.
const mermaidLoader = createLoader('mermaid', 'Mermaid', () => import('pele/lazy'));

/**
 * @returns {import('highlight.js').HLJSApi | null}
 */
export function getHljs() {
  return hljsLoader.get();
}

export function getKatexCss() {
  return katexCssText;
}

export function isKatexConfigured() {
  return katexLoader.get() !== null;
}

/**
 * @returns {typeof import('pele/lazy') | null}
 */
export function getMermaid() {
  return mermaidLoader.get();
}

/**
 * KaTeX CSS references fonts by root-relative URL, which can't resolve inside a
 * blob: stylesheet, so it goes in a <style> element instead (style-src allows it).
 */
function installKatexStyle() {
  if (document.getElementById('katex-css')) {
    return;
  }
  const style = document.createElement('style');
  style.id = 'katex-css';
  style.textContent = katexCssText;
  document.head.appendChild(style);
}

function hljsLoaders(languages) {
  return [hljsLoader, ...withEmbeddedLanguages(languages).map(hljsLanguageLoader)];
}

/**
 * Whether highlight.js has loaded, with `languages` and the ones they embed.
 * @param {Iterable<string>} languages names from lib/hljs-languages.js
 */
export function isHljsReady(languages) {
  return hljsLoaders(languages).every((loader) => loader.get() !== null);
}

/**
 * Loads highlight.js and its themes, and registers `languages` and the ones they embed.
 * @param {Iterable<string>} [languages] names from lib/hljs-languages.js
 * @param {() => void} [onReady] runs once all of it has loaded, unless it already had
 * @returns {Promise<import('highlight.js').HLJSApi>}
 */
export function ensureHljs(languages = [], onReady) {
  const loaders = hljsLoaders(languages);
  if (loaders.every((loader) => loader.get() !== null)) return Promise.resolve(hljsLoader.get());
  const loaded = Promise.all(loaders.map((loader) => loader.ensure())).then(() => hljsLoader.get());
  if (onReady) {
    // A failure reaches the caller through the returned promise.
    loaded.then(onReady, () => undefined);
  }
  return loaded;
}

/**
 * @param {() => void} [onReady]
 */
export function ensureKatex(onReady) {
  return katexLoader.ensure(onReady);
}

/**
 * @param {(api: typeof import('pele/lazy')) => void} [onReady]
 */
export function ensureMermaid(onReady) {
  return mermaidLoader.ensure(onReady);
}
