import { createDefaultHeuristics } from '../heuristics/registry.js';
import type { DiffFile, PrInput, SlopFinding, SlopHeuristic } from '../heuristics/types.js';

export interface AnalysisResult {
  readonly score: number;
  readonly verdict: 'pass' | 'warn' | 'fail';
  readonly findings: readonly SlopFinding[];
  readonly filesAnalyzed: number;
  readonly markdown: string;
}

export function parseUnifiedDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let currentPath: string | null = null;
  let added: string[] = [];
  let removed: string[] = [];

  const flush = (): void => {
    if (currentPath !== null) {
      files.push({ path: currentPath, addedLines: added, removedLines: removed });
    }
    added = [];
    removed = [];
  };

  for (const raw of diff.replace(/\r\n/g, '\n').split('\n')) {
    if (raw.startsWith('+++ b/')) {
      flush();
      currentPath = raw.slice(6).trim();
    } else if (raw.startsWith('+++ /dev/null')) {
      flush();
      currentPath = null;
    } else if (currentPath !== null) {
      if (raw.startsWith('+') && !raw.startsWith('+++')) added.push(raw.slice(1));
      else if (raw.startsWith('-') && !raw.startsWith('---')) removed.push(raw.slice(1));
    }
  }
  flush();
  return files;
}

export function formatMarkdownReport(result: Omit<AnalysisResult, 'markdown'>): string {
  const icon = result.verdict === 'pass' ? 'PASS' : result.verdict === 'warn' ? 'WARN' : 'FAIL';
  const lines = [
    `## ai-slop-pr-guard — ${icon} (score: ${result.score}/100)`,
    '',
    `Analyzed **${result.filesAnalyzed}** changed file(s).`,
    '',
  ];
  if (result.findings.length === 0) {
    lines.push('No low-effort PR patterns detected.');
  } else {
    lines.push('| Rule | Severity | Weight | Details |');
    lines.push('| --- | --- | --- | --- |');
    for (const f of result.findings) {
      lines.push(`| \`${f.rule}\` | ${f.severity} | +${f.score} | ${f.message} |`);
    }
  }
  return lines.join('\n') + '\n';
}

export function analyzePr(
  input: PrInput,
  options: { readonly maxScore?: number | undefined; readonly heuristics?: readonly SlopHeuristic[] | undefined } = {},
): AnalysisResult {
  const maxScore = options.maxScore ?? 60;
  const heuristics = options.heuristics ?? createDefaultHeuristics();
  const findings: SlopFinding[] = [];
  for (const heuristic of heuristics) {
    const finding = heuristic.evaluate(input);
    if (finding) findings.push(finding);
  }
  const rawScore = findings.reduce((s, f) => s + f.score, 0);
  const score = Math.min(100, rawScore);
  const verdict: AnalysisResult['verdict'] =
    score >= maxScore ? 'fail' : score >= Math.round(maxScore * 0.5) ? 'warn' : 'pass';
  const base = { score, verdict, findings, filesAnalyzed: input.files.length };
  return { ...base, markdown: formatMarkdownReport(base) };
}
