import { readFileSync } from 'node:fs';
import { analyzePr, parseUnifiedDiff } from './core/analyzer.js';

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('ai-slop-pr-guard v1.0.0\nUsage: ai-slop-pr-guard (--diff <file> | --stdin) [--title TEXT] [--body TEXT] [--max-score 60] [--format json|markdown]');
  process.exit(0);
}
if (argv.includes('--version') || argv.includes('-v')) {
  console.log('1.0.0');
  process.exit(0);
}

const getFlag = (name: string, fallback = ''): string => {
  const idx = argv.indexOf(`--${name}`);
  return idx !== -1 && argv[idx + 1] !== undefined ? (argv[idx + 1] ?? fallback) : fallback;
};

const fromStdin = argv.includes('--stdin');
if (fromStdin && argv.includes('--diff')) {
  console.error('Choose either --diff <file> or --stdin, not both.');
  process.exit(2);
}
const diffFile = getFlag('diff');
const diff = fromStdin ? readFileSync(0, 'utf8') : diffFile ? readFileSync(diffFile, 'utf8') : '';
const format = getFlag('format', 'markdown');
const maxScore = Number(getFlag('max-score', '60')) || 60;
const result = analyzePr(
  { title: getFlag('title'), body: getFlag('body'), files: parseUnifiedDiff(diff) },
  { maxScore },
);
console.log(format === 'json' ? JSON.stringify(result, null, 2) : result.markdown);
if (result.verdict === 'fail') process.exit(1);
