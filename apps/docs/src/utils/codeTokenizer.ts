/**
 * A small tokenizer for the code the site generates (DESIGN-009): TypeScript, bash and JSON. It is not a parser. It
 * only has to split known, generated snippets into runs that can be coloured, and the runs always concatenate back to
 * the input exactly, so highlighting can never change what a visitor copies.
 */
export type CodeLanguage = 'ts' | 'bash' | 'json';
export type CodeTokenType = 'keyword' | 'string' | 'number' | 'comment' | 'identifier' | 'punctuation' | 'space';

export interface CodeToken {
  readonly type: CodeTokenType;
  readonly text: string;
}

const KEYWORDS = new Set([
  'import', 'from', 'export', 'const', 'let', 'var', 'function', 'return', 'if', 'else', 'new', 'throw', 'class',
  'extends', 'async', 'await', 'for', 'of', 'in', 'while', 'type', 'interface', 'true', 'false', 'null', 'undefined',
  'typeof', 'void', 'this', 'default',
]);
const BASH_KEYWORDS = new Set(['npm', 'pnpm', 'yarn', 'bun', 'npx', 'install', 'add', 'run', 'cd', 'echo', 'export']);

/** The end index (exclusive) of a quoted string starting at `start`, honouring backslash escapes. */
function readQuoted(source: string, start: number): number {
  const quote = source[start];
  let index = start + 1;
  while (index < source.length) {
    const char = source[index];
    if (char === '\\') index += 2;
    else if (char === quote) return index + 1;
    else if (char === '\n' && quote !== '`') return index;
    else index += 1;
  }
  return source.length;
}

/**
 * Reads a template literal, including `${ ... }` substitutions with their own strings and nested braces, as one token.
 * An unterminated literal runs to the end of the input.
 */
function readTemplate(source: string, start: number): number {
  let index = start + 1;
  while (index < source.length) {
    const char = source[index];
    if (char === '\\') index += 2;
    else if (char === '`') return index + 1;
    else if (char === '$' && source[index + 1] === '{') {
      let depth = 1;
      index += 2;
      while (index < source.length && depth > 0) {
        const inner = source[index];
        if (inner === '{') depth += 1;
        else if (inner === '}') depth -= 1;
        else if (inner === "'" || inner === '"') {
          index = readQuoted(source, index);
          continue;
        } else if (inner === '`') {
          index = readTemplate(source, index);
          continue;
        }
        index += 1;
      }
    } else index += 1;
  }
  return source.length;
}

export function tokenize(source: string, language: CodeLanguage = 'ts'): CodeToken[] {
  const tokens: CodeToken[] = [];
  const keywords = language === 'bash' ? BASH_KEYWORDS : language === 'json' ? new Set(['true', 'false', 'null']) : KEYWORDS;
  const push = (type: CodeTokenType, text: string): void => {
    if (text) tokens.push({ type, text });
  };
  let index = 0;
  while (index < source.length) {
    const char = source[index] as string;
    const next = source[index + 1];
    if (/\s/.test(char)) {
      let end = index + 1;
      while (end < source.length && /\s/.test(source[end] as string)) end += 1;
      push('space', source.slice(index, end));
      index = end;
    } else if ((language === 'ts' && char === '/' && next === '/') || (language === 'bash' && char === '#')) {
      let end = source.indexOf('\n', index);
      if (end < 0) end = source.length;
      push('comment', source.slice(index, end));
      index = end;
    } else if (language === 'ts' && char === '/' && next === '*') {
      const close = source.indexOf('*/', index + 2);
      const end = close < 0 ? source.length : close + 2;
      push('comment', source.slice(index, end));
      index = end;
    } else if (char === '`' && language === 'ts') {
      const end = readTemplate(source, index);
      push('string', source.slice(index, end));
      index = end;
    } else if (char === "'" || char === '"') {
      const end = readQuoted(source, index);
      push('string', source.slice(index, end));
      index = end;
    } else if (/[0-9]/.test(char) || (char === '-' && next !== undefined && /[0-9]/.test(next) && language === 'json')) {
      let end = index + 1;
      while (end < source.length && /[0-9._eE]/.test(source[end] as string)) end += 1;
      push('number', source.slice(index, end));
      index = end;
    } else if (/[A-Za-z_$@]/.test(char)) {
      let end = index + 1;
      while (end < source.length && /[\w$\-@/]/.test(source[end] as string) && (language === 'bash' || source[end] !== '-')) end += 1;
      const word = source.slice(index, end);
      push(keywords.has(word) ? 'keyword' : 'identifier', word);
      index = end;
    } else {
      push('punctuation', char);
      index += 1;
    }
  }
  return tokens;
}
