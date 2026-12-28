# Contributing to ai-slop-pr-guard

## First PR in 2 Minutes
1. Create `src/heuristics/<name>.ts` implementing `SlopHeuristic`.
2. Register it in `src/heuristics/registry.ts`.
3. Add a test in `tests/guard.test.mjs`.
4. Run `npm run typecheck && npm run build && npm test`.
5. Open a PR including the rebuilt `dist/index.js`.
