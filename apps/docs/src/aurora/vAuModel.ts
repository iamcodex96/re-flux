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
  /** The model value the element should show; written once an element that is not defined yet is upgraded. */
  latest: unknown;
  property: string;
  eventName: string;
  update: (next: unknown) => void;
  listener: () => void;
}

const states = new WeakMap<HTMLElement, AuModelState>();

/**
 * Writes the model to the element's property. A custom element that is not defined yet must not get an own
 * property (it would shadow the accessor of the class that defines it later), so the write waits for the definition.
 */
function write(element: HTMLElement, state: AuModelState): void {
  const name = element.localName;
  if (typeof customElements !== 'undefined' && typeof name === 'string' && name.includes('-') && !customElements.get(name)) {
    void customElements.whenDefined(name).then(() => {
      if (states.get(element) === state) (element as AuModelHost)[state.property] = state.latest;
    });
    return;
  }
  (element as AuModelHost)[state.property] = state.latest;
}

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
    const state: AuModelState = { latest: current, property, eventName, update, listener };
    states.set(element, state);
    write(element, state);
    element.addEventListener(eventName, listener);
  },
  updated(element, binding) {
    const state = states.get(element);
    if (!state) return;
    const { update, current } = parse(binding);
    state.update = update;
    state.latest = current;
    write(element, state);
  },
  beforeUnmount(element) {
    const state = states.get(element);
    if (!state) return;
    element.removeEventListener(state.eventName, state.listener);
    states.delete(element);
  },
};
