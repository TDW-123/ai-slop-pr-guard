import { performance } from 'node:perf_hooks';
import { analyzePr, parseUnifiedDiff } from '../dist/index.mjs';

const sampleDiff = [
  '+++ b/src/service.ts',
  ...Array.from({ length: 80 }, (_, i) => `+export const v${i} = ${i};`),
  '+++ b/tests/service.test.ts',
  ...Array.from({ length: 20 }, (_, i) => `+test('v${i}', () => {});`),
].join('\n');

const iterations = 2000;
const start = performance.now();
for (let i = 0; i < iterations; i += 1) {
  analyzePr({
    title: 'feat: add deterministic service constants',
    body: 'Adds 80 typed constants with matching unit tests covering every branch.',
    files: parseUnifiedDiff(sampleDiff),
    knownDependencies: ['typescript'],
  });
}
const elapsedMs = performance.now() - start;
console.log(JSON.stringify({
  workload: '100-line diff x 2000 PR scans',
  elapsedMs: Number(elapsedMs.toFixed(2)),
  scansPerSec: Math.round((iterations / elapsedMs) * 1000),
}, null, 2));
