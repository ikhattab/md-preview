/**
 * Starts the preview once the editor has painted. Rendering a long document takes a while, and
 * the editor's text, the page's largest content, shouldn't wait for it. Until then the preview
 * shows whatever the page started with (see lib/content.js).
 */

import { dom } from './dom.js';
import { createLoader } from './loader.js';
import * as previewModule from './preview.js';

const { preview } = dom;

/**
 * Resolves once the browser has painted what's on the page now, so a long task started after it
 * doesn't hold back that paint. A hidden page doesn't paint, so it doesn't wait.
 */
function afterNextPaint() {
  if (document.visibilityState === 'hidden') return Promise.resolve();
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
}

const previewStart = createLoader('preview', 'Preview', async () => {
  await afterNextPaint();
  previewModule.configureMarked();
  previewModule.bindPreviewLinkListeners();
  return previewModule;
});

/**
 * Renders the editor's text once the editor has painted, then keeps the preview up to date.
 * @returns {Promise<typeof import('./preview.js')>}
 */
export function startPreview() {
  return previewStart.ensure((module) => module.updatePreview({ force: true }));
}

/**
 * Renders the editor's text on the next frame. Before the preview has started there's nothing to
 * do: its first render shows the text as it is then.
 */
export function schedulePreviewUpdate(options) {
  previewStart.get()?.schedulePreviewUpdate(options);
}

/** Runs `listener` after every preview render. */
export function onPreviewRender(listener) {
  previewModule.onPreviewRender(listener);
}

/** Scrolls the preview so `target` is at its top. */
export function scrollPreviewTo(target) {
  const offset = target.getBoundingClientRect().top - preview.getBoundingClientRect().top;
  preview.scrollTop += offset;
}
