import type { SlopHeuristic } from './types.js';

// Public module roots from Python 3.11 sys.stdlib_module_names.
const standardLibrary = new Set(`
abc aifc antigravity argparse array ast asynchat asyncio asyncore atexit audioop
base64 bdb binascii bisect builtins bz2 cProfile calendar cgi cgitb chunk cmath cmd
code codecs codeop collections colorsys compileall concurrent configparser contextlib
contextvars copy copyreg crypt csv ctypes curses dataclasses datetime dbm decimal
difflib dis distutils doctest email encodings ensurepip enum errno faulthandler fcntl
filecmp fileinput fnmatch fractions ftplib functools gc genericpath getopt getpass
gettext glob graphlib grp gzip hashlib heapq hmac html http idlelib imaplib imghdr imp
importlib inspect io ipaddress itertools json keyword lib2to3 linecache locale logging
lzma mailbox mailcap marshal math mimetypes mmap modulefinder msilib msvcrt
multiprocessing netrc nis nntplib nt ntpath nturl2path numbers opcode operator
optparse os ossaudiodev pathlib pdb pickle pickletools pipes pkgutil platform plistlib
poplib posix posixpath pprint profile pstats pty pwd py_compile pyclbr pydoc
pydoc_data pyexpat queue quopri random re readline reprlib resource rlcompleter runpy
sched secrets select selectors shelve shlex shutil signal site smtpd smtplib sndhdr
socket socketserver spwd sqlite3 sre_compile sre_constants sre_parse ssl stat
statistics string stringprep struct subprocess sunau symtable sys sysconfig syslog
tabnanny tarfile telnetlib tempfile termios textwrap this threading time timeit
tkinter token tokenize tomllib trace traceback tracemalloc tty turtle turtledemo types
typing unicodedata unittest urllib uu uuid venv warnings wave weakref webbrowser
winreg winsound wsgiref xdrlib xml xmlrpc zipapp zipfile zipimport zlib zoneinfo
`.trim().split(/\s+/));

const normalize = (name: string): string => name.toLowerCase().replace(/[-_.]+/g, '-');
const aliases = new Map([
  ['yaml', 'pyyaml'], ['PIL', 'pillow'], ['cv2', 'opencv-python'],
  ['sklearn', 'scikit-learn'], ['bs4', 'beautifulsoup4'], ['dotenv', 'python-dotenv'],
]);

// Only handle simple PEP 621 string arrays. Skip unsupported declarations rather
// than interpreting a partial list as evidence of missing dependencies.
function dependencies(source: string): Set<string> | undefined {
  const sections = source.split(/^[ \t]*\[(?=[a-zA-Z_])/m);
  const project = sections.find((section) => /^project\]/.test(section));
  if (!project || /^[ \t]*dynamic\s*=/m.test(project)) return undefined;
  const start = /^[ \t]*dependencies\s*=\s*\[/m.exec(project);
  if (!start) return undefined;
  const names = new Set<string>();
  if (!readArray(project.slice(start.index + start[0].length), names)) return undefined;
  const optional = sections.find((section) => /^project\.optional-dependencies\]/.test(section));
  if (optional) {
    for (const group of optional.matchAll(/^[ \t]*[\w-]+\s*=\s*\[/gm)) {
      if (!readArray(optional.slice(group.index + group[0].length), names)) return undefined;
    }
  }
  return names;
}

function readArray(rest: string, names: Set<string>): boolean {
  while (true) {
    rest = rest.replace(/^(?:\s|#[^\n]*)+/, '');
    if (rest.startsWith(']')) return true;
    const item = /^(?:"([^"\\\n]*)"|'([^'\n]*)')/.exec(rest);
    if (!item) return false;
    const name = /^\s*([a-zA-Z0-9][a-zA-Z0-9_.-]*)/.exec(item[1] ?? item[2] ?? '')?.[1];
    if (!name) return false;
    names.add(normalize(name));
    rest = rest.slice(item[0].length).replace(/^(?:\s|#[^\n]*)+/, '');
    if (rest.startsWith(']')) return true;
    if (!rest.startsWith(',')) return false;
    rest = rest.slice(1);
  }
}

function imports(lines: readonly string[]): Set<string> {
  const modules = new Set<string>();
  for (const line of lines) {
    const match = /^\s*(?:from\s+(\w+)(?:\.\w+)*\s+import\b|import\s+([^#;]+))/.exec(line);
    if (!match) continue;
    for (const entry of (match[1] ?? match[2] ?? '').split(',')) {
      const root = /^\s*([a-zA-Z_]\w*)/.exec(entry)?.[1];
      if (root) modules.add(root);
    }
  }
  return modules;
}

export const pythonImportCheckHeuristic: SlopHeuristic = {
  name: 'python-import-check',
  description: 'Flags Python imports missing from static project dependencies.',
  evaluate(input) {
    if (!input.pyproject) return null;
    const declared = dependencies(input.pyproject);
    if (!declared) return null;
    const local = new Set(input.pythonModules);
    for (const file of input.files) {
      const module = /^(?:src\/)?(\w+)(?:\/|\.py$)/.exec(file.path)?.[1];
      if (module && file.path.endsWith('.py')) local.add(module);
    }
    const unknown = new Set<string>();
    for (const file of input.files) {
      if (!file.path.endsWith('.py')) continue;
      const previous = imports(file.removedLines);
      for (const root of imports(file.addedLines)) {
        if (previous.has(root) || local.has(root) || standardLibrary.has(root)) continue;
        if (!declared.has(normalize(aliases.get(root) ?? root))) {
          unknown.add(`${root} (${file.path})`);
        }
      }
    }
    if (!unknown.size) return null;
    return {
      rule: 'python-import-check',
      severity: 'medium',
      score: 15,
      message: `Found ${unknown.size} Python import(s) absent from project dependencies.`,
      evidence: [...unknown].slice(0, 5),
    };
  },
};
