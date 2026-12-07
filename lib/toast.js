import { dom } from './dom.js';
import { TOAST_ACTION_DURATION_MS, TOAST_DURATION_MS } from './constants.js';
import { createMachine, reflectState } from './machine.js';
import { toastMachine } from './machines/toast.js';

const { editor } = dom;

// The toast's states and events are in lib/machines/toast.js.
let toastEl = null;
let toastFlow = null;
let toastTimer = null;
let lastToastId = 0;
// Set while an action runs, since the action decides where focus goes.
let runningToastAction = false;

function toastHasKeyboardFocus() {
  return toastEl.querySelector(':focus-visible') !== null;
}

function renderToastContent({ id, message, action }) {
  toastEl.classList.toggle('md-toast-has-action', Boolean(action));
  if (!action) {
    toastEl.replaceChildren(message);
    return;
  }
  const text = document.createElement('span');
  text.className = 'md-toast-message';
  text.textContent = message;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'md-toast-action';
  button.textContent = action.label;
  button.addEventListener('click', () => {
    // Return focus after the action runs, since it may reveal the editor.
    const returnFocus = toastHasKeyboardFocus();
    runningToastAction = true;
    try {
      toastFlow.send({ type: 'DISMISS', id });
      action.onClick();
    } finally {
      runningToastAction = false;
    }
    if (returnFocus) editor?.focus();
  });
  toastEl.replaceChildren(text, button);
}

function renderToast(state, previous) {
  clearTimeout(toastTimer);
  const { current } = state.context;
  if (current && current !== previous.context.current) renderToastContent(current);
  if (state.value === 'shown') {
    toastTimer = setTimeout(
      () => toastFlow.send({ type: 'TIMEOUT', id: current.id }),
      current.duration
    );
  }

  if (state.value !== 'hidden') {
    toastEl.classList.add('visible');
    return;
  }
  // Keyboard users would otherwise be left on a hidden button; pointer users keep
  // their place (focusing the editor would pop up the keyboard on touch devices).
  const hadKeyboardFocus = !runningToastAction && toastHasKeyboardFocus();
  toastEl.classList.remove('visible');
  if (hadKeyboardFocus) editor?.focus();
}

function getToastFlow() {
  if (toastFlow) return toastFlow;

  toastEl = document.createElement('div');
  toastEl.id = 'mdToast';
  toastEl.className = 'md-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  toastFlow = createMachine(toastMachine);
  reflectState(toastFlow, toastEl);
  toastFlow.subscribe(renderToast);

  // Keep a toast open while someone is pointing at or tabbing through it.
  const hold = () => toastFlow.send('HOLD');
  const release = () => {
    if (toastEl.matches(':hover') || toastEl.contains(document.activeElement)) return;
    toastFlow.send('RELEASE');
  };
  toastEl.addEventListener('pointerenter', hold);
  toastEl.addEventListener('pointerleave', release);
  toastEl.addEventListener('focusin', hold);
  toastEl.addEventListener('focusout', () => setTimeout(release));
  document.body.appendChild(toastEl);
  return toastFlow;
}

/**
 * @param {string} message
 * @param {{ action?: { label: string, onClick: () => void } }} [options]
 *   An action renders a button; clicking it hides the toast and runs `onClick`. If another toast
 *   arrives first, this one comes back after it.
 * @returns {{ dismiss: () => void }} withdraws this toast, whether it's showing or waiting
 */
export function showToast(message, { action } = {}) {
  const flow = getToastFlow();
  const id = ++lastToastId;
  flow.send({
    type: 'SHOW',
    toast: {
      id,
      message,
      action: action ?? null,
      duration: action ? TOAST_ACTION_DURATION_MS : TOAST_DURATION_MS,
    },
  });
  return { dismiss: () => flow.send({ type: 'DISMISS', id }) };
}
