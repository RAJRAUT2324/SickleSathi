# SickleSathi STT Evaluation Toolkit

This folder holds a reproducible Word Error Rate (WER) evaluation template for **20 Marathi** and **10 Hindi** Sickle Cell Disease field sentences.

## How to Run
1. Record each sentence from `dataset_template.csv` into `scripts/stt_eval/recordings/<id>.webm` (or `.wav`).
2. Copy `dataset_template.csv` to `recorded_eval.csv` and verify `audio_path`.
3. Run against the server STT endpoint:
   ```bash
   python scripts/stt_eval/evaluate_stt.py --csv scripts/stt_eval/recorded_eval.csv --mode server --provider whisper_local --url http://localhost:8000/stt/transcribe --token <JWT_OR_STT_TOKEN>
   ```
   Or fill `hypothesis_text` from browser Web Speech runs and run:
   ```bash
   python scripts/stt_eval/evaluate_stt.py --csv scripts/stt_eval/recorded_eval.csv --mode file
   ```
4. Record the measured WER values per provider mode (`browser`, `whisper_local`, `openai_compatible`) in [`docs/VOICE_EVAL.md`](../../docs/VOICE_EVAL.md).
