/**
 * The Import, Export, and Welcome guide controls. What they do lives in lib/import-export.js,
 * which isn't needed to show the page, so it loads the first time the reader points at, focuses,
 * or drags a file toward one of them, and is ready by the time they click.
 */

import { dom } from './dom.js';
import { createLoader } from './loader.js';
import { createMachine, reflectState } from './machine.js';
import { exportMenuMachine } from './machines/menus.js';
import { bindDropImport } from './drop-import.js';
import { bindFileLaunch } from './file-launch.js';
import { startPreview } from './preview-start.js';
import { showToast } from './toast.js';

const {
  exportMenu,
  exportMenuBtn,
  exportMenuPopover,
  exportMdBtn,
  exportHtmlBtn,
  exportPdfBtn,
  exportDialog,
  welcomeBtn,
  importBtn,
  importFileInput,
} = dom;

const filesLoader = createLoader('files', 'Import and export', async () => {
  // Everything here reads or replaces what the preview shows.
  const [module] = await Promise.all([import('./import-export.js'), startPreview()]);
  module.bindDialogListeners();
  return module;
});

function prefetchFiles() {
  filesLoader.ensure().catch(() => undefined);
}

/**
 * Runs `action` with lib/import-export.js once it has loaded.
 * @param {(module: typeof import('./import-export.js')) => void} action
 */
function withFiles(action) {
  filesLoader.ensure().then(action, () => showToast("Couldn't load that. Try again."));
}

export function triggerImport() {
  importFileInput?.click();
}

export function downloadMarkdown() {
  withFiles((files) => files.downloadMarkdown());
}

function handleImportFileSelect(event) {
  const input = event.target;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  withFiles((files) => files.readImportFile(file));
}

// The Export menu's states and events are in lib/machines/menus.js.
const exportMenuFlow = createMachine(exportMenuMachine);
reflectState(exportMenuFlow, exportMenu);
exportMenuFlow.subscribe(({ value }) => {
  const open = value === 'open';
  if (exportMenuPopover) exportMenuPopover.hidden = !open;
  exportMenuBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) exportMdBtn?.focus();
});

function closeExportMenu({ returnFocus = false } = {}) {
  if (exportMenuFlow.send('CLOSE') && returnFocus) {
    exportMenuBtn?.focus();
  }
}

export function bindFileMenuListeners() {
  for (const control of [exportMenuBtn, importBtn, welcomeBtn]) {
    control?.addEventListener('pointerenter', prefetchFiles);
    control?.addEventListener('focus', prefetchFiles);
  }
  window.addEventListener('dragenter', (e) => {
    if (e.dataTransfer?.types.includes('Files')) prefetchFiles();
  });

  welcomeBtn?.addEventListener('click', () => withFiles((files) => files.openWelcomeGuide()));
  importBtn?.addEventListener('click', triggerImport);
  importFileInput?.addEventListener('change', handleImportFileSelect);

  const readImportFile = (file) => withFiles((files) => files.readImportFile(file));
  bindDropImport(readImportFile);
  bindFileLaunch(readImportFile);

  exportMenuBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    exportMenuFlow.send('TOGGLE');
  });

  exportMdBtn?.addEventListener('click', () => {
    closeExportMenu({ returnFocus: false });
    downloadMarkdown();
    exportMenuBtn?.focus();
  });

  if (exportDialog) {
    for (const [button, format] of [
      [exportHtmlBtn, 'html'],
      [exportPdfBtn, 'pdf'],
    ]) {
      button?.addEventListener('click', () => {
        closeExportMenu({ returnFocus: false });
        // Focus goes back to the menu button first, so the dialog returns it there on close.
        exportMenuBtn?.focus();
        withFiles((files) => files.openExportDialog(format));
      });
    }
  }

  // Clicking elsewhere closes the menu and leaves focus where the reader clicked.
  document.addEventListener('click', (e) => {
    if (exportMenu?.contains(e.target)) return;
    closeExportMenu();
  });

  // Handled on the menu, so it runs before the header menu's Escape, which leaves an event
  // marked as handled alone. Tabbing away closes the menu, so Escape always starts in here.
  exportMenu?.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !exportMenuFlow.matches('open')) return;
    e.preventDefault();
    closeExportMenu({ returnFocus: true });
  });
  exportMenu?.addEventListener('focusout', (e) => {
    const next = e.relatedTarget;
    if (next && !exportMenu.contains(next)) closeExportMenu();
  });
}
