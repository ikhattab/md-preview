import { Lexer, Marked } from 'marked';
import markedFootnote from 'marked-footnote';
import { dom } from './dom.js';
import { STORAGE_KEYS, LINT_DEBOUNCE_DELAY } from './constants.js';
import { getStorageItem, setStorageItem } from './storage.js';
import { countLines, debounce } from './utils.js';
import { updateLineGutter, resetGutterCache } from './gutter.js';
import { iconEl, Icons } from './icons.js';
import { frontmatterHasTitle, splitFrontmatter } from './frontmatter.js';
import { createMachine, reflectState } from './machine.js';
import { lintMachine } from './machines/lint.js';

const { editor, lintToggle, lintCount, lintPanel, lintList } = dom;

const LINT_RULES = [
  {
    id: 'MD009',
    name: 'Trailing spaces',
    check: (lines) => {
      const warnings = [];
      lines.forEach((line, i) => {
        if (/[ \t]+$/.test(line) && !/  $/.test(line)) {
          warnings.push({ line: i + 1, message: 'Trailing spaces' });
        }
      });
      return warnings;
    },
  },
  {
    id: 'MD010',
    name: 'Hard tabs',
    check: (lines) => {
      const warnings = [];
      lines.forEach((line, i) => {
        if (/\t/.test(line)) {
          warnings.push({ line: i + 1, message: 'Hard tabs used instead of spaces' });
        }
      });
      return warnings;
    },
  },
  {
    id: 'MD012',
    name: 'Multiple blank lines',
    check: (lines) => {
      const warnings = [];
      let blankCount = 0;
      lines.forEach((line, i) => {
        if (line.trim() === '') {
          blankCount++;
          if (blankCount > 1) {
            warnings.push({ line: i + 1, message: 'Multiple consecutive blank lines' });
          }
        } else {
          blankCount = 0;
        }
      });
      return warnings;
    },
  },
  {
    id: 'MD018',
    name: 'No space after hash',
    check: (lines, { bodyStart, codeLines }) => {
      const warnings = [];
      lines.forEach((line, i) => {
        if (i >= bodyStart && !codeLines.has(i) && /^#{1,6}[^#\s]/.test(line.trim())) {
          warnings.push({ line: i + 1, message: 'No space after hash on heading' });
        }
      });
      return warnings;
    },
  },
  {
    id: 'MD022',
    name: 'Heading blank lines',
    check: (lines, { bodyStart, codeLines }) => {
      const warnings = [];
      lines.forEach((line, i) => {
        if (i >= bodyStart && !codeLines.has(i) && /^#{1,6}\s/.test(line.trim())) {
          if (i > bodyStart && lines[i - 1].trim() !== '') {
            warnings.push({ line: i + 1, message: 'Heading should have blank line before' });
          }
          if (i < lines.length - 1 && lines[i + 1].trim() !== '') {
            warnings.push({ line: i + 1, message: 'Heading should have blank line after' });
          }
        }
      });
      return warnings;
    },
  },
  {
    id: 'MD047',
    name: 'End with newline',
    check: (lines, { content }) => {
      if (content.length > 0 && !content.endsWith('\n')) {
        return [{ line: lines.length, message: 'File should end with newline' }];
      }
      return [];
    },
  },
  {
    id: 'MD037',
    name: 'Spaces in emphasis',
    check: (lines, { bodyStart, codeLines }) => {
      const warnings = [];
      lines.forEach((line, i) => {
        if (i < bodyStart || codeLines.has(i)) return;
        if (/(?<!\*)\*\s+[^*]+\s+\*(?!\*)/.test(line) || /(?<!_)_\s+[^_]+\s+_(?!_)/.test(line)) {
          warnings.push({ line: i + 1, message: 'Spaces inside emphasis markers' });
        } else if (
          /\*\*\s+(?:(?!\*\*).)+\s+\*\*/.test(line) ||
          /__\s+(?:(?!__).)+\s+__/.test(line)
        ) {
          warnings.push({ line: i + 1, message: 'Spaces inside bold markers' });
        }
      });
      return warnings;
    },
  },
  {
    id: 'MD041',
    name: 'First line heading',
    check: (lines, { bodyStart, frontmatter }) => {
      if (frontmatter && frontmatterHasTitle(frontmatter.yaml)) return [];
      const index = lines.findIndex((line, i) => i >= bodyStart && line.trim() !== '');
      if (index !== -1 && !/^#\s/.test(lines[index])) {
        return [{ line: index + 1, message: 'First line should be a top-level heading' }];
      }
      return [];
    },
  },
];

