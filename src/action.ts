import { readPythonProject } from './core/python-project.js';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { analyzePr, parseUnifiedDiff } from './core/analyzer.js';

function getInput(name: string, fallback = ''): string {
  const key = `INPUT_${name.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}`;
  return process.env[key]?.trim() || fallback;
}

function setOutput(name: string, value: string): void {
  const file = process.env['GITHUB_OUTPUT'];
  if (file) appendFileSync(file, `${name}=${value}\n`, 'utf8');
}

function readPackageDeps(): string[] | undefined {
  if (!existsSync('package.json')) return undefined;
  try {
    const raw = JSON.parse(readFileSync('package.json', 'utf8')) as Record<string, unknown>;
    const deps = Object.keys((raw['dependencies'] as Record<string, unknown> | undefined) ?? {});
    const devDeps = Object.keys((raw['devDependencies'] as Record<string, unknown> | undefined) ?? {});
    return [...deps, ...devDeps];
  } catch {
    return undefined;
  }
}

try {
  const diffPath = getInput('diff-path');
  const diff = diffPath && existsSync(diffPath) ? readFileSync(diffPath, 'utf8') : '';
  const maxScore = Number(getInput('max-score', '60')) || 60;
  const result = analyzePr(
    {
      title: getInput('pr-title'),
      body: getInput('pr-body'),
      files: parseUnifiedDiff(diff),
      ...readPythonProject(),
      knownDependencies: readPackageDeps(),
    },
    { maxScore },
  );
  setOutput('slop-score', String(result.score));
  setOutput('verdict', result.verdict);
  setOutput('finding-count', String(result.findings.length));
  const summaryFile = process.env['GITHUB_STEP_SUMMARY'];
  if (summaryFile) appendFileSync(summaryFile, result.markdown, 'utf8');
  console.log(result.markdown);
  if (result.verdict === 'fail') process.exitCode = 1;
} catch (error) {
  console.error(`::error::ai-slop-pr-guard failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
