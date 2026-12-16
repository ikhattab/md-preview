import { defineMachine } from '../machine.js';

/**
 * Whether this tab has changes it hasn't written to storage. Every tab shares one saved document,
 * so a tab may only write while `pending`: otherwise it would put back text another tab has
 * replaced since.
 */
export const autosaveMachine = defineMachine({
  id: 'autosave',
  description:
    'Whether this tab has changes it has yet to save. Tabs share one saved document, so only a ' +
    'tab with pending changes writes it, whether after a pause in typing or on leaving the ' +
    'page. A write that fails stays pending, so the next one tries again.',
  element: '#editor (data-autosave)',
  initial: 'saved',
  states: {
    saved: { on: { CHANGED: { to: 'pending' } } },
    pending: { on: { SAVED: { to: 'saved' } } },
  },
});
