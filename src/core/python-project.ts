import { existsSync, readFileSync, readdirSync } from 'node:fs';

export function readPythonProject() {
  let pyproject: string;
  try {
    pyproject = readFileSync('pyproject.toml', 'utf8');
  } catch {
    return {};
  }
  const pythonModules: string[] = [];
  try {
    for (const directory of ['.', 'src']) {
      if (!existsSync(directory)) continue;
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (entry.isDirectory()) pythonModules.push(entry.name);
        if (entry.isFile() && entry.name.endsWith('.py')) pythonModules.push(entry.name.slice(0, -3));
      }
    }
  } catch {
    return {};
  }
  return { pyproject, pythonModules };
}
