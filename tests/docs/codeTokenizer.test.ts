import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from '@jest/globals';
import { tokenize } from '../../apps/docs/src/utils/codeTokenizer';
import { clampScrub, scrubDrag, scrubKey, snapScrub } from '../../apps/docs/src/utils/scrub';

const join = (source: string, language: 'ts' | 'bash' | 'json' = 'ts'): string =>
  tokenize(source, language)
    .map((token) => token.text)
    .join('');

describe('Given the code tokenizer', () => {
  it('round-trips every snippet in the Code in Motion workbench exactly', () => {
    const file = readFileSync(path.join(process.cwd(), 'apps/docs/src/components/LandingCodeMotion.vue'), 'utf8');
    const samples = [...file.matchAll(/^ {2}(?:spring|timeline|svg): `([\s\S]*?)`,?$/gm)].map(
      (match) => match[1] as string,
    );
    expect(samples.length).toBe(3);
    for (const sample of samples) expect(join(sample)).toBe(sample);
  });

  it('round-trips template literals with substitutions, nested strings and unterminated input', () => {
    for (const source of [
      'const a = `x ${y + `n${z}`} \\` ${"}"}`;',
      'const b = `open',
      "const c = 'it\\'s';\n// done",
      '/* block */ let d = 1.5e3;',
      '',
      '   \n\t',
    ]) {
      expect(join(source)).toBe(source);
    }
  });

  it('round-trips bash and JSON', () => {
    const bash = 'npm install @re-code/flux@0.5.0 # install\nnpx vite --port 4173';
    const json = '{"name": "re-flux", "n": -12.5, "ok": true, "list": [null, "a"]}';
    expect(join(bash, 'bash')).toBe(bash);
    expect(join(json, 'json')).toBe(json);
  });

  it('classifies keywords, strings, numbers and comments', () => {
    const types = tokenize("const x = 'a'; // hi\nx + 12", 'ts').filter(
      (token) => token.type !== 'space' && token.type !== 'punctuation',
    );
    expect(types.map((token) => token.type)).toEqual([
      'keyword',
      'identifier',
      'string',
      'comment',
      'identifier',
      'number',
    ]);
  });
});

describe('Given a scrub binding', () => {
  const spec = { min: 20, max: 600, step: 1 };

  it('clamps a requested 900 to the maximum', () => {
    expect(clampScrub(900, spec)).toBe(600);
    expect(clampScrub(-5, spec)).toBe(20);
    expect(snapScrub(900, spec)).toBe(600);
  });

  it('steps by one and by ten with Shift, and jumps with Home and End', () => {
    expect(scrubKey(240, 'ArrowUp', false, spec)).toBe(241);
    expect(scrubKey(240, 'ArrowUp', true, spec)).toBe(250);
    expect(scrubKey(595, 'ArrowUp', true, spec)).toBe(600);
    expect(scrubKey(240, 'Home', false, spec)).toBe(20);
    expect(scrubKey(240, 'End', false, spec)).toBe(600);
    expect(scrubKey(240, 'a', false, spec)).toBeNull();
  });

  it('keeps fractional steps free of float noise', () => {
    const fine = { min: 0, max: 1, step: 0.1 };
    expect(scrubKey(0.2, 'ArrowUp', false, fine)).toBe(0.3);
    expect(scrubDrag(0.5, 12, false, fine)).toBe(0.8);
  });
});
