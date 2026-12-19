// What her mind gets to know, and how it is put into words. Training and the page share this file, so she always reads the same format.
export const ACTIONS = {
  preen: 'tidy her feathers; relaxed', ruffle: 'fluff up and shake; lets go of tension, or resets between activities', stretch: 'stretch a wing and leg; after rest or sitting still', flap: 'flap her wings on the spot; excitement, play, exercise',
  hop: 'move along the perch; restless, excited, wants attention', tilt: 'tilt her head to study something; curiosity', hello: 'bright greeting song to him', call: 'loud contact call for a flock mate who is out of sight',
  warble: 'long soft happy song; content, or singing along', chirp: 'a few short chirps; conversation, answering', murmur: 'quiet sleepy muttering; settling down', freeze: 'go slim, tall and still; frightened',
  bow: 'lower her head to be scratched; trust and affection', nap: 'fluff up and sleep', watch: 'stay put and just look; attentive or unsure',
  nibble: 'softly bite and scratch at his fingers; her own habit', climb: 'step up onto his finger; her own habit',
};
export const MOODS = { calm: 'at ease', curious: 'something is interesting', playful: 'full of energy', sleepy: 'tired', wary: 'frightened or unsure', lonely: 'misses him', affectionate: 'feels close to him' };
export const EVENTS = {
  arrived: 'he came back', left: 'he went out of sight', bang: 'a loud bang', whistle: 'he whistled a tune', talking: 'he is talking', stopped: 'he stopped talking', wave: 'he waved at her', thumb: 'he gave her a thumbs up', scritch: 'he is scratching her head',
  scritched: 'he stopped scratching her head', point: 'he pointed at something', grab: 'his hand moved at her fast', lunge: 'his face came at her fast', lean: 'he leaned in close', smile: 'he smiled at her', blink: 'he blinked slowly at her', tiltHead: 'he tilted his head', say: 'he said', fingerBeak: 'his finger is at her beak', fingerFeet: 'his finger is at her feet', nothing: 'nothing new',
};
const LEVEL = ['', 'a bit ', '', 'very '], span = (m) => (m < 1 ? 'under a minute' : m < 60 ? `${Math.round(m)} min` : `${Math.round(m / 60)} h`);
export function describe(s) {
  const h = s.hour % 12 || 12, f = Object.entries(s.feel).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([k, v]) => LEVEL[v] + k);
  return `${h} ${s.hour < 12 ? 'am' : 'pm'}, ${s.light}. He is ${s.here ? `here${s.close ? ', close' : ''}` : 'away'}, ${span(s.mins)}. ${s.ago ? `${span(s.ago)} ago` : 'Now'}: ${EVENTS[s.event]}${s.say ? ` "${s.say}"` : ''}. She feels ${f.join(', ') || 'fine'}. Last did ${s.last.join(', ') || 'nothing'}.`;
}
// What no budgie would do. The same rules filter the training data and veto a silly choice on the page.
export function banned(s) {
  const b = new Set(), no = (...a) => a.forEach((x) => b.add(x)), only = (...a) => Object.keys(ACTIONS).forEach((x) => a.includes(x) || b.add(x)), f = s.feel, now = !s.ago, fright = ['bang', 'grab', 'lunge'].includes(s.event);
  if (now && fright) only('freeze', 'watch'); else if (f.scared < 2) no('freeze');
  if (f.scared >= 2) no('nap', 'warble', 'bow', 'flap', 'hello', 'murmur', 'preen', 'stretch');
  if (!now || s.event !== 'fingerBeak') no('nibble'); if (!now || s.event !== 'fingerFeet') no('climb'); if (f.scared >= 2) no('nibble', 'climb');
  if (now && s.event === 'scritch') only('bow', 'murmur');
  if (!s.here) no('hello', 'bow'); else no('call');
  const greet = ['arrived', 'wave'].includes(s.event) || s.mins < 2 || ['greeting her', 'calling her name'].includes(s.intent) || (s.event === 'say' && !s.intent);   // live words come without a known meaning
  if (!greet) no('hello');
  if (!['scritch', 'scritched'].includes(s.event) && s.intent !== 'offering a head scratch' && !(s.event === 'say' && !s.intent) && !(s.close && f.loving)) no('bow');   // asks for scratches only when it makes sense
  if (f.tired < 2) no('nap'); if (f.tired < 1) no('murmur'); if (f.tired >= 3) no('flap', 'hop', 'call');
  if (s.light === 'dark') no('call', 'flap', 'hop', 'hello', 'warble');
  if (now && ['arrived', 'wave', 'whistle', 'left'].includes(s.event)) no('nap', 'preen', 'stretch', 'murmur');
  if (now && s.event === 'arrived' && s.mins < 1) no('bow');
  for (const a of s.last) if (!['nap', 'freeze', 'bow', 'watch', 'murmur', 'nibble'].includes(a)) b.add(a);   // not the same trick again
  return b;
}
export function bannedMoods(s) {
  const b = new Set(), f = s.feel, now = !s.ago, fright = ['bang', 'grab', 'lunge'].includes(s.event);
  if (now && fright) for (const m in MOODS) m !== 'wary' && b.add(m);
  if (!f.scared && !fright) b.add('wary'); if (f.scared >= 2) ['calm', 'playful', 'sleepy', 'affectionate'].forEach((m) => b.add(m));
  if (f.tired < 2 && s.event !== 'say') b.add('sleepy'); if (!f.tired) b.add('sleepy'); if (f.tired >= 3) b.add('playful'); if (s.here && !f.lonely) b.add('lonely'); if (!s.here || (!f.loving && !s.close && !['arrived', 'smile', 'blink', 'wave', 'thumb', 'say'].includes(s.event))) b.add('affectionate');
  if (s.intent === 'talking to someone else, not her' && !f.loving) b.add('affectionate');
  return b;
}
