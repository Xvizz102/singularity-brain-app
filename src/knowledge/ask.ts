import { stem } from './stem';

/** Фраза, которой заказчик просит работу; всё остальное в длинном заказе материал. */
const CUE = /\b(write|make|create|build|draft|design|plan|prepare|produce|implement|turn|send|state how|give me|i need|we need|can you|could you|please|you are the coordinator)\b/i;
const MAX_SENTENCES = 3;

export const words = (text: string): string[] => (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).map(stem);

/** До трёх фраз с просьбой, по порядку; без них первая фраза задачи. */
export function askSentences(task: string): string[] {
  const sentences = task.split(/(?<=[.!?:])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  // Цитата чужих слов («Sales: 'Please call it...'») просьбой не считается.
  const own = sentences.filter((s) => !/^['"‘“]|^[\w ()'-]{2,40}:\s*['"‘“]/.test(s));
  const asked = own.filter((s) => CUE.test(s)).slice(0, MAX_SENTENCES);
  return (asked.length ? asked : sentences.slice(0, 1)).map((s) => s.slice(0, 300));
}

/**
 * Насколько фразы просьбы называют то, что скилл сдаёт. Фраза из outputs найдена, когда все её слова
 * стоят в одном предложении по порядку с не более чем двумя чужими между соседними. Длинное название
 * и ранняя фраза весят больше.
 */
export function outputScore(outputs: string[], ask: string[]): { score: number; hits: string[] } {
  let score = 0;
  const hits: string[] = [];
  const sentences = ask.map(words);
  for (const phrase of outputs) {
    const wanted = words(phrase);
    const at = wanted.length ? sentences.findIndex((s) => contains(s, wanted)) : -1;
    if (at < 0) continue;
    score = Math.max(score, wanted.length + (MAX_SENTENCES - at) * 2);
    hits.push(phrase);
  }
  return { score: score && score + (hits.length - 1) * 0.5, hits };
}

function contains(sentence: string[], wanted: string[]): boolean {
  return sentence.some((word, start) => {
    if (word !== wanted[0]) return false;
    let at = start;
    return wanted.slice(1).every((next) => {
      const found = sentence.slice(at + 1, at + 4).indexOf(next);
      at += found + 1;
      return found >= 0;
    });
  });
}