// Use Marked's block boundaries so a shorter fence inside a sample can't
// end it early. Keep source line numbers for the gutter and lint panel.
function topLevelCodeLines(body, bodyStart) {
  const codeLines = new Set();
  if (!/^(?: {0,3}(?:`{3}|~{3}|\t)| {4})/m.test(body)) return codeLines;

  // marked-footnote keeps state until rendering. A block-only pass must
  // not share that state with the preview or the next lint run.
  const lintMarked = new Marked(markedFootnote());
  let line = bodyStart;
  for (const token of new Lexer(lintMarked.defaults).blockTokens(body)) {
    const next = line + countLines(token.raw) - 1;
    if (token.type === 'code') {
      const end = token.raw.endsWith('\n') ? next : next + 1;
      for (let i = line; i < end; i++) codeLines.add(i);
    }
    line = next;
  }
  return codeLines;
}

export function runLinter(content) {
  const lines = content.split('\n');
  const frontmatter = splitFrontmatter(content);
  const bodyStart = frontmatter?.lineCount ?? 0;
  const codeLines = topLevelCodeLines(frontmatter?.body ?? content, bodyStart);
  const context = { content, frontmatter, bodyStart, codeLines };
  const allWarnings = [];

  LINT_RULES.forEach((rule) => {
    const warnings = rule.check(lines, context);
    warnings.forEach((w) => {
      allWarnings.push({
        line: w.line,
        message: `${rule.id}: ${w.message}`,
        ruleId: rule.id,
      });
    });
  });

  allWarnings.sort((a, b) => a.line - b.line);
  return allWarnings;
}

// Lint's states and events are in lib/machines/lint.js.
const lint = createMachine(lintMachine, {
  value: getStorageItem(STORAGE_KEYS.LINT_ENABLED) === 'true' ? 'on' : 'off',
});
reflectState(lint, lintToggle);

function setLintTooltip(enabled) {
  if (!lintToggle) return;
  const label = enabled ? 'Lint markdown (on)' : 'Lint markdown (off)';
  lintToggle.title = label;
  lintToggle.setAttribute('data-tooltip', label);
}

function refreshGutter() {
  updateLineGutter({ lintEnabled: isLintEnabled(), warnings: getCurrentLintWarnings() });
}

function bindLintItem(li, line) {
  li.setAttribute('role', 'button');
  li.setAttribute('tabindex', '0');
  li.addEventListener('click', () => scrollToLine(line));
  li.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      scrollToLine(line);
    }
  });
}

function renderLintToggle({ value, context }) {
  const on = value === 'on';
  const count = on ? context.warnings.length : 0;
  if (lintToggle) {
    lintToggle.classList.toggle('active', on);
    lintToggle.classList.toggle('has-warnings', count > 0);
    lintToggle.setAttribute('aria-pressed', on ? 'true' : 'false');
    setLintTooltip(on);
  }
  if (lintCount) lintCount.textContent = count > 0 ? count : '';
  lintPanel?.classList.toggle('visible', on);
}

function renderLintList(warnings) {
  if (!lintList) return;
  lintList.innerHTML = '';
  if (warnings.length === 0) {
    const li = document.createElement('li');
    li.className = 'lint-item';

    const iconSpan = document.createElement('span');
    iconSpan.className = 'lint-item-icon';
    iconSpan.setAttribute('aria-hidden', 'true');
    iconSpan.style.color = 'var(--link-color)';
    iconSpan.appendChild(iconEl(Icons.CircleCheck, { width: 14, height: 14 }));

    const srOnly = document.createElement('span');
    srOnly.className = 'sr-only';
    srOnly.textContent = 'No issues found.';

    const message = document.createElement('span');
    message.className = 'lint-item-message';
    message.style.color = 'var(--text-muted)';
    message.textContent = 'No issues found';

    li.append(iconSpan, srOnly, message);
    lintList.appendChild(li);
    return;
  }

  warnings.forEach((warning) => {
    const li = document.createElement('li');
    li.className = 'lint-item';

    const iconSpan = document.createElement('span');
    iconSpan.className = 'lint-item-icon';
    iconSpan.setAttribute('aria-hidden', 'true');
    iconSpan.appendChild(iconEl(Icons.TriangleAlert, { width: 14, height: 14 }));

    const srOnly = document.createElement('span');
    srOnly.className = 'sr-only';
    srOnly.textContent = `Warning on line ${warning.line}: ${warning.message}`;

    const lineSpan = document.createElement('span');
    lineSpan.className = 'lint-item-line';
    lineSpan.textContent = `L${warning.line}`;

    const messageSpan = document.createElement('span');
    messageSpan.className = 'lint-item-message';
    messageSpan.textContent = warning.message;

    li.append(iconSpan, srOnly, lineSpan, messageSpan);
    bindLintItem(li, warning.line);
    lintList.appendChild(li);
  });
}

lint.subscribe((state, previous, event) => {
  renderLintToggle(state);
  if (event.type === 'RESULTS') {
    renderLintList(state.context.warnings);
    refreshGutter();
  } else if (event.type === 'TOGGLE') {
    setStorageItem(STORAGE_KEYS.LINT_ENABLED, state.value === 'on' ? 'true' : 'false');
    if (state.value === 'on') {
      lint.send({ type: 'RESULTS', warnings: runLinter(editor.value) });
    } else {
      resetGutterCache();
      refreshGutter();
    }
  }
});

export function scrollToLine(lineNumber) {
  if (!editor) return;

  const lines = editor.value.split('\n');
  let charIndex = 0;

  for (let i = 0; i < lineNumber - 1 && i < lines.length; i++) {
    charIndex += lines[i].length + 1;
  }

  editor.focus();
  editor.setSelectionRange(charIndex, charIndex);

  const lineHeight = parseFloat(getComputedStyle(editor).lineHeight) || 24;
  const targetScroll = (lineNumber - 1) * lineHeight - editor.clientHeight / 3;
  editor.scrollTop = Math.max(0, targetScroll);
}

export function toggleLint() {
  lint.send('TOGGLE');
}

export function loadLintPreference() {
  renderLintToggle(lint.state);
}

export function isLintEnabled() {
  return lint.matches('on');
}

export function getCurrentLintWarnings() {
  return lint.context.warnings;
}

export const debouncedLint = debounce((content) => {
  if (isLintEnabled()) lint.send({ type: 'RESULTS', warnings: runLinter(content) });
}, LINT_DEBOUNCE_DELAY);

export function runInitialLint() {
  if (isLintEnabled()) lint.send({ type: 'RESULTS', warnings: runLinter(editor.value) });
}
