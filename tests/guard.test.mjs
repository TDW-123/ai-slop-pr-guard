import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { analyzePr, parseUnifiedDiff } from '../dist/index.mjs';

const require = createRequire(import.meta.url);

test('flags high-risk slop PR with missing tests, boilerplate, placeholders, and unknown imports', () => {
  const diff = [
    '+++ b/src/feature.ts',
    "+import magic from 'nonexistent-ai-pkg';",
    '+// comment line explaining obvious code',
    '+export function run() {',
    '+  throw new Error("not implemented");',
    ...Array.from({ length: 45 }, (_, i) => `+  // explain step ${i}`),
    '+  return magic;',
    '+}',
  ].join('\n');

  const res = analyzePr({
    title: 'update code',
    body: 'This PR aims to improve the codebase. As requested, enhanced overall readability.',
    files: parseUnifiedDiff(diff),
    knownDependencies: ['esbuild'],
  });

  assert.equal(res.verdict, 'fail');
  assert.ok(res.score >= 60);
  const rules = new Set(res.findings.map((f) => f.rule));
  assert.ok(rules.has('generic-pr-text'));
  assert.ok(rules.has('missing-tests'));
  assert.ok(rules.has('hallucinated-imports'));
  assert.ok(rules.has('placeholder-code'));
  assert.ok(rules.has('comment-bloat'));
});

test('passes clean focused PR with tests and supports CJS', () => {
  const cjs = require('../dist/index.cjs');
  const diff = [
    '+++ b/src/math.ts',
    '+export const add = (a: number, b: number) => a + b;',
    '+++ b/tests/math.test.ts',
    '+test("add", () => assert.equal(add(1, 2), 3));',
  ].join('\n');
  const res = cjs.analyzePr({
    title: 'feat(math): add integer add helper',
    body: 'Adds a pure add(a, b) helper function with unit test coverage verified via node --test.',
    files: cjs.parseUnifiedDiff(diff),
    knownDependencies: [],
  });
  assert.equal(res.verdict, 'pass');
  assert.equal(res.score, 0);
});

test('Python imports check only new external roots against project dependencies', () => {
  const files = parseUnifiedDiff([
    '+++ b/src/example.py',
    '-import existing',
    '+import existing, httpx as http, missing_lib',
    '+from missing_lib.api import Client',
    '+from .local import config',
    '+import os, json, pytest',
    '+from yaml import safe_load',
    '+++ b/src/local.py',
    '+import example',
    '+++ b/example.ts',
    '+import ignored',
  ].join('\n'));
  const pyproject = `[project]
dependencies = [
  "httpx[http2]>=0.25", # comment
  'PyYAML>=6',
]
[project.optional-dependencies]
dev = ["pytest"]`;
  const check = (manifest) => analyzePr({ title: 'Feature', body: '', files, pyproject: manifest })
    .findings.find((finding) => finding.rule === 'python-import-check');
  assert.deepEqual(check(pyproject).evidence, ['missing_lib (src/example.py)']);
  assert.equal(check(undefined), undefined);
  assert.equal(check('[project]\ndynamic = ["dependencies"]'), undefined);
  assert.equal(check('[project]\ndependencies = ["httpx"'), undefined);
});
