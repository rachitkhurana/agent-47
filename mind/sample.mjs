// Invents believable moments she could be in, only from things her camera, mic and clock can tell.
import { readFileSync } from 'node:fs';
import { ACTIONS } from '../src/situation.js';
export const PHRASES = JSON.parse(readFileSync(new URL('./phrases.json', import.meta.url)));
export function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function sample(r, force) {   // force: an event, or what he says
  const forced = !!force;
  const R = (a, b) => a + r() * (b - a), I = (a, b) => Math.floor(R(a, b + 1)), pick = (a) => a[I(0, a.length - 1)], W = (o) => { let x = r() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((x -= o[k]) <= 0) return k; return Object.keys(o)[0]; };
  const hour = r() < 0.12 ? I(0, 5) : I(6, 23), night = hour >= 22 || hour < 6, eve = hour >= 19;
  const light = night ? W({ dark: 4, dim: 4, bright: 2 }) : eve ? W({ dim: 4, bright: 5, dark: 0.5 }) : W({ bright: 8, dim: 1 });
  const here = forced || (light === 'dark' ? r() < 0.5 : r() < 0.74), mins = r() < 0.2 ? R(0, 1) : Math.exp(R(0, 5.7));
  const s = { hour, light, here, close: here && r() < 0.35, mins };
  s.event = here ? W({ arrived: 8, bang: 5, whistle: 7, talking: 5, stopped: 5, wave: 6, thumb: 4, scritch: 6, scritched: 5, point: 8, grab: 4, lunge: 3, lean: 7, smile: 5, blink: 4, tiltHead: 7, say: 26, nothing: 16 }) : W({ left: 8, bang: 4, nothing: 12 });
  if (force) s.event = PHRASES[force] ? 'say' : force;
  if (s.event === 'say') { s.intent = PHRASES[force] ? force : pick(Object.keys(PHRASES)); s.say = pick(PHRASES[s.intent]); }
  if (['scritch', 'lunge', 'lean', 'scritched', 'fingerBeak', 'fingerFeet'].includes(s.event)) s.close = true;
  if (['arrived', 'left'].includes(s.event)) { s.ago = 0; s.was = Math.exp(R(0, 5.7)); s.mins = R(0, 0.9); } else s.ago = s.event === 'nothing' || ['scritch', 'talking', 'fingerBeak', 'fingerFeet'].includes(s.event) ? 0 : r() < 0.72 ? 0 : Math.min(s.mins, I(1, 6));
  if (s.ago < 1) s.ago = 0;
  const fright = ['bang', 'grab', 'lunge'].includes(s.event);
  const tired = night ? I(1, 3) : eve ? I(0, 2) : hour >= 13 && hour < 16 ? I(0, 2) : r() < 0.12 ? I(1, 2) : 0;
  const alone = s.event === 'arrived' ? s.was : here ? 0 : s.mins;
  s.feel = { tired, lonely: alone > 45 ? I(1, 3) : alone > 8 ? I(0, 2) : 0, scared: fright ? (s.ago ? (s.ago > 3 ? I(0, 1) : I(1, 2)) : 3) : r() < 0.05 ? 1 : 0, bored: !s.ago && s.event === 'nothing' && s.mins > 15 ? I(0, 3) : r() < 0.1 ? 1 : 0, loving: fright && !s.ago ? 0 : ['scritch', 'scritched'].includes(s.event) ? I(1, 3) : here && r() < 0.35 ? I(1, 2) : 0 };
  const day = Object.keys(ACTIONS).filter((a) => !['freeze', 'bow', 'nap', 'nibble', 'climb', ...(here ? ['call'] : ['hello']), ...(tired ? [] : ['murmur'])].includes(a));
  s.last = r() < 0.12 ? [] : [...new Set([pick(day), pick(day)])];
  return s;
}
