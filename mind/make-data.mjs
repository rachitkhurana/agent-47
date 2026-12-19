// Cleans the teacher's labels and writes train.jsonl / valid.jsonl. node mind/make-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, banned, bannedMoods } from '../src/situation.js';
import { sample, rng } from './sample.mjs';
const dir = new URL('./data/', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const r = rng(5), exam = new Set(read('test.jsonl').map((x) => x.text)), raw = read('raw.jsonl').map((x) => ({ ...x, s: { ...x.s } })), seen = new Set(), keep = [], drop = {};
const why = (x) => { const no = banned(x.s); if (seen.has(x.text)) return 'duplicate'; if (exam.has(x.text)) return 'in exam'; if (describe(x.s) !== x.text) return 'old format'; if (!x.s.here && !['left', 'bang', 'nothing'].includes(x.s.event)) return 'impossible'; if (x.picks.some((p) => no.has(p))) return 'banned action'; if (bannedMoods(x.s).has(x.mood)) return 'banned mood'; return null; };
// Her own ways, told by her human, beat anything the teacher thinks: called, she looks at him curiously; she softly bites fingers; she climbs onto one at her feet.
const NAME = 'calling her name', q = rng(471), own = (s) => {
  const f = s.feel, free = (a) => a.filter((x) => !banned(s).has(x)), mood = f.scared ? 'wary' : f.tired === 3 ? 'sleepy' : f.loving ? 'affectionate' : q() < 0.5 ? 'playful' : 'curious';
  if (s.intent === NAME) return { mood: f.scared ? 'wary' : f.tired === 3 ? 'sleepy' : 'curious', picks: free(['tilt', 'watch', 'chirp']), w: [5, 3, 1] };
  const does = { fingerBeak: 'nibble', fingerFeet: 'climb' }[s.event]; return does && { mood, picks: free(f.scared ? ['watch', 'tilt', does] : [does, 'tilt', 'watch']), w: f.scared ? [3, 2, 1] : [7, 1, 1] };
};
for (const x of raw) { if (['hey agent', 'hi forty seven'].includes(x.s.say)) x.s.intent = NAME; Object.assign(x, own(x.s)); }   // labelled as greetings at first
for (const [kind, n] of [['fingerBeak', 260], ['fingerFeet', 260], [NAME, 320], ['saying good night, time to sleep', 260]]) for (let i = 0; i < n; i++) { const s = sample(q, kind); if (kind.startsWith('saying')) { s.feel.tired = 2 + (q() < 0.6); s.feel.scared = 0; } raw.push({ text: describe(s), s, mood: 'sleepy', picks: ['murmur'], ...own(s) }); }
// The teacher almost never let her sleep. Tired with nothing going on, she first settles, then naps.
const bedtime = (s) => !s.feel.scared && (s.event === 'nothing' || s.ago > 1 || s.intent === 'saying good night, time to sleep') && (s.feel.tired === 3 || (s.feel.tired === 2 && (s.light === 'dark' || s.intent === 'saying good night, time to sleep')));
let slept = 0;
for (const x of raw) if (bedtime(x.s)) { const no = banned(x.s), settled = x.s.last.some((a) => ['murmur', 'ruffle', 'nap'].includes(a)); x.picks = (settled ? ['nap', 'murmur', 'ruffle'] : ['murmur', 'nap', 'ruffle']).filter((a) => !no.has(a)); x.w = settled ? [8, 1, 1] : [3, 2, 1]; x.mood = 'sleepy'; slept++; }
for (const x of raw) { const w = why(x); if (w) drop[w] = (drop[w] || 0) + 1; else { seen.add(x.text); keep.push(x); } }
// Whole moments go to one side or the other, so validation never repeats a training moment.
for (let i = keep.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [keep[i], keep[j]] = [keep[j], keep[i]]; }
const cut = Math.round(keep.length * 0.08), valid = keep.slice(0, cut), train = keep.slice(cut);
// First choice appears three times, second twice, third once: she learns habits with variety, not one fixed answer.
const WEIGHT = [3, 2, 1], row = (x, a) => JSON.stringify({ prompt: x.text, completion: `${x.mood} ${a}` });
// Lively moments are rarer, so they are repeated; otherwise she turns out mostly calm, sleepy and cuddly.
const lift = (x) => (x.w ? 1 : LIFT[x.mood] || 1), LIFT = { playful: 3, curious: 3, lonely: 2 }, lifted = train.flatMap((x) => Array(lift(x)).fill(x));
const rows = lifted.flatMap((x) => x.picks.flatMap((a, i) => Array(x.picks.length === 1 ? 3 : (x.w || WEIGHT)[i]).fill(row(x, a))));
for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
writeFileSync(new URL('set/train.jsonl', dir), rows.join('\n') + '\n'); writeFileSync(new URL('set/valid.jsonl', dir), valid.map((x) => row(x, x.picks[0])).join('\n') + '\n');
writeFileSync(new URL('all.jsonl', dir), keep.map((x) => JSON.stringify(x)).join('\n') + '\n');
const tally = (a) => Object.entries(a.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {})).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} ${Math.round((1000 * v) / a.length) / 10}%`).join(', ');
console.log(`${raw.length} labelled, ${slept} bedtimes corrected, ${keep.length} kept, dropped ${JSON.stringify(drop)}\n${train.length} training moments -> ${rows.length} rows, ${valid.length} validation moments`);
console.log('actions:', tally(rows.map((l) => JSON.parse(l).completion.split(' ')[1]))); console.log('moods:', tally(keep.map((x) => x.mood)), '\n  after balancing:', tally(lifted.map((x) => x.mood))); console.log('events:', tally(keep.map((x) => x.s.intent || x.s.event)));
