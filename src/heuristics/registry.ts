import { pythonImportCheckHeuristic } from './python-import-check.js';
import { commentBloatHeuristic } from './comment-bloat.js';
import { genericPrTextHeuristic } from './generic-pr-text.js';
import { hallucinatedImportsHeuristic } from './hallucinated-imports.js';
import { massiveRefactorHeuristic } from './massive-refactor.js';
import { missingTestsHeuristic } from './missing-tests.js';
import { placeholderCodeHeuristic } from './placeholder-code.js';
import type { SlopHeuristic } from './types.js';

export function createDefaultHeuristics(): SlopHeuristic[] {
  return [
    genericPrTextHeuristic,
    missingTestsHeuristic,
    massiveRefactorHeuristic,
    hallucinatedImportsHeuristic,
    commentBloatHeuristic,
    placeholderCodeHeuristic,
    pythonImportCheckHeuristic,
  ];
}

export {
  commentBloatHeuristic,
  genericPrTextHeuristic,
  hallucinatedImportsHeuristic,
  massiveRefactorHeuristic,
  missingTestsHeuristic,
  placeholderCodeHeuristic,
  pythonImportCheckHeuristic,
};
export type { DiffFile, PrInput, SlopFinding, SlopHeuristic } from './types.js';
