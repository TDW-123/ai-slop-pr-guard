import type { SlopHeuristic } from './types.js';

export const massiveRefactorHeuristic: SlopHeuristic = {
  name: 'massive-refactor',
  description: 'Flags oversized PRs that touch too many files or lines for reliable human review.',
  evaluate(input) {
    const totalChanged = input.files.reduce((s, f) => s + f.addedLines.length + f.removedLines.length, 0);
    if (input.files.length >= 20 || totalChanged >= 800) {
      return {
        rule: 'massive-refactor',
        severity: 'high',
        score: 25,
        message: `PR touches ${input.files.length} files (${totalChanged} changed lines); split into smaller focused PRs.`,
      };
    }
    return null;
  },
};
