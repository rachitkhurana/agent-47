# Loads her trained model and says how likely each mood and action is for one line of text.
import mlx.core as mx, mlx.nn as nn
from mlx_lm import load
from mlx_lm.models.cache import make_prompt_cache

class Brain:
    def __init__(self, path, adapter=None): self.model, self.tok = load(path, adapter_path=adapter); self.end = self.tok.convert_tokens_to_ids('<end_of_turn>')
    def decide(self, text, moods, actions):
        pre = self.tok.apply_chat_template([{'role': 'user', 'content': text}], add_generation_prompt=True); pre = list(pre if isinstance(pre, list) else pre['input_ids'])
        combos = [(m, a) for m in moods for a in actions]; rows = [self.tok.encode(f'{m} {a}', add_special_tokens=False) + [self.end] for m, a in combos]; n = max(map(len, rows))
        cache = make_prompt_cache(self.model); first = nn.log_softmax(self.model(mx.array([pre]), cache=cache)[0, -1].astype(mx.float32))   # read the prompt once, then try every answer
        for c in cache: c.keys, c.values = mx.repeat(c.keys, len(rows), 0), mx.repeat(c.values, len(rows), 0)
        lp = nn.log_softmax(self.model(mx.array([r + [0] * (n - len(r)) for r in rows])[:, :-1], cache=cache).astype(mx.float32), axis=-1)
        p = mx.softmax(mx.array([first[r[0]] + sum(lp[i, j - 1, r[j]] for j in range(1, len(r))) for i, r in enumerate(rows)])).tolist()
        mood, act = dict.fromkeys(moods, 0), dict.fromkeys(actions, 0)
        for (m, a), q in zip(combos, p): mood[m] += q; act[a] += q
        return mood, act
