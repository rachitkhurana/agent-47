// The bigger local model labels invented moments. node mind/teach.mjs count|exam out.jsonl [seed]
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { ACTIONS, MOODS, describe, banned, bannedMoods } from '../src/situation.js';
import { sample, rng, PHRASES } from './sample.mjs';
const [count, out, seed = 1] = process.argv.slice(2), r = rng(+seed), names = Object.keys(ACTIONS), moods = Object.keys(MOODS);
const shuffle = (a) => a.map((x) => [r(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const spoken = Object.keys(PHRASES).filter((k) => !['calling her name', 'saying good night, time to sleep'].includes(k));   // those two come from her own habits
const job = (s, text) => { const no = banned(s), nm = bannedMoods(s); return { s, text, a: shuffle(names.filter((x) => !no.has(x))), m: shuffle(moods.filter((x) => !nm.has(x))) }; };
const exam = count === 'exam', held = new Set(existsSync(new URL('./data/test.jsonl', import.meta.url)) ? readFileSync(new URL('./data/test.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l).text) : []);
const seen = new Set(existsSync(out) ? readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).text) : []);
const jobs = exam ? readFileSync(new URL('./data/test.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((q) => ({ ...job(q.s, q.text), q })) : []; while (jobs.length < +count) { const s = sample(r, process.env.SPOKEN && spoken[jobs.length % spoken.length]), text = describe(s); if (seen.has(text) || held.has(text)) continue; seen.add(text); jobs.push(job(s, text)); }
// How budgies usually take each thing; the teacher weighs this against her feelings.
const HINT = {
  arrived: 'a flock mate is back: greeting, wings, movement', left: 'a flock mate vanished: contact call, or watch where he went', bang: 'freeze first', grab: 'freeze first', lunge: 'freeze first', whistle: 'feels playful or curious: she joins in: singing, chirping, moving to it', talking: 'she listens, answers with chirps or chatter', stopped: 'she answers, or goes back to her own business',
  wave: 'greeting, movement or wings', thumb: 'friendly sign: cheerful chirps or a curious look', scritch: 'stays bowed and enjoys it', scritched: 'asks for more, or ruffles and tidies the feathers he touched', point: 'feels curious: tilts her head and looks', lean: 'feels curious or affectionate: curious look, soft sounds; a bow if she feels loving', smile: 'happy chirps or warbling', blink: 'relaxed trust: quiet, soft sounds, tidying', tiltHead: 'feels curious: tilts her head back at him',
  nothing: 'her own business: tidying, stretching, resting; if bored then hopping, flapping, noise; if tired then settling',
  'greeting her': 'greets or chirps back', 'praising her': 'chirps and warbles', 'saying good night, time to sleep': 'if tired she settles and sleeps; if wide awake she just chirps or tidies herself', 'leaving, saying bye': 'watches him, chirps', 'asking her to sing or talk': 'warbles or chirps; mutters if very tired', 'inviting her to play': 'hops or flaps; if very tired she does not join', 'offering a head scratch': 'bows her head', 'offering food': 'excited: hops, chirps, curious look', 'calming her': 'if scared she shakes it off with a ruffle; otherwise relaxed', 'scolding her': 'stops and watches, or turns to tidying', 'calling her name': 'looks, tilts her head, chirps back', 'talking to someone else, not her': 'ignores it and carries on with her own business',
};
const SYSTEM = (j) => `You are an expert in budgie behaviour. You decide what Agent 47, a tame, bold, affectionate female pet budgie, does next. "He" is her owner, whom she loves.
How budgies behave: a fright makes them go slim and still first; a few minutes later they shake it off with a ruffle and then relax. Out of sight of their flock they give contact calls, then settle after a long time. They greet a returning flock mate with song and movement. They sing along with whistling and talking. Relaxed birds preen, stretch and warble; bored birds hop, flap and make noise. Tired birds mutter, fluff up and sleep, and stay quiet in the dark. They bow the head when they want scratching. They answer speech and recognise tone. They ignore talk that is not meant for them. They do not repeat the same thing twice in a row. New or odd things (pointing, a head tilt, unusual words) make them curious: they tilt the head and look. Play words and whistles make them hop, flap and sing. Praise gets chirps and warbling. Scolding makes them stop and watch. She has a mind of her own: she is not always affectionate, and bowing for scratches is only for when he is close and offering, or just stopped. Hello is only for greeting. With nothing new happening she minds her own business. Alone for hours, she mostly keeps herself busy and calls now and then.
Moods:\n${j.m.map((m) => `- ${m}: ${MOODS[m]}`).join('\n')}
Actions:\n${j.a.map((a) => `- ${a}: ${ACTIONS[a]}`).join('\n')}
Give a short reason (under 12 words), her mood, then her three most natural next actions, best first, all different.`;
async function one(j) {
  const item = { enum: j.a }, body = { model: 'qwen3.5:9b', stream: false, think: false, keep_alive: '10m', options: { temperature: 0.3, num_predict: 120, num_ctx: 2048, seed: +seed },
    format: { type: 'object', properties: { why: { type: 'string', maxLength: 110 }, mood: { enum: j.m }, first: item, second: item, third: item }, required: ['why', 'mood', 'first', 'second', 'third'] },
    messages: [{ role: 'system', content: SYSTEM(j) }, { role: 'user', content: j.text + (j.s.intent ? `\n(What he said means: ${j.s.intent}.)` : '') + `\n(Usual response${j.s.ago ? ', though this was a while ago so she may have moved on' : ''}: ${HINT[j.s.intent || j.s.event]}.)` }] };
  const q = await (await fetch(`http://${process.env.TEACHER || '127.0.0.1:11434'}/api/chat`, { method: 'POST', body: JSON.stringify(body) })).json(); if (q.error) throw Error(q.error);
  const a = JSON.parse(q.message.content), picks = [...new Set([a.first, a.second, a.third])];
  appendFileSync(out, JSON.stringify({ text: j.text, mood: a.mood, picks, why: a.why, s: j.s }) + '\n');
  if (exam) { score.good += j.q.good.includes(picks[0]); score.bad += j.q.bad.includes(picks[0]); score.anyBad += picks.some((x) => j.q.bad.includes(x)); score.mood += j.q.mood.includes(a.mood); if (!j.q.good.includes(picks[0])) console.log('miss', j.text, '=>', a.mood, picks); }
}
const score = { good: 0, bad: 0, anyBad: 0, mood: 0 }, t = performance.now(); let n = 0, failed = 0;
await Promise.all(Array.from({ length: +process.env.PARALLEL || 4 }, async () => { while (jobs.length) { const j = jobs.pop(); try { await one(j); } catch (e) { if (++failed > 20) throw e; } if (++n % 250 === 0) console.log(n, ((performance.now() - t) / 1000 / n).toFixed(2) + 's each'); } }));
console.log('done', n, 'failed', failed, ((performance.now() - t) / 1000 / n).toFixed(2) + 's each');
if (exam) console.log('teacher on the exam, out of', n, score);
