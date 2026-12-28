import type { SlopHeuristic } from './types.js';

const TEST_FILE_RE = /(?:^|\/)(?:tests?|__tests__|spec)\/|\.(?:test|spec)\.(?:[cm]?[jt]sx?|py|go|rs)$/i;
const SOURCE_FILE_RE = /\.(?:[cm]?[jt]sx?|py|go|rs)$/i;

export const missingTestsHeuristic: SlopHeuristic = {
  name: 'missing-tests',
  description: 'Flags substantial source code additions that include zero test changes.',
  evaluate(input) {
    const srcFiles = input.files.filter((f) => SOURCE_FILE_RE.test(f.path) && !TEST_FILE_RE.test(f.path));
    const addedSrcLines = srcFiles.reduce((sum, f) => sum + f.addedLines.length, 0);
    const hasTests = input.files.some((f) => TEST_FILE_RE.test(f.path) && f.addedLines.length > 0);
    if (addedSrcLines >= 40 && !hasTests) {
      return {
        rule: 'missing-tests',
        severity: addedSrcLines >= 120 ? 'high' : 'medium',
        score: addedSrcLines >= 120 ? 28 : 18,
        message: `Added ${addedSrcLines} source lines across ${srcFiles.length} file(s) with no test additions.`,
        evidence: srcFiles.slice(0, 5).map((f) => f.path),
      };
    }
    return null;
  },
};
