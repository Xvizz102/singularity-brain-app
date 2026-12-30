import type { Factory } from './views';
export const pluginsScreen: Factory = (el) => ({ draw() { el.replaceChildren(); } });
