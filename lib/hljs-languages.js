/**
 * The highlight.js languages the preview can highlight, and the names a code fence may call
 * them by. Each language is loaded the first time a document uses it (see lib/lazy-vendors.js).
 * Kept free of imports so tests can check it against highlight.js itself.
 */

/** Each language's own aliases, as highlight.js defines them. */
const ALIASES = {
  javascript: ['js', 'jsx', 'mjs', 'cjs'],
  typescript: ['ts', 'tsx', 'mts', 'cts'],
  python: ['py', 'gyp', 'ipython'],
  bash: ['sh', 'zsh'],
  json: ['jsonc', 'json5'],
  css: [],
  xml: ['html', 'xhtml', 'rss', 'atom', 'xjb', 'xsd', 'xsl', 'plist', 'wsf', 'svg'],
  markdown: ['md', 'mkdown', 'mkd'],
  yaml: ['yml'],
  sql: [],
  go: ['golang'],
  rust: ['rs'],
  java: ['jsp'],
  php: [],
};

/**
 * Languages highlighted inside another one, like JSX or CSS in a template string, or a
 * `<script>` in HTML. highlight.js skips one that isn't loaded, so they're loaded together.
 */
const EMBEDDED = {
  javascript: ['xml', 'css'],
  typescript: ['xml', 'css'],
  xml: ['css', 'javascript'],
  markdown: ['xml'],
};

export const HLJS_LANGUAGES = Object.keys(ALIASES);

const BY_NAME = new Map(
  Object.entries(ALIASES).flatMap(([name, aliases]) =>
    [name, ...aliases].map((alias) => [alias, name])
  )
);

/**
 * @param {string} lang the language a code fence names, like `js` or `HTML`
 * @returns {string | null} the highlight.js language that highlights it, if there is one
 */
export function resolveHljsLanguage(lang) {
  return BY_NAME.get(lang.toLowerCase()) ?? null;
}

/**
 * @param {Iterable<string>} names languages from `resolveHljsLanguage`
 * @returns {string[]} them and every language highlighted inside them
 */
export function withEmbeddedLanguages(names) {
  const all = new Set();
  const add = (name) => {
    if (all.has(name)) return;
    all.add(name);
    (EMBEDDED[name] ?? []).forEach(add);
  };
  [...names].forEach(add);
  return [...all];
}
