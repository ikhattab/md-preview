import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectBuildFiles } from '../../scripts/service-worker.js';

const chunk = (facadeModuleId, { imports = [], dynamicImports = [], isEntry = false } = {}) => ({
  type: 'chunk',
  isEntry,
  facadeModuleId,
  imports,
  dynamicImports,
});

test('precache: the entry, its imports, and the app chunks it loads later, but no libraries', () => {
  const bundle = {
    'index.html': { type: 'asset' },
    'app.js': chunk('/repo/app.js', {
      isEntry: true,
      imports: ['chunks/shared.js'],
      dynamicImports: ['chunks/preview.js', 'chunks/files.js'],
    }),
    'chunks/shared.js': chunk(null),
    'chunks/preview.js': chunk('/repo/lib/preview.js', {
      imports: ['app.js', 'chunks/preview-dep.js'],
      dynamicImports: ['chunks/katex.js'],
    }),
    'chunks/preview-dep.js': chunk(null),
    'chunks/files.js': chunk('/repo/lib/import-export.js', { imports: ['chunks/preview.js'] }),
    'chunks/katex.js': chunk('/repo/node_modules/katex/dist/katex.mjs'),
    'styles.css': { type: 'asset' },
    'assets/KaTeX_Main-Regular.woff2': { type: 'asset' },
  };

  const { precache, assets } = collectBuildFiles(bundle);
  assert.deepEqual(precache, [
    '/app.js',
    '/chunks/files.js',
    '/chunks/preview-dep.js',
    '/chunks/preview.js',
    '/chunks/shared.js',
    '/styles.css',
  ]);
  assert.ok(assets.includes('/chunks/katex.js'));
  assert.ok(assets.includes('/assets/KaTeX_Main-Regular.woff2'));
  assert.ok(!assets.includes('/index.html'));
});
