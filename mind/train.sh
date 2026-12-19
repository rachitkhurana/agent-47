#!/bin/sh
# Fine-tunes Gemma 3 270M on her data, on this Mac. mind/train.sh name [iters]
set -e; cd "$(dirname "$0")/.."
export HF_HUB_OFFLINE=1
mind/.venv/bin/python -m mlx_lm lora --config mind/train.yaml --model mind/models/base --train --data mind/data/set --fine-tune-type full --num-layers -1 --mask-prompt \
  --batch-size 32 --iters "${2:-2800}" --steps-per-report 300 --steps-per-eval 350 --save-every 350 --val-batches -1 --max-seq-length 256 --adapter-path "mind/models/$1"
