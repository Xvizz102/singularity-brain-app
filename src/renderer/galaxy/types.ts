import type { Graph as BaseGraph } from '../../shared/types';

/** Раздел скилла: спутник его звезды. */
export type Section = { id: string; title: string };
type Node = Omit<BaseGraph['nodes'][number], 'kind'> & { kind?: string; sections?: Section[] };
/**
 * Ветка, скилл, раздел. Раздел приходит узлом с id 'скилл#раздел' или списком sections у скилла: сцена сама делает его спутником.
 * Граф без разделов тоже подходит.
 */
export type Graph = Omit<BaseGraph, 'nodes'> & { nodes: Node[] };

/** Отступы в пикселях, занятые панелями поверх сцены. */
export type Insets = { left: number; right: number; top: number; bottom: number };

/**
 * orbit: вращение вокруг дыры или выбранной заметки. free: полёт на WASD.
 * follow: держит выбранную заметку, без выбора летит за чтением агента. cinema: медленный облёт до первого действия.
 */
export type CameraMode = 'orbit' | 'free' | 'follow' | 'cinema';

/** Форма галактики. Названия для меню лежат в SHAPES. */
export type Shape = 'spiral' | 'barred' | 'elliptical' | 'ring' | 'irregular' | 'clusters';
/** Что стоит в центре. Названия для меню лежат в CENTERS. */
export type Center = 'hole' | 'quasar' | 'pulsar' | 'magnetar' | 'white' | 'giant';

export type Look = { shape: Shape; center: Center };
/** Работающий агент: в сцене это корабль. parentId указывает, от кого он отделился. */
export type SceneAgent = { id: string; parentId?: string; title: string; color?: string; state: 'working' | 'needs_you' | 'done' };

export type GalaxyEvents = {
  select(id: string | null): void;
  /** Режим сменила сама сцена. На setCameraMode не приходит. */
  camera?(mode: CameraMode): void;
  /** Клик по кораблю агента. */
  agent?(id: string): void;
  /** Клик по спутнику: раздел скилла. Перед ним приходит select, если скилл ещё не выбран. */
  section?(skillId: string, sectionId: string): void;
};

export type Quality = 'high' | 'medium' | 'lite';

/** Всё необязательно: без options сцена сама подбирает режим. */
export type GalaxyOptions = {
  /** 'auto' начинает с подходящего уровня и снижает его, если кадры не успевают. */
  quality?: Quality | 'auto';
  /** По умолчанию берётся из prefers-reduced-motion. */
  reducedMotion?: boolean;
  insets?: Insets;
  cameraMode?: CameraMode;
  /** Чувствительность вращения, зума и полёта, 1 по умолчанию. */
  cameraSpeed?: number;
  /** Пролёт при запуске, по умолчанию включён. Любое действие его пропускает. */
  intro?: boolean;
  /** По умолчанию spiral. */
  shape?: Shape;
  /** По умолчанию hole. */
  center?: Center;
  /** Подпись количества под названием категории. */
  formatCount?: (n: number) => string;
};

export type GalaxyStats = { fps: number; quality: Quality; nodes: number; renderer: string };

export type GalaxyHandle = {
  /** Перелёт к заметке или категории. id центра возвращает общий вид. on.select не вызывается. */
  focus(id: string): void;
  /** Подсветить заметки и приглушить остальные. Пустой массив снимает подсветку. */
  highlight(ids: string[]): void;
  /** То же, что наведение мышью: без on.select и без движения камеры. */
  hover(id: string | null): void;
  /** Агент только что прочитал заметки: разовый световой след от дыры. */
  read(ids: string[]): void;
  setCameraMode(mode: CameraMode): void;
  getCameraMode(): CameraMode;
  setCameraSpeed(k: number): void;
  /** Меняет форму и центр на ходу, можно передать одно поле. Выбор и подсветка сохраняются, неизвестное значение пропускается. */
  setLook(look: Partial<Look>): void;
  getLook(): Look;
  /**
   * Полный список агентов: новый отделяется от родителя или вылетает из центра, пропавший гаснет. Пустой список убирает корабли.
   * needs_you поднимает огонёк к камере, и он ждёт, пока состояние не сменится. Клик по нему это on.agent.
   */
  setAgents(agents: SceneAgent[]): void;
  /**
   * Агент что-то спросил. to: id другого агента, id скилла или 'скилл#раздел', null значит человека.
   * Огонёк летит к адресату и возвращается с ответом. Повторы и избыток сцена склеивает сама.
   */
  signal(from: string, to: string | null): void;
  /** Корабль по очереди облетает скиллы, на каждом вспышка. Длинную очередь сцена сжимает. Можно 'скилл#раздел'. */
  agentRead(id: string, noteIds: string[]): void;
  /** Камера держит корабль, null отпускает. */
  focusAgent(id: string | null): void;
  setGraph(g: Graph): void;
  /** Видимая часть окна: в неё вписывается общий вид и в её середину летит камера. */
  setInsets(insets: Insets): void;
  dispose(): void;
  /** Снять выбор и вернуть общий вид. */
  reset(): void;
  stats(): GalaxyStats;
};
