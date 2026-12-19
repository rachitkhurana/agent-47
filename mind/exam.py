# Sits the model down for the hand-written exam. mind/.venv/bin/python mind/exam.py model [adapter]
import json, subprocess, sys, pathlib
from brain import Brain
here = pathlib.Path(__file__).parent; brain = Brain(*sys.argv[1:3])
read = lambda f: [json.loads(l) for l in open(here / 'data' / f)]
# the page's own rules decide what is allowed
js = "import('../src/situation.js').then(async m=>{let b='';for await(const c of process.stdin)b+=c;console.log(JSON.stringify({A:Object.keys(m.ACTIONS),M:Object.keys(m.MOODS),ban:JSON.parse(b).map(s=>[...m.banned(s)])}))})"
exam = read('test.jsonl'); by = {x['text']: x for x in read('all.jsonl')}; valid = [by[json.loads(l)['prompt']] for l in open(here / 'data/set/valid.jsonl')]
val_first = [json.loads(l)['completion'].split() for l in open(here / 'data/set/valid.jsonl')]
rules = json.loads(subprocess.run(['node', '-e', js], input=json.dumps([x['s'] for x in exam + valid]), capture_output=True, text=True, cwd=here, check=True).stdout)
decide = lambda text: brain.decide(text, rules['M'], rules['A'])
top = lambda d: max(d, key=d.get); out = {k: 0 for k in ['good', 'wrong', 'mood', 'broke a rule', 'good+rules', 'wrong+rules', 'varied good', 'varied wrong']}; misses = []
for x, ban in zip(exam, rules['ban']):
    mood, act = decide(x['text']); a = top(act); ok = {k: v for k, v in act.items() if k not in ban}; z = sum(ok.values()) or 1; b = top(ok)
    out['good'] += a in x['good']; out['wrong'] += a in x['bad']; out['broke a rule'] += a in ban; out['mood'] += top(mood) in x['mood']; out['good+rules'] += b in x['good']; out['wrong+rules'] += b in x['bad']
    out['varied good'] += sum(ok.get(g, 0) for g in x['good']) / z; out['varied wrong'] += sum(ok.get(g, 0) for g in x['bad']) / z
    if b not in x['good']: misses.append(f"  {x['text']} => {top(mood)} {b}")
print(f'exam ({len(exam)} questions):', ', '.join(f'{k} {100 * v / len(exam):.0f}%' for k, v in out.items())); print('\n'.join(misses))
agree = first = moods = 0; V = list(zip(valid, val_first, rules['ban'][len(exam):]))[:200]
for x, (m, f), ban in V: mood, act = decide(x['text']); a = top({k: v for k, v in act.items() if k not in ban}); first += a == f; agree += a in x['picks']; moods += top(mood) == m
print(f'unseen moments ({len(V)}): first choice same as teacher {100 * first / len(V):.0f}%, one of its three {100 * agree / len(V):.0f}%, mood {100 * moods / len(V):.0f}%')
