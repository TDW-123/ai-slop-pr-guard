# ai-slop-pr-guard

[![CI](https://github.com/TDW-123/ai-slop-pr-guard/actions/workflows/ci.yml/badge.svg)](https://github.com/TDW-123/ai-slop-pr-guard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)

**Zero-dependency GitHub Action, CLI, and library that catches low-effort AI-slop pull requests before maintainers waste time reviewing them.**

## Why This Exists

Open-source maintainers are flooded with unverified PRs: generic LLM descriptions, hallucinated package imports, giant unrelated refactors, placeholder stubs, and zero tests. `ai-slop-pr-guard` scores every PR deterministically (0–100) using composable heuristics.

## Before / After

| Before | After (`ai-slop-pr-guard`) |
| --- | --- |
| Maintainer discovers missing tests & broken imports 15 minutes into review | Automatic Step Summary flags `missing-tests`, `hallucinated-imports`, `placeholder-code`, `generic-pr-text`, `comment-bloat`, and `massive-refactor` in milliseconds |

## Benchmark

Measured on Node.js (`npm run bench`):

| Workload | Total Time | Throughput |
| --- | --- | --- |
| 100-line unified diff × 2,000 PR scans | 45.84 ms | **43,634 scans/sec** |

## Quick Start

```yaml
name: PR Guard
on: [pull_request]
jobs:
  guard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: git diff origin/main...HEAD > pr.diff
      - uses: TDW-123/ai-slop-pr-guard@v1
        with:
          diff-path: pr.diff
          pr-title: ${{ github.event.pull_request.title }}
          pr-body: ${{ github.event.pull_request.body }}
          max-score: '60'
```

CLI:
```bash
npx ai-slop-pr-guard --diff pr.diff --title "feat: ..." --body "..." --format markdown
```

## Contributing

The `python-import-check` heuristic reads static `[project]` dependencies and simple optional dependency arrays from the working directory's `pyproject.toml`. Library callers may pass `pyproject` (TOML text) and `pythonModules` (local module roots) to `analyzePr`. It checks added Python imports against distribution names, common aliases, Python 3.11 standard modules and local modules. It is a heuristic: unusual aliases, nested layouts and imports in strings can produce false positives. Dynamic declarations and unsupported dependency formats are skipped.

See [CONTRIBUTING.md](CONTRIBUTING.md) to add a heuristic in `src/heuristics/` in 2 minutes.

## 15 Good First Issues

1. Add `duplicate-code-block` heuristic for copy-pasted functions
2. Add `lockfile-mismatch` heuristic (changed `package.json` without lockfile)
3. Add `docs-only-bypass` option for markdown-only PRs
4. Add `emoji-spam` heuristic for excessive decorative emoji in code/PRs
5. Add `try-catch-swallow` heuristic for empty catch blocks
6. Add `console-log-leftover` heuristic for debug logs in `src/`
7. Support additional Python dependency formats beyond static PEP 621 arrays
8. Add `go-mod-check` reading `go.mod` dependencies
9. Add `allowlist` pattern support for generated files
10. Add custom heuristic weight overrides via JSON config
11. Add GitHub inline PR comment reporter output mode
12. Add SARIF export format for GitHub Code Scanning
13. Add `type-escape` heuristic flagging `as any` / `@ts-ignore` additions
14. Add `dead-export` heuristic for unused newly added exports
15. Add `--stdin` support to pipe `git diff` directly into CLI

## License

[MIT](LICENSE) © TDW-123
