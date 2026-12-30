import type { Factory } from './views';
export const skillsScreen: Factory = (el) => ({ draw() { el.replaceChildren(); } });
