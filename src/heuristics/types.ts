export interface DiffFile {
  readonly path: string;
  readonly addedLines: readonly string[];
  readonly removedLines: readonly string[];
}

export interface PrInput {
  readonly title: string;
  readonly body: string;
  readonly files: readonly DiffFile[];
  readonly pyproject?: string | undefined;
  readonly pythonModules?: readonly string[] | undefined;
  readonly knownDependencies?: readonly string[] | undefined;
}

export interface SlopFinding {
  readonly rule: string;
  readonly severity: 'low' | 'medium' | 'high';
  readonly score: number;
  readonly message: string;
  readonly evidence?: readonly string[] | undefined;
}

export interface SlopHeuristic {
  readonly name: string;
  readonly description: string;
  evaluate(input: PrInput): SlopFinding | null;
}
