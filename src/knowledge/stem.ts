/** Основы английских слов для поиска: «buttons» находит «button». Остальное добирают поиск по началу слова и опечатки. */
export function stem(term: string): string {
  const word = term.toLowerCase();
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith('ed')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

const STOP = new Set('a an and are as at be by can do for from has have how i in into is it its me my new need of on or our should so some that the their them this to us want we what when where which who why will with you your make build create write design add fix'.split(' '));

/** null: слово не несёт смысла для выбора скилла. */
export const term = (word: string): string | null => (word.length < 2 || STOP.has(word.toLowerCase()) ? null : stem(word));
