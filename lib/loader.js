import { createMachine } from './machine.js';
import { vendorLoaderMachine } from './machines/vendor-loader.js';

/**
 * Loads a module the first time it's needed. `get()` stays null until loading has finished,
 * and a failed load is tried again on the next `ensure()`. Its states and events are in
 * lib/machines/vendor-loader.js.
 * @template T
 * @param {string} key names the loader in `window.__machines` during development
 * @param {string} label for the console warning when loading fails
 * @param {() => Promise<T>} load
 */
export function createLoader(key, label, load) {
  const machine = createMachine(vendorLoaderMachine, { name: `${key}Loader` });
  /** @type {T | null} */
  let value = null;
  /** @type {Promise<T> | null} */
  let loading = null;
  return {
    get: () => value,
    /**
     * @param {(value: T) => void} [onReady] runs once loading finishes, unless it already had
     * @returns {Promise<T>}
     */
    ensure(onReady) {
      if (machine.matches('ready')) return Promise.resolve(value);
      if (machine.send('LOAD')) {
        loading = load().then(
          (loaded) => {
            value = loaded;
            machine.send('LOADED');
            return loaded;
          },
          (err) => {
            console.warn(`${label} load failed:`, err);
            machine.send('FAILED');
            throw err;
          }
        );
      }
      if (onReady) {
        // A failure reaches the caller through the returned promise.
        loading.then(onReady, () => undefined);
      }
      return loading;
    },
  };
}
