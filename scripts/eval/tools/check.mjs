// stdin: черновик, строка ---FACTS---, затем «+ фраза» (должна быть) и «- фраза» (не должна), строка «limit N».
let input = '';
for await (const chunk of process.stdin) input += chunk;
const [draft, facts = ''] = input.split(/^---FACTS---\s*$/m);
const count = (text) => (text.match(/[\p{L}\p{N}]+(?:['’.,:\-][\p{L}\p{N}]+)*/gu) ?? []).length;
const flat = (text) => text.toLowerCase().replace(/[*_#`>]/g, '').replace(/\s+/g, ' ');
const limit = /^limit\s+(\d+)/im.exec(facts)?.[1];
const blocks = draft.trim().split(/\n\s*\n/);
console.log(`words total: ${count(draft)}${limit ? ` (limit ${limit}${count(draft) > +limit ? `, OVER by ${count(draft) - limit}` : ', ok'})` : ''}`);
console.log(blocks.map((b, i) => `block ${i + 1} «${b.trim().slice(0, 30)}…»: ${count(b)}`).join('\n'));
const text = flat(draft);
for (const line of facts.split('\n').map((l) => l.trim())) {
  if (line.startsWith('+ ') && !text.includes(flat(line.slice(2)))) console.log(`MISSING: ${line.slice(2)}`);
  if (line.startsWith('- ') && text.includes(flat(line.slice(2)))) console.log(`MUST NOT BE THERE: ${line.slice(2)}`);
}
