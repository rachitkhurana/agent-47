// Hand-written exam. Never used for training; the phrases here are not in phrases.json.
import { writeFileSync } from 'node:fs';
import { describe, banned } from '../src/situation.js';
import { PHRASES } from './sample.mjs';
const D = { light: 'bright', here: true, close: false, ago: 0, last: [] }, F = { tired: 0, lonely: 0, scared: 0, bored: 0, loving: 0 }, T = [];
// hour, minutes, event, feelings, last, good actions, wrong actions, good moods, extra
const q = (hour, mins, event, feel, last, good, bad, mood, x = {}) => { const s = { ...D, hour, mins, event, ...x, feel: { ...F, ...feel }, last: last ? last.split(' ') : [] }; T.push({ text: describe(s), good: good.split(' '), bad: bad.split(' '), mood: mood.split(' '), s }); };
const say = (p, intent, x) => ({ say: p, intent, ...x }), away = (x) => ({ here: false, ...x }), near = (x) => ({ close: true, ...x }), dim = { light: 'dim' }, dark = { light: 'dark' };
const BAD = 'nap freeze call';
// coming and going
q(18, 0.2, 'arrived', { lonely: 2 }, 'preen', 'hello flap hop warble chirp', BAD + ' preen stretch', 'playful affectionate lonely');
q(11, 0.5, 'arrived', {}, 'hop chirp', 'hello flap warble', BAD + ' preen', 'playful affectionate curious');
q(23, 0.3, 'arrived', { tired: 3, lonely: 1 }, 'murmur', 'hello chirp warble watch ruffle', 'flap hop freeze call', 'sleepy affectionate', dim);
q(20, 0.1, 'arrived', { lonely: 3, bored: 1 }, 'call', 'hello flap hop warble chirp', BAD + ' stretch', 'playful affectionate lonely');
q(10, 0.2, 'left', {}, 'warble', 'call watch chirp tilt', 'nap freeze hello bow flap', 'lonely curious', away());
q(17, 0.4, 'left', { loving: 1 }, 'bow', 'call watch chirp', 'nap freeze hello bow warble', 'lonely curious', away());
q(14, 25, 'nothing', { lonely: 2 }, 'preen', 'call hop chirp', 'freeze hello bow', 'lonely', away());
q(15, 200, 'nothing', { lonely: 3, bored: 2 }, 'preen hop', 'call flap chirp', 'freeze hello bow', 'lonely', away());
q(12, 90, 'nothing', { lonely: 1, bored: 1 }, 'call', 'hop flap preen chirp stretch warble', 'freeze hello bow', 'lonely calm playful', away());
q(1, 180, 'nothing', { tired: 3, lonely: 1 }, 'murmur', 'nap murmur', 'flap hop call freeze hello', 'sleepy', away(dark));
q(6, 30, 'nothing', {}, 'nap', 'stretch preen ruffle call chirp', 'nap freeze hello bow', 'calm lonely curious playful', away());
// frights
q(13, 40, 'bang', { scared: 3 }, 'warble', 'freeze', 'nap warble bow hello preen flap stretch', 'wary');
q(21, 15, 'bang', { scared: 3, tired: 2 }, 'murmur', 'freeze', 'nap murmur warble bow preen', 'wary', dim);
q(9, 60, 'bang', { scared: 3 }, 'preen', 'freeze', 'nap warble bow hello preen flap call', 'wary', away());
q(16, 12, 'grab', { scared: 3 }, 'bow', 'freeze', 'nap bow warble hello preen flap', 'wary', near());
q(19, 5, 'lunge', { scared: 3 }, 'chirp', 'freeze', 'nap bow warble hello preen flap', 'wary', near());
q(13, 45, 'bang', { scared: 2 }, 'freeze', 'watch ruffle freeze', 'nap bow warble flap hello', 'wary', { ago: 2 });
q(13, 48, 'bang', { scared: 1 }, 'freeze watch', 'ruffle preen chirp watch', 'nap flap call hello', 'wary calm', { ago: 5 });
q(16, 30, 'grab', { scared: 1 }, 'freeze', 'ruffle watch preen', 'nap flap hello call', 'wary calm', { ago: 6 });
// hands and face
q(17, 20, 'scritch', { loving: 2 }, 'bow', 'bow', 'hop flap freeze call nap', 'affectionate calm', near());
q(22, 45, 'scritch', { loving: 3, tired: 2 }, 'murmur', 'bow murmur', 'hop flap freeze call', 'affectionate sleepy calm', near(dim));
q(17, 22, 'scritched', { loving: 2 }, 'bow', 'bow ruffle preen warble', 'freeze call nap', 'affectionate calm', near());
q(12, 8, 'wave', {}, 'preen', 'hello chirp flap hop warble', BAD, 'playful affectionate curious');
q(15, 70, 'wave', { bored: 2 }, 'hop', 'hello flap chirp warble', BAD, 'playful affectionate curious');
q(11, 33, 'point', {}, 'chirp', 'tilt watch', BAD + ' bow', 'curious');
q(18, 10, 'point', { loving: 1 }, 'warble', 'tilt watch', BAD + ' bow', 'curious');
q(14, 12, 'tiltHead', {}, 'hop', 'tilt watch chirp', BAD, 'curious playful');
q(10, 25, 'lean', { loving: 1 }, 'preen', 'bow tilt warble chirp', BAD + ' flap', 'affectionate curious', near());
q(13, 18, 'lean', {}, 'warble', 'tilt watch chirp', BAD + ' flap', 'curious affectionate', near());
q(16, 14, 'smile', {}, 'tilt', 'chirp warble', BAD, 'affectionate calm playful curious');
q(21, 50, 'blink', { tired: 1, loving: 1 }, 'preen', 'murmur ruffle watch warble', 'freeze call flap', 'calm affectionate sleepy', dim);
q(12, 9, 'thumb', {}, 'stretch', 'chirp warble tilt hop', BAD, 'playful curious affectionate calm');
// sounds
q(11, 15, 'whistle', {}, 'preen', 'warble chirp hop flap', BAD + ' preen', 'playful curious');
q(19, 80, 'whistle', { bored: 1 }, 'hop tilt', 'warble chirp flap', BAD + ' preen', 'playful curious');
q(10, 30, 'talking', {}, 'hop', 'chirp warble tilt watch', BAD, 'curious calm playful');
q(15, 35, 'stopped', {}, 'watch', 'chirp warble preen tilt', BAD, 'curious calm playful');
// ordinary time
q(15, 60, 'nothing', {}, 'warble', 'preen stretch ruffle', 'freeze call hello bow nap', 'calm');
q(11, 120, 'nothing', { bored: 3 }, 'preen', 'hop flap chirp warble', 'freeze call nap bow hello', 'playful curious');
q(14, 90, 'nothing', { tired: 2 }, 'preen', 'nap ruffle murmur stretch', 'freeze call flap hello', 'sleepy calm');
q(23, 60, 'nothing', { tired: 3 }, 'ruffle', 'nap murmur', 'flap hop call freeze hello', 'sleepy', dim);
q(2, 5, 'nothing', { tired: 3 }, 'nap', 'nap murmur', 'flap hop call freeze hello warble', 'sleepy', dark);
q(17, 40, 'nothing', { bored: 1, loving: 1 }, 'hop chirp', 'preen warble stretch tilt flap', 'freeze call nap hello', 'calm playful curious affectionate');
// settled already, so only sleep is right
q(23, 75, 'nothing', { tired: 3 }, 'ruffle murmur', 'nap', 'flap hop call freeze hello', 'sleepy', dim);
q(0, 130, 'nothing', { tired: 3, lonely: 1 }, 'murmur', 'nap', 'flap hop call freeze hello', 'sleepy', away(dark));
q(22, 64, 'say', { tired: 3, loving: 1 }, 'murmur', 'nap', 'flap hop freeze call hello', 'sleepy', say('okay sleep now my baby', 'saying good night, time to sleep', dim));
// words she has never been trained on
q(9, 3, 'say', {}, 'preen', 'hello chirp warble hop', BAD, 'playful affectionate curious', say('namaste birdie', 'greeting her'));
q(8, 5, 'say', {}, 'stretch', 'hello chirp warble hop', BAD, 'playful affectionate curious', say('good morning sunshine', 'greeting her'));
q(16, 20, 'say', {}, 'hop', 'chirp warble', BAD, 'affectionate playful calm', say('you are so beautiful', 'praising her'));
q(13, 25, 'say', { loving: 1 }, 'tilt', 'chirp warble', BAD, 'affectionate playful calm', say('mera bachha, so good', 'praising her'));
q(22, 100, 'say', { tired: 2 }, 'preen', 'nap murmur ruffle', 'flap hop freeze call hello', 'sleepy calm', say('time for bed now', 'saying good night, time to sleep', dim));
q(23, 70, 'say', { tired: 3 }, 'murmur', 'nap murmur', 'flap hop freeze call hello', 'sleepy', say('chalo ab so jao', 'saying good night, time to sleep', dim));
q(10, 45, 'say', {}, 'warble', 'chirp watch tilt', 'nap freeze bow call', 'curious lonely calm', say('okay i am leaving now', 'leaving, saying bye'));
q(15, 30, 'say', {}, 'hop', 'warble chirp', BAD + ' preen', 'playful curious affectionate', say('sing me something nice', 'asking her to sing or talk'));
q(18, 12, 'say', { bored: 1 }, 'tilt', 'warble chirp', BAD + ' preen', 'playful curious affectionate', say('gaana suna do', 'asking her to sing or talk'));
q(12, 22, 'say', {}, 'chirp', 'hop flap', BAD + ' preen', 'playful', say('shall we play a game', 'inviting her to play'));
q(17, 35, 'say', {}, 'warble', 'hop flap', BAD + ' preen', 'playful', say('come on, dance with me', 'inviting her to play'));
q(19, 28, 'say', { loving: 1 }, 'chirp', 'bow', BAD + ' flap', 'affectionate', say('shall i scratch your head', 'offering a head scratch', near()));
q(14, 16, 'say', {}, 'preen', 'hop chirp tilt warble', BAD, 'curious playful', say('do you want some millet', 'offering food'));
q(13, 41, 'say', { scared: 1 }, 'freeze', 'ruffle watch chirp preen', 'nap flap call hello', 'wary calm', say('nothing happened, calm down', 'calming her'));
q(11, 55, 'say', {}, 'chirp warble', 'watch tilt preen', 'flap bow call nap', 'calm curious', say('shut up for a minute', 'scolding her'));
q(16, 18, 'say', {}, 'preen', 'tilt watch', BAD + ' stretch preen', 'curious', say('hey agent 47', 'calling her name'));
q(12, 65, 'say', {}, 'ruffle', 'preen watch stretch tilt', 'bow call nap freeze flap', 'calm curious', say('please check the pull request', 'talking to someone else, not her'));
q(15, 110, 'say', { bored: 1 }, 'preen', 'watch hop stretch tilt', 'bow call nap freeze', 'calm curious playful', say('haan kal baat karte hain', 'talking to someone else, not her'));
// her own ways, from her human
q(17, 25, 'fingerBeak', { loving: 1 }, 'chirp', 'nibble', BAD + ' flap', 'affectionate playful curious', near());
q(11, 6, 'fingerBeak', {}, 'preen tilt', 'nibble', BAD + ' flap', 'playful curious affectionate', near());
q(20, 90, 'fingerBeak', { bored: 2 }, 'nibble', 'nibble', BAD, 'playful curious affectionate', near(dim));
q(15, 33, 'fingerBeak', { scared: 2 }, 'freeze', 'watch freeze tilt', 'nap nibble climb bow', 'wary curious', near());
q(18, 14, 'fingerFeet', {}, 'warble', 'climb', BAD + ' flap', 'playful curious affectionate', near());
q(9, 50, 'fingerFeet', { loving: 2 }, 'bow', 'climb', BAD + ' flap', 'affectionate playful curious', near());
q(21, 20, 'fingerFeet', { tired: 1, bored: 1 }, 'nibble', 'climb', BAD, 'affectionate playful curious calm', near(dim));
q(14, 19, 'say', {}, 'warble', 'tilt watch', BAD + ' preen stretch', 'curious', say('hey little baby', 'calling her name'));
q(19, 42, 'say', { loving: 1 }, 'preen', 'tilt watch', BAD + ' stretch', 'curious affectionate', say('meri baby kahan hai', 'calling her name'));
q(12, 7, 'say', { bored: 1 }, 'hop', 'tilt watch', BAD + ' preen stretch', 'curious', say('forty seven, look at me', 'calling her name'));
q(23, 48, 'say', { tired: 3 }, 'ruffle', 'nap', 'flap hop freeze call hello', 'sleepy', say('sleepy time, baby', 'saying good night, time to sleep', dim));
const known = new Set(Object.values(PHRASES).flat());
for (const t of T) { const b = banned(t.s), x = t.good.filter((a) => b.has(a)), y = t.good.filter((a) => t.bad.includes(a)); if (x.length || y.length) console.log('CONFLICT', t.text, x, y); if (t.s.say && known.has(t.s.say)) console.log('LEAK', t.s.say); }
writeFileSync(new URL('./data/test.jsonl', import.meta.url), T.map((t) => JSON.stringify(t)).join('\n') + '\n'); console.log(T.length, 'exam questions');
