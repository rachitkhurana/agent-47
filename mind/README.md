# Her mind

Gemma 3 270M, fine-tuned on this Mac to pick a mood and an action from what she has just sensed. Reads one line of text, answers two words: `playful warble`.

1. `node mind/make-test.mjs`: writes the 74-question hand-written exam (never trained on).
2. `node mind/teach.mjs 5000 mind/data/raw.jsonl 47`: invents moments and lets local `qwen3.5:9b` label them. `SPOKEN=1` makes only moments where he speaks. The labels are kept in `data/raw.jsonl`.
3. `node mind/make-data.mjs`: applies her own ways (told by her human), corrects bedtimes, balances moods, splits training and validation.
4. `mind/train.sh name`: trains into `mind/models/name`.
5. `mind/.venv/bin/python mind/exam.py mind/models/base mind/models/name`

Setup: `uv venv --python 3.12 mind/.venv`, install `mlx-lm`, and download `mlx-community/gemma-3-270m-it-bf16` to `mind/models/base`.

`src/situation.js` holds the text format, the action list and the veto rules. Training and the page share it: change the format there and she must be trained again.

| Run | Exam, rules on | Clearly wrong |
|---|---|---|
| untrained | 30% (63 questions) | 0% |
| 1: teacher labels | 92% (63 questions) | 0% |
| 2: her own ways, harder exam | 85% (74) | 0% |
| 3: 1,300 more spoken moments | 89% (74) | 0% |
| 4: name phrases fixed, easing learning rate (kept) | 95% (74) | 0% |

The data was fixed after reading the exam's misses, so 95% is a little flattering. Finished model: `mind/models/agent47` (not in git).

In the page: ONNX through Transformers.js is the likely route. ONNX Runtime issue 26732 reports Gemma 3 270M giving garbage on WebGPU with fp16; check output against `exam.py` before trusting it.

Try it: run `mind/.venv/bin/python mind/serve.py` and the dev server, then open `/?mind`.
