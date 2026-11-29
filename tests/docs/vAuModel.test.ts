import { describe, expect, it } from '@jest/globals';
import type { DirectiveBinding } from 'vue';
import { type AuModelBinding, vAuModel } from '../../apps/docs/src/aurora/vAuModel';

/** A stand-in for an Aurora control: an event target with a reflected property. */
class FakeControl extends EventTarget {
  value: unknown = '';
  checked: unknown = false;
}

function bind(
  value: AuModelBinding,
  arg?: string,
  modifiers: Record<string, boolean> = {},
): DirectiveBinding<AuModelBinding> {
  return { value, oldValue: null, arg, modifiers, instance: null, dir: vAuModel } as DirectiveBinding<AuModelBinding>;
}

const asElement = (control: FakeControl) => control as unknown as HTMLElement;
// Vue calls the hooks with more arguments; the directive reads only these two.
const hook = (name: 'mounted' | 'updated' | 'beforeUnmount') =>
  vAuModel[name] as unknown as (...args: unknown[]) => void;

describe('Given vAuModel on an au-input', () => {
  it('writes the model to the value property and reads it back on input', () => {
    const control = new FakeControl();
    let model = 'start';
    const binding = () => bind([model, (next) => (model = String(next))]);

    hook('mounted')(asElement(control), binding());
    expect(control.value).toBe('start');

    control.value = '42';
    control.dispatchEvent(new Event('input'));
    expect(model).toBe('42');

    model = 'changed elsewhere';
    hook('updated')(asElement(control), binding());
    expect(control.value).toBe('changed elsewhere');
  });

  it('ignores change events unless asked for', () => {
    const control = new FakeControl();
    let model = '';
    hook('mounted')(asElement(control), bind([model, (next) => (model = String(next))]));
    control.value = 'x';
    control.dispatchEvent(new Event('change'));
    expect(model).toBe('');
  });

  it('listens to change when the .change modifier is set', () => {
    const control = new FakeControl();
    let model = '';
    hook('mounted')(asElement(control), bind([model, (next) => (model = String(next))], undefined, { change: true }));
    control.value = 'b';
    control.dispatchEvent(new Event('change'));
    expect(model).toBe('b');
  });
});

describe('Given vAuModel:checked on an au-switch', () => {
  it('binds the checked property and listens to change', () => {
    const control = new FakeControl();
    let on = false;
    const binding = () => bind([on, (next) => (on = Boolean(next))], 'checked');

    hook('mounted')(asElement(control), binding());
    expect(control.checked).toBe(false);

    control.checked = true;
    control.dispatchEvent(new Event('change'));
    expect(on).toBe(true);

    on = false;
    hook('updated')(asElement(control), binding());
    expect(control.checked).toBe(false);
  });
});

describe('Given an unmounted element', () => {
  it('stops listening', () => {
    const control = new FakeControl();
    let model = '';
    hook('mounted')(asElement(control), bind([model, (next) => (model = String(next))]));
    hook('beforeUnmount')(asElement(control));
    control.value = 'late';
    control.dispatchEvent(new Event('input'));
    expect(model).toBe('');
  });
});
