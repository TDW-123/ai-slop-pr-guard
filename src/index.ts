export { analyzePr, formatMarkdownReport, parseUnifiedDiff } from './core/analyzer.js';
export type { AnalysisResult } from './core/analyzer.js';
export {
  commentBloatHeuristic,
  createDefaultHeuristics,
  genericPrTextHeuristic,
  hallucinatedImportsHeuristic,
  massiveRefactorHeuristic,
  missingTestsHeuristic,
  placeholderCodeHeuristic,
  pythonImportCheckHeuristic,
} from './heuristics/registry.js';
export type { DiffFile, PrInput, SlopFinding, SlopHeuristic } from './heuristics/types.js';
