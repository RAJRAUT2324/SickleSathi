# Voice STT Evaluation Status

> **Honest status:** Audio recordings have **not** been provided yet, so no real-world Word Error Rate (WER) measurements are claimed here.

## Evaluation Template Ready
- Dataset CSV: [`scripts/stt_eval/dataset_template.csv`](../scripts/stt_eval/dataset_template.csv)
  - **20 Marathi** (`mr_01`–`mr_20`) SCD field sentences
  - **10 Hindi** (`hi_01`–`hi_10`) SCD field sentences
- Runner script: [`scripts/stt_eval/evaluate_stt.py`](../scripts/stt_eval/evaluate_stt.py)
- Instructions: [`scripts/stt_eval/README.md`](../scripts/stt_eval/README.md)

## Results Table (Pending Recordings)
| Provider Mode | Marathi (`n=20`) Mean WER | Hindi (`n=10`) Mean WER | Notes |
| --- | --- | --- | --- |
| `browser` (Web Speech) | *Pending recordings* | *Pending recordings* | Device/browser dependent |
| `whisper_local` (`faster-whisper`) | *Pending recordings* | *Pending recordings* | Requires `faster-whisper` installed |
| `openai_compatible` | *Pending recordings* | *Pending recordings* | Requires `STT_API_URL` & `STT_API_KEY` |
