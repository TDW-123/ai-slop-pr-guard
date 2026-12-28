import type { SlopHeuristic } from './types.js';

const IMPORT_RE = /(?:import\s+(?:.+?\s+from\s+)?|require\s*\(\s*)['"]([^'"./][^'"]*)['"]/;

function extractPackageName(specifier: string): string {
  if (specifier.startsWith('@')) {
    const parts = specifier.split('/');
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier;
  }
  return specifier.split('/')[0] ?? specifier;
}

const NODE_BUILTINS = new Set([
  'assert', 'buffer', 'child_process', 'crypto', 'events', 'fs', 'http', 'https',
  'module', 'net', 'os', 'path', 'perf_hooks', 'process', 'readline', 'stream',
  'string_decoder', 'test', 'timers', 'tls', 'url', 'util', 'zlib',
]);

export const hallucinatedImportsHeuristic: SlopHeuristic = {
  name: 'hallucinated-imports',
  description: 'Flags newly imported external packages missing from declared repository dependencies.',
  evaluate(input) {
    if (!input.knownDependencies) return null;
    const allowed = new Set(input.knownDependencies);
    const unknown = new Set<string>();

    for (const file of input.files) {
      for (const line of file.addedLines) {
        const match = IMPORT_RE.exec(line);
        const spec = match?.[1];
        if (!spec || spec.startsWith('node:')) continue;
        const pkg = extractPackageName(spec);
        if (!NODE_BUILTINS.has(pkg) && !allowed.has(pkg)) {
          unknown.add(`${pkg} (${file.path})`);
        }
      }
    }

    if (unknown.size > 0) {
      return {
        rule: 'hallucinated-imports',
        severity: 'high',
        score: Math.min(35, 15 + unknown.size * 10),
        message: `Found ${unknown.size} import(s) not declared in known dependencies.`,
        evidence: [...unknown].slice(0, 5),
      };
    }
    return null;
  },
};
