/** Основы слов для поиска: чтобы «отступами» находил «отступ», а «buttons» находил «button». */
export const normalize = (term: string): string => term.toLowerCase().replaceAll('ё', 'е');

// Упрощённый стеммер Портера для русского (snowballstem.org/algorithms/russian/stemmer.html).
const GERUND = /(ив|ивши|ившись|ыв|ывши|ывшись|(?<=[ая])(в|вши|вшись))$/;
const REFLEXIVE = /(ся|сь)$/;
const ADJECTIVE = /(ее|ие|ые|ое|ими|ыми|ей|ий|ый|ой|ем|им|ым|ом|его|ого|ему|ому|их|ых|ую|юю|ая|яя|ою|ею)$/;
const PARTICIPLE = /(ивш|ывш|ующ|(?<=[ая])(ем|нн|вш|ющ|щ))$/;
const VERB = /(ила|ыла|ена|ейте|уйте|ите|или|ыли|ей|уй|ил|ыл|им|ым|ен|ило|ыло|ено|ят|ует|уют|ит|ыт|ены|ить|ыть|ишь|ую|ю|(?<=[ая])(ла|на|ете|йте|ли|й|л|ем|н|ло|но|ет|ют|ны|ть|ешь|нно))$/;
const NOUN = /(а|ев|ов|ие|ье|е|иями|ями|ами|еи|ии|и|ией|ей|ой|ий|й|иям|ям|ием|ем|ам|ом|о|у|ах|иях|ях|ы|ь|ию|ью|ю|ия|ья|я)$/;

function stemRu(word: string): string {
  const vowel = word.search(/[аеиоуыэюя]/);
  if (vowel === -1) return word;
  const head = word.slice(0, vowel + 1);
  let rv = word.slice(vowel + 1);
  const cut = (re: RegExp): boolean => {
    const next = rv.replace(re, '');
    const changed = next !== rv;
    rv = next;
    return changed;
  };
  if (!cut(GERUND)) {
    cut(REFLEXIVE);
    if (cut(ADJECTIVE)) cut(PARTICIPLE);
    else if (!cut(VERB)) cut(NOUN);
  }
  cut(/и$/);
  cut(/(?<=[аеиоуыэюя][^аеиоуыэюя].*)ость?$/);
  if (!cut(/(?<=н)н$/)) cut(/ь$/);
  return head + rv;
}

// Для английского хватает частых окончаний: остальное добирают поиск по началу слова и опечатки.
function stemEn(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith('ed')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export const stem = (word: string): string =>
  /^[а-я]+$/.test(word) ? stemRu(word) : /^[a-z]+$/.test(word) ? stemEn(word) : word;
