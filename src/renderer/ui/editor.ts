import type { Factory } from './views';
export const notesScreen: Factory = (el) => ({ draw() { el.replaceChildren(); } });
