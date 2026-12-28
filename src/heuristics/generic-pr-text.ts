import type { SlopHeuristic } from './types.js';

const GENERIC_PHRASES = [
  /this pr (?:aims to|updates|improves|refactors) (?:the codebase|various|several|things)/i,
  /here'?s a summary of the changes/i,
  /as requested/i,
  /minor improvements and bug fixes/i,
  /enhanced overall (?:readability|maintainability|performance)/i,
  /i have updated/i,
];

export const genericPrTextHeuristic: SlopHeuristic = {
  name: 'generic-pr-text',
  description: 'Flags vague, boilerplate, or empty PR descriptions lacking concrete context.',
  evaluate(input) {
    const body = input.body.trim();
    if (body.length < 25) {
      return {
        rule: 'generic-pr-text',
        severity: 'medium',
        score: 20,
        message: 'PR description is very short or empty; explain what changed and how it was tested.',
      };
    }
    const hits = GENERIC_PHRASES.filter((re) => re.test(body)).map((re) => re.source);
    if (hits.length >= 2 || (/^(update|fix|refactor|improve)\s+(code|files|stuff)$/i.test(input.title.trim()))) {
      return {
        rule: 'generic-pr-text',
        severity: 'medium',
        score: 18,
        message: 'PR title/body reads like generic template or LLM boilerplate without specific evidence.',
        evidence: hits.slice(0, 3),
      };
    }
    return null;
  },
};
