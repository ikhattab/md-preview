# Contributing

Thanks for your interest in improving mdfor.dev! Bug reports, fixes, and focused improvements are all welcome.

## Getting started

Prerequisites: Node.js 20.19+ (or 22.12+) and npm.

```bash
git clone https://github.com/ikhattab/md-preview.git
cd md-preview
npm install
npm run dev
```

Before opening a pull request, run:

```bash
npm run check      # ESLint, Prettier, unit tests, state machine docs
npm run build      # production build
npm run test:e2e   # Playwright smoke tests against the production build
```

`npm run lint:fix` and `npm run format` fix most issues automatically. Before the first e2e run, install the browser with `npx playwright install chromium`.

The e2e tests serve `dist/` with the headers from [`_headers`](_headers), including the production Content Security Policy, and fail on any console error, so CSP violations fail the run.

## Guidelines

- **Privacy first.** Content never leaves the user's device. Don't add analytics, CDNs, remote fonts, or any network requests.
- **No UI framework.** The app is plain HTML, CSS, and ES modules bundled with Vite. See the project structure in the [README](README.md#project-structure).
- **Keep startup fast.** The editor paints before the preview's first render (`lib/preview-start.js`), import and export load when the reader first points at them (`lib/file-menu.js`), and heavy dependencies (highlight.js, KaTeX, Mermaid) are lazy-loaded in `lib/lazy-vendors.js`. New features that aren't on screen at startup should load the same way.
- **Sanitize rendered output.** Anything that turns markdown into HTML must go through DOMPurify.
- **Test both themes** and a narrow mobile viewport for UI changes.
- **State changes through machines.** Anything that changes over time (a dialog, a toggle, a load, a drag) is a state machine. Define it in `lib/machines/` as pure data, run it with `createMachine` from `lib/machine.js` in the module that owns the feature, do side effects in its listener, and show its state with `reflectState`. Add a case to `tests/unit/machines.test.js` and run `npm run docs:machines`. [docs/state-machines.md](docs/state-machines.md) shows every machine.

## Pull requests

- Keep each PR focused on one change. For larger features, open an issue first to discuss the approach.
- Use [Conventional Commits](https://www.conventionalcommits.org/) for the PR title, e.g. `fix(export): keep code block colors in PDF`. PRs are squash-merged, so the title becomes the commit message.
- CI runs lint, format check, build, and the e2e smoke tests on every PR. If a change adds a new rendering feature, add it to `tests/e2e/fixtures/kitchen-sink.md` and assert on it in `tests/e2e/smoke.spec.js`.

## Reporting security issues

Please don't open public issues for vulnerabilities. See [SECURITY.md](SECURITY.md).
