import { defineMachine } from '../machine.js';

export const vendorLoaderMachine = defineMachine({
  id: 'vendorLoader',
  description:
    'Loading code the page can start without, the first time it is needed: highlight.js for ' +
    'code and each language a code block uses, KaTeX for math, and Pele for diagrams when the ' +
    'preview shows them, the preview itself once the editor has painted, and import and export ' +
    "when the reader reaches for them. It counts as loaded only once all of it is, and it's " +
    'tried again after a failure. In development these run as hljsLoader, one per language ' +
    'like hljsPythonLoader, katexLoader, mermaidLoader, previewLoader, and filesLoader.',
  initial: 'idle',
  states: {
    idle: { on: { LOAD: { to: 'loading' } } },
    loading: { on: { LOADED: { to: 'ready' }, FAILED: { to: 'idle' } } },
    ready: {},
  },
});
