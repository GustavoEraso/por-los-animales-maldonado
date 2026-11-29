import fs from 'node:fs';
import path from 'node:path';

const SOURCE_ROOT = 'src';

/**
 * Class tokens and legacy names that must never be reintroduced.
 *
 * Keep this list in sync with DESIGN.md section 3.5.
 */
const FORBIDDEN_PATTERNS = [
  {
    label: 'legacy neo-brutalist token',
    regex: /\b(?:brutal-[a-z-]+|shadow-brutal[a-z-]*|cream-light|amber-sunset|caramel-deep)\b/,
  },
  {
    label: 'cold gray palette',
    regex:
      /\b(?:bg|text|border|ring|outline|divide|accent)-(?:gray|slate|zinc|neutral|stone)-\d{2,3}\b/,
  },
  {
    label: 'off-palette color',
    regex:
      /\b(?:bg|text|border|ring|outline|divide|accent)-(?:blue|purple|red|green|yellow|orange|amber)-\d{2,3}\b/,
  },
  {
    label: 'pure black or white surface',
    regex: /\b(?:bg|text|border|ring)-(?:white|black)\b/,
  },
  {
    label: 'non-system radius',
    regex: /\brounded-(?:lg|xl|3xl)\b/,
  },
  {
    label: 'neutral shadow',
    regex: /\bshadow-(?:sm|md|lg|xl|2xl|inner)\b/,
  },
];

/** File extensions scanned by the checker. */
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.css']);

/**
 * Walks a directory and returns every source file path.
 *
 * @param directory - Directory to scan
 * @returns Source file paths
 */
function collectFiles(directory) {
  const files = [];

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath));
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }

  return files;
}

const violations = [];

for (const file of collectFiles(SOURCE_ROOT)) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');

  lines.forEach((line, index) => {
    for (const pattern of FORBIDDEN_PATTERNS) {
      if (pattern.regex.test(line)) {
        violations.push({
          file,
          line: index + 1,
          label: pattern.label,
          content: line.trim(),
        });
      }
    }
  });
}

if (violations.length === 0) {
  console.log('Design system check passed.');
  process.exit(0);
}

console.error(`Design system check failed with ${violations.length} violation(s):\n`);

for (const violation of violations) {
  console.error(
    `${violation.file}:${violation.line} [${violation.label}]\n  ${violation.content}\n`
  );
}

console.error('See DESIGN.md section 3.5 for the forbidden class list.');
process.exit(1);
