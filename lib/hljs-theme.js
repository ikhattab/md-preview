/**
 * The highlight.js color themes. Kept apart from lib/lazy-vendors.js so the theme toggle can
 * switch them without pulling the preview's code into the startup bundle.
 */

let lightCss = null;
let darkCss = null;
let lightLink = null;
let darkLink = null;

function createStyleLink(id, cssText) {
  const blob = new Blob([cssText], { type: 'text/css' });
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = URL.createObjectURL(blob);
  link.id = id;
  document.head.appendChild(link);
  return link;
}

export function getHljsCss() {
  return { light: lightCss, dark: darkCss };
}

/** Adds both themes to the page, once highlight.js has loaded. */
export function installHljsThemes(light, dark) {
  if (lightLink) return;
  lightCss = light;
  darkCss = dark;
  lightLink = createStyleLink('hljs-theme-light', light);
  darkLink = createStyleLink('hljs-theme-dark', dark);
  // The page's theme was set before these existed, so match the one it shows now.
  syncHljsThemeStyles(document.documentElement.dataset.theme === 'dark');
}

/**
 * Shows the highlight.js theme that matches the app's. The other one is switched off with
 * `media` rather than `disabled`: Chromium ignores `disabled` on a link whose sheet is still
 * loading, so both themes applied and the later, dark one won, and re-enabling a link drops its
 * sheet, leaving code uncolored until it loads again.
 */
export function syncHljsThemeStyles(isDark) {
  if (!lightLink || !darkLink) return;
  lightLink.media = isDark ? 'not all' : 'all';
  darkLink.media = isDark ? 'all' : 'not all';
}
