import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../dist/cli.mjs', import.meta.url));
const run = (args, input = '') =>
  spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' });

test('--stdin analyzes the same diff and returns the same verdict as --diff', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'change.diff');
  const diff = '--- a/src/app.ts\n+++ b/src/app.ts\n@@ -0,0 +1 @@\n+throw new Error("not implemented");\n';
  writeFileSync(file, diff);
  const args = ['--format', 'json', '--body', 'Handle the empty input case in the widget parser.', '--max-score', '10'];
  const piped = run(['--stdin', ...args], diff);
  const saved = run(['--diff', file, ...args]);
  assert.equal(piped.status, 1);
  assert.equal(piped.status, saved.status);
  assert.equal(piped.stdout, saved.stdout);
  const report = JSON.parse(piped.stdout);
  assert.equal(report.filesAnalyzed, 1);
  assert.ok(report.findings.some((f) => f.rule === 'placeholder-code'));
});

test('--stdin handles an empty pipe and rejects competing input sources', () => {
  const empty = run(['--stdin']);
  assert.equal(empty.status, 0);
  assert.match(empty.stdout, /Analyzed \*\*0\*\*/);
  const conflict = run(['--diff', 'unused.diff', '--stdin']);
  assert.equal(conflict.status, 2);
  assert.match(conflict.stderr, /--diff.*--stdin/);
  assert.equal(conflict.stdout, '');
});
