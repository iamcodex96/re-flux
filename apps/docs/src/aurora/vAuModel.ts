import type { DirectiveBinding, ObjectDirective } from 'vue';

/**
 * `v-model` does not work on custom elements, so Aurora's form controls get one small directive.
 *
 * Usage in a template (`count` is a `ref` declared in `<script setup>`):
 *
 *   <au-input v-au-model="[query, (next) => (query = next)]" />
 *   <au-switch v-au-model:checked="[enabled, (next) => (enabled = next)]" />
 *
 * The value is a `[current, update]` pair: Vue cannot assign to a directive's value, so the update
 * function is passed explicitly. The directive writes the current value to the element as a DOM
 * **property** (never an attribute) and reads it back from the element when the event fires.
 *
 * - Argument: the property to bind, `value` by default (`checked` for switches and checkboxes).
 * - Event: `change` when the argument is `checked`, otherwise `input`; the `.change` modifier forces
 *   `change` (radio groups and selects).
 *
 * This is glue, not a wrapper component: there is no `defineComponent` anywhere in `src/aurora`.
 */
export type AuModelBinding<T = unknown> = readonly [current: T, update: (next: T) => void];

type AuModelHost = HTMLElement & Record<string, unknown>;

interface AuModelState {
  property: string;
  eventName: string;
  update: (next: unknown) => void;
  listener: () => void;
}

const states = new WeakMap<HTMLElement, AuModelState>();

function parse(binding: DirectiveBinding<AuModelBinding>): Pick<AuModelState, 'property' | 'eventName' | 'update'> & {
  current: unknown;
} {
  const property = binding.arg ?? 'value';
  const eventName = binding.modifiers.change || property === 'checked' ? 'change' : 'input';
  const [current, update] = binding.value;
  return { property, eventName, update: update as (next: unknown) => void, current };
}

export const vAuModel: ObjectDirective<HTMLElement, AuModelBinding> = {
  mounted(element, binding) {
    const { property, eventName, update, current } = parse(binding);
    const host = element as AuModelHost;
    const listener = () => {
      states.get(element)?.update(host[property]);
    };
    states.set(element, { property, eventName, update, listener });
    host[property] = current;
    element.addEventListener(eventName, listener);
  },
  updated(element, binding) {
    const state = states.get(element);
    if (!state) return;
    const { update, current } = parse(binding);
    state.update = update;
    const host = element as AuModelHost;
    if (host[state.property] !== current) host[state.property] = current;
  },
  beforeUnmount(element) {
    const state = states.get(element);
    if (!state) return;
    element.removeEventListener(state.eventName, state.listener);
    states.delete(element);
  },
};
