import type { SlopHeuristic } from './types.js';

const PLACEHOLDER_RE = /(?:\bTO\s?DO\b|\bFIX\s?ME\b|implement later|placeholder implementation|throw new Error\(['"]not implemented['"]\)|pass\s*#\s*placeholder)/i;

export const placeholderCodeHeuristic: SlopHeuristic = {
  name: 'placeholder-code',
  description: 'Flags unfinished placeholder markers or unimplemented stubs added in a PR.',
  evaluate(input) {
    const matches: string[] = [];
    for (const file of input.files) {
      for (const line of file.addedLines) {
        if (PLACEHOLDER_RE.test(line)) {
          matches.push(`${file.path}: ${line.trim().slice(0, 80)}`);
        }
      }
    }
    if (matches.length > 0) {
      return {
        rule: 'placeholder-code',
        severity: 'high',
        score: Math.min(35, 15 + matches.length * 5),
        message: `Found ${matches.length} unfinished stub or placeholder line(s) in added code.`,
        evidence: matches.slice(0, 5),
      };
    }
    return null;
  },
};
