import type { GalaxyEvents, GalaxyHandle, Graph, Insets, Look } from './types';

/** Список вместо сцены, когда 3D недоступно: база остаётся рабочей. Интерфейс тот же, что у mountGalaxy. */
export function mountList(el: HTMLElement, graph: Graph, on: GalaxyEvents, insets: Insets): GalaxyHandle {
  const root = document.createElement('div');
  root.className = 'flat';
  el.append(root);
  const items = new Map<string, HTMLButtonElement>();
  let count = 0;
  // Выбор помнится, хотя рисовать нечего: меню показывает его честно.
  let look: Look = { shape: 'spiral', center: 'hole' };

  const setGraph = (g: Graph) => {
    items.clear();
    count = g.nodes.length;
    root.replaceChildren(...g.categories.map((category) => {
      const group = document.createElement('details');
      const title = document.createElement('summary');
      title.textContent = `${category.title}, ${category.count}`;
      title.style.setProperty('--dot', category.color);
      group.append(title, ...g.nodes.filter((n) => n.category === category.id).map((node) => {
        const button = document.createElement('button');
        button.textContent = node.title;
        button.addEventListener('click', () => { mark([node.id], 'focused'); on.select(node.id); });
        items.set(node.id, button);
        return button;
      }));
      return group;
    }));
  };
  const mark = (ids: string[], name: string) => {
    for (const [id, item] of items) {
      const hit = ids.includes(id);
      item.classList.toggle(name, hit);
      if (hit) (item.parentElement as HTMLDetailsElement).open = true;
    }
  };
  const setInsets = (i: Insets) => { root.style.inset = `${Math.max(i.top, 64)}px ${i.right}px 0 ${i.left}px`; };
  setGraph(graph);
  setInsets(insets);
  return {
    focus: (id) => { mark([id], 'focused'); items.get(id)?.scrollIntoView({ block: 'nearest' }); },
    highlight: (ids) => mark(ids, 'lit'),
    hover: () => {},
    read: () => {},
    setCameraMode: () => {},
    getCameraMode: () => 'orbit',
    setCameraSpeed: () => {},
    setLook: (next) => { look = { ...look, ...next }; },
    getLook: () => look,
    setAgents: () => {},
    signal: () => {},
    agentRead: () => {},
    focusAgent: () => {},
    setGraph,
    setInsets,
    dispose: () => root.remove(),
    reset: () => mark([], 'focused'),
    stats: () => ({ fps: 0, quality: 'lite', nodes: count, renderer: 'нет' }),
  };
}
