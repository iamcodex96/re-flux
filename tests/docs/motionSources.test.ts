import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from '@jest/globals';
import * as flux from '../../src';
import { listMotionSources, registerMotionSource, subscribeMotionSources } from '../../apps/docs/src/motion/sources';

describe('Given the motion source registry', () => {
  it('lists a source while it is registered and drops it when unregistered', () => {
    const before = listMotionSources().length;
    const unregister = registerMotionSource({ primitive: 'Tween', label: 'test' });
    expect(listMotionSources()).toHaveLength(before + 1);
    unregister();
    unregister();
    expect(listMotionSources()).toHaveLength(before);
  });

  it('notifies subscribers of registrations and removals, and stops after unsubscribe', () => {
    let calls = 0;
    const unsubscribe = subscribeMotionSources(() => {
      calls += 1;
    });
    const unregister = registerMotionSource({ primitive: 'Tween', label: 'test' });
    unregister();
    expect(calls).toBe(2);
    unsubscribe();
    registerMotionSource({ primitive: 'Tween', label: 'test' })();
    expect(calls).toBe(2);
  });
});

describe('Given the scenes that register a motion source', () => {
  const root = path.join(process.cwd(), 'apps/docs/src');
  const files: string[] = [];
  const walk = (directory: string): void => {
    for (const entry of readdirSync(directory)) {
      const full = path.join(directory, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (full.endsWith('.vue')) files.push(full);
    }
  };
  walk(root);

  it('names only primitives that are public exports of the library', () => {
    const names = files.flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/useMotionSource\(\{ primitive: '([A-Za-z]+)'/g)].map(
        (match) => match[1] as string,
      ),
    );
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(Object.keys(flux)).toContain(name);
  });
});
