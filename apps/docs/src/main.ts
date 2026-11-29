import { createApp } from 'vue';
import { createPinia } from 'pinia';
import '@re-code/aurora/styles.css';
import App from './App.vue';
import { router } from './router';
import { registerShell } from './aurora/register-shell';
import { restoreMotionOverride } from './motion/pageMotion';
import './styles/main.scss';

// Before anything mounts, so a stored Pause motion choice is in place before any scene starts.
restoreMotionOverride();

const app = createApp(App);
app.use(createPinia()).use(router).mount('#app');

// After mount, so Aurora's auto-defined elements never upgrade before Vue renders.
void registerShell();

// DESIGN-014: route transitions load shortly after first paint and stay out of the entry.
const loadRouteTransitions = (): void => void import('./motion/routeTransitions').then((module) => module.installRouteTransitions(router));
window.setTimeout(loadRouteTransitions, 1500);
