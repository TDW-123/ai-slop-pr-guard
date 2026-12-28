import type { SlopHeuristic } from './types.js';

export const commentBloatHeuristic: SlopHeuristic = {
  name: 'comment-bloat',
  description: 'Flags diffs where comments dominate added code (common LLM over-narration).',
  evaluate(input) {
    let comments = 0;
    let code = 0;
    for (const file of input.files) {
      if (!/\.(?:[cm]?[jt]sx?|py|go|rs)$/i.test(file.path)) continue;
      for (const raw of file.addedLines) {
        const line = raw.trim();
        if (line === '') continue;
        if (/^(?:\/\/|#|\/\*|\*)/.test(line)) comments += 1;
        else code += 1;
      }
    }
    const total = comments + code;
    if (total >= 25 && comments / total >= 0.45) {
      const pct = Math.round((comments / total) * 100);
      return {
        rule: 'comment-bloat',
        severity: 'low',
        score: 12,
        message: `Added diff is ${pct}% comments (${comments}/${total} non-empty lines); remove redundant narration.`,
      };
    }
    return null;
  },
};
