// src/action.ts
import { appendFileSync, existsSync, readFileSync } from "node:fs";

// src/heuristics/comment-bloat.ts
var commentBloatHeuristic = {
  name: "comment-bloat",
  description: "Flags diffs where comments dominate added code (common LLM over-narration).",
  evaluate(input) {
    let comments = 0;
    let code = 0;
    for (const file of input.files) {
      if (!/\.(?:[cm]?[jt]sx?|py|go|rs)$/i.test(file.path)) continue;
      for (const raw of file.addedLines) {
        const line = raw.trim();
        if (line === "") continue;
        if (/^(?:\/\/|#|\/\*|\*)/.test(line)) comments += 1;
        else code += 1;
      }
    }
    const total = comments + code;
    if (total >= 25 && comments / total >= 0.45) {
      const pct = Math.round(comments / total * 100);
      return {
        rule: "comment-bloat",
        severity: "low",
        score: 12,
        message: `Added diff is ${pct}% comments (${comments}/${total} non-empty lines); remove redundant narration.`
      };
    }
    return null;
  }
};

// src/heuristics/generic-pr-text.ts
var GENERIC_PHRASES = [
  /this pr (?:aims to|updates|improves|refactors) (?:the codebase|various|several|things)/i,
  /here'?s a summary of the changes/i,
  /as requested/i,
  /minor improvements and bug fixes/i,
  /enhanced overall (?:readability|maintainability|performance)/i,
  /i have updated/i
];
var genericPrTextHeuristic = {
  name: "generic-pr-text",
  description: "Flags vague, boilerplate, or empty PR descriptions lacking concrete context.",
  evaluate(input) {
    const body = input.body.trim();
    if (body.length < 25) {
      return {
        rule: "generic-pr-text",
        severity: "medium",
        score: 20,
        message: "PR description is very short or empty; explain what changed and how it was tested."
      };
    }
    const hits = GENERIC_PHRASES.filter((re) => re.test(body)).map((re) => re.source);
    if (hits.length >= 2 || /^(update|fix|refactor|improve)\s+(code|files|stuff)$/i.test(input.title.trim())) {
      return {
        rule: "generic-pr-text",
        severity: "medium",
        score: 18,
        message: "PR title/body reads like generic template or LLM boilerplate without specific evidence.",
        evidence: hits.slice(0, 3)
      };
    }
    return null;
  }
};

// src/heuristics/hallucinated-imports.ts
var IMPORT_RE = /(?:import\s+(?:.+?\s+from\s+)?|require\s*\(\s*)['"]([^'"./][^'"]*)['"]/;
function extractPackageName(specifier) {
  if (specifier.startsWith("@")) {
    const parts = specifier.split("/");
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier;
  }
  return specifier.split("/")[0] ?? specifier;
}
var NODE_BUILTINS = /* @__PURE__ */ new Set([
  "assert",
  "buffer",
  "child_process",
  "crypto",
  "events",
  "fs",
  "http",
  "https",
  "module",
  "net",
  "os",
  "path",
  "perf_hooks",
  "process",
  "readline",
  "stream",
  "string_decoder",
  "test",
  "timers",
  "tls",
  "url",
  "util",
  "zlib"
]);
var hallucinatedImportsHeuristic = {
  name: "hallucinated-imports",
  description: "Flags newly imported external packages missing from declared repository dependencies.",
  evaluate(input) {
    if (!input.knownDependencies) return null;
    const allowed = new Set(input.knownDependencies);
    const unknown = /* @__PURE__ */ new Set();
    for (const file of input.files) {
      for (const line of file.addedLines) {
        const match = IMPORT_RE.exec(line);
        const spec = match?.[1];
        if (!spec || spec.startsWith("node:")) continue;
        const pkg = extractPackageName(spec);
        if (!NODE_BUILTINS.has(pkg) && !allowed.has(pkg)) {
          unknown.add(`${pkg} (${file.path})`);
        }
      }
    }
    if (unknown.size > 0) {
      return {
        rule: "hallucinated-imports",
        severity: "high",
        score: Math.min(35, 15 + unknown.size * 10),
        message: `Found ${unknown.size} import(s) not declared in known dependencies.`,
        evidence: [...unknown].slice(0, 5)
      };
    }
    return null;
  }
};

// src/heuristics/massive-refactor.ts
var massiveRefactorHeuristic = {
  name: "massive-refactor",
  description: "Flags oversized PRs that touch too many files or lines for reliable human review.",
  evaluate(input) {
    const totalChanged = input.files.reduce((s, f) => s + f.addedLines.length + f.removedLines.length, 0);
    if (input.files.length >= 20 || totalChanged >= 800) {
      return {
        rule: "massive-refactor",
        severity: "high",
        score: 25,
        message: `PR touches ${input.files.length} files (${totalChanged} changed lines); split into smaller focused PRs.`
      };
    }
    return null;
  }
};

// src/heuristics/missing-tests.ts
var TEST_FILE_RE = /(?:^|\/)(?:tests?|__tests__|spec)\/|\.(?:test|spec)\.(?:[cm]?[jt]sx?|py|go|rs)$/i;
var SOURCE_FILE_RE = /\.(?:[cm]?[jt]sx?|py|go|rs)$/i;
var missingTestsHeuristic = {
  name: "missing-tests",
  description: "Flags substantial source code additions that include zero test changes.",
  evaluate(input) {
    const srcFiles = input.files.filter((f) => SOURCE_FILE_RE.test(f.path) && !TEST_FILE_RE.test(f.path));
    const addedSrcLines = srcFiles.reduce((sum, f) => sum + f.addedLines.length, 0);
    const hasTests = input.files.some((f) => TEST_FILE_RE.test(f.path) && f.addedLines.length > 0);
    if (addedSrcLines >= 40 && !hasTests) {
      return {
        rule: "missing-tests",
        severity: addedSrcLines >= 120 ? "high" : "medium",
        score: addedSrcLines >= 120 ? 28 : 18,
        message: `Added ${addedSrcLines} source lines across ${srcFiles.length} file(s) with no test additions.`,
        evidence: srcFiles.slice(0, 5).map((f) => f.path)
      };
    }
    return null;
  }
};

// src/heuristics/placeholder-code.ts
var PLACEHOLDER_RE = /(?:\bTO\s?DO\b|\bFIX\s?ME\b|implement later|placeholder implementation|throw new Error\(['"]not implemented['"]\)|pass\s*#\s*placeholder)/i;
var placeholderCodeHeuristic = {
  name: "placeholder-code",
  description: "Flags unfinished placeholder markers or unimplemented stubs added in a PR.",
  evaluate(input) {
    const matches = [];
    for (const file of input.files) {
      for (const line of file.addedLines) {
        if (PLACEHOLDER_RE.test(line)) {
          matches.push(`${file.path}: ${line.trim().slice(0, 80)}`);
        }
      }
    }
    if (matches.length > 0) {
      return {
        rule: "placeholder-code",
        severity: "high",
        score: Math.min(35, 15 + matches.length * 5),
        message: `Found ${matches.length} unfinished stub or placeholder line(s) in added code.`,
        evidence: matches.slice(0, 5)
      };
    }
    return null;
  }
};

// src/heuristics/registry.ts
function createDefaultHeuristics() {
  return [
    genericPrTextHeuristic,
    missingTestsHeuristic,
    massiveRefactorHeuristic,
    hallucinatedImportsHeuristic,
    commentBloatHeuristic,
    placeholderCodeHeuristic
  ];
}

// src/core/analyzer.ts
function parseUnifiedDiff(diff) {
  const files = [];
  let currentPath = null;
  let added = [];
  let removed = [];
  const flush = () => {
    if (currentPath !== null) {
      files.push({ path: currentPath, addedLines: added, removedLines: removed });
    }
    added = [];
    removed = [];
  };
  for (const raw of diff.replace(/\r\n/g, "\n").split("\n")) {
    if (raw.startsWith("+++ b/")) {
      flush();
      currentPath = raw.slice(6).trim();
    } else if (raw.startsWith("+++ /dev/null")) {
      flush();
      currentPath = null;
    } else if (currentPath !== null) {
      if (raw.startsWith("+") && !raw.startsWith("+++")) added.push(raw.slice(1));
      else if (raw.startsWith("-") && !raw.startsWith("---")) removed.push(raw.slice(1));
    }
  }
  flush();
  return files;
}
function formatMarkdownReport(result) {
  const icon = result.verdict === "pass" ? "PASS" : result.verdict === "warn" ? "WARN" : "FAIL";
  const lines = [
    `## ai-slop-pr-guard \u2014 ${icon} (score: ${result.score}/100)`,
    "",
    `Analyzed **${result.filesAnalyzed}** changed file(s).`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("No low-effort PR patterns detected.");
  } else {
    lines.push("| Rule | Severity | Weight | Details |");
    lines.push("| --- | --- | --- | --- |");
    for (const f of result.findings) {
      lines.push(`| \`${f.rule}\` | ${f.severity} | +${f.score} | ${f.message} |`);
    }
  }
  return lines.join("\n") + "\n";
}
function analyzePr(input, options = {}) {
  const maxScore = options.maxScore ?? 60;
  const heuristics = options.heuristics ?? createDefaultHeuristics();
  const findings = [];
  for (const heuristic of heuristics) {
    const finding = heuristic.evaluate(input);
    if (finding) findings.push(finding);
  }
  const rawScore = findings.reduce((s, f) => s + f.score, 0);
  const score = Math.min(100, rawScore);
  const verdict = score >= maxScore ? "fail" : score >= Math.round(maxScore * 0.5) ? "warn" : "pass";
  const base = { score, verdict, findings, filesAnalyzed: input.files.length };
  return { ...base, markdown: formatMarkdownReport(base) };
}

// src/action.ts
function getInput(name, fallback = "") {
  const key = `INPUT_${name.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase()}`;
  return process.env[key]?.trim() || fallback;
}
function setOutput(name, value) {
  const file = process.env["GITHUB_OUTPUT"];
  if (file) appendFileSync(file, `${name}=${value}
`, "utf8");
}
function readPackageDeps() {
  if (!existsSync("package.json")) return void 0;
  try {
    const raw = JSON.parse(readFileSync("package.json", "utf8"));
    const deps = Object.keys(raw["dependencies"] ?? {});
    const devDeps = Object.keys(raw["devDependencies"] ?? {});
    return [...deps, ...devDeps];
  } catch {
    return void 0;
  }
}
try {
  const diffPath = getInput("diff-path");
  const diff = diffPath && existsSync(diffPath) ? readFileSync(diffPath, "utf8") : "";
  const maxScore = Number(getInput("max-score", "60")) || 60;
  const result = analyzePr(
    {
      title: getInput("pr-title"),
      body: getInput("pr-body"),
      files: parseUnifiedDiff(diff),
      knownDependencies: readPackageDeps()
    },
    { maxScore }
  );
  setOutput("slop-score", String(result.score));
  setOutput("verdict", result.verdict);
  setOutput("finding-count", String(result.findings.length));
  const summaryFile = process.env["GITHUB_STEP_SUMMARY"];
  if (summaryFile) appendFileSync(summaryFile, result.markdown, "utf8");
  console.log(result.markdown);
  if (result.verdict === "fail") process.exitCode = 1;
} catch (error) {
  console.error(`::error::ai-slop-pr-guard failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
