"""
Evaluate Word Error Rate (WER) for SickleSathi STT providers using a recorded CSV dataset.

Usage:
  python scripts/stt_eval/evaluate_stt.py --csv scripts/stt_eval/dataset_template.csv --mode file
  python scripts/stt_eval/evaluate_stt.py --csv my_recorded.csv --mode server --url http://localhost:8000/stt/transcribe --token <TOKEN>
"""
import argparse
import csv
import json
import sys
import urllib.request
from pathlib import Path
from typing import List


def normalize_words(text: str) -> List[str]:
    return [w.strip(".,!?;:|।\"'()[]{}").lower() for w in (text or "").split() if w.strip(".,!?;:|।\"'()[]{}")]


def word_error_rate(reference: str, hypothesis: str) -> float:
    ref = normalize_words(reference)
    hyp = normalize_words(hypothesis)
    if not ref:
        return 0.0 if not hyp else 1.0
    dp = [[0] * (len(hyp) + 1) for _ in range(len(ref) + 1)]
    for i in range(len(ref) + 1):
        dp[i][0] = i
    for j in range(len(hyp) + 1):
        dp[0][j] = j
    for i in range(1, len(ref) + 1):
        for j in range(1, len(hyp) + 1):
            cost = 0 if ref[i - 1] == hyp[j - 1] else 1
            dp[i][j] = min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    return dp[len(ref)][len(hyp)] / len(ref)


def transcribe_file(url: str, token: str, audio_path: Path, language: str, provider: str) -> str:
    data = audio_path.read_bytes()
    boundary = "----SttEvalBoundary"
    parts = [
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"language\"\r\n\r\n{language}\r\n".encode("utf-8"),
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"provider\"\r\n\r\n{provider}\r\n".encode("utf-8"),
        (
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{audio_path.name}\"\r\n"
            f"Content-Type: audio/webm\r\n\r\n"
        ).encode("utf-8") + data + f"\r\n--{boundary}--\r\n".encode("utf-8"),
    ]
    req = urllib.request.Request(
        url,
        data=b"".join(parts),
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}", "Authorization": f"Bearer {token}"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return str(json.loads(resp.read().decode("utf-8")).get("transcript", ""))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", required=True, help="Path to evaluation CSV")
    parser.add_argument("--mode", choices=["file", "server"], default="file", help="Use existing hypothesis_text or call STT endpoint")
    parser.add_argument("--url", default="http://localhost:8000/stt/transcribe")
    parser.add_argument("--token", default="")
    parser.add_argument("--provider", default="whisper_local")
    args = parser.parse_args()

    csv_path = Path(args.csv)
    if not csv_path.exists():
        print(f"CSV not found: {csv_path}")
        return 1

    rows = list(csv.DictReader(csv_path.open("r", encoding="utf-8")))
    scored = {"mr": [], "hi": [], "en": []}
    skipped = 0

    for row in rows:
        lang = (row.get("language") or "en").strip().lower()[:2]
        ref = (row.get("reference_text") or "").strip()
        hyp = (row.get("hypothesis_text") or "").strip()
        if args.mode == "server":
            audio = Path(row.get("audio_path") or "")
            if not audio.exists():
                skipped += 1
                continue
            hyp = transcribe_file(args.url, args.token, audio, lang, args.provider)
        elif not hyp:
            skipped += 1
            continue

        wer = word_error_rate(ref, hyp)
        scored.setdefault(lang, []).append(wer)
        print(f"{row.get('id', '?')} [{lang}] WER={wer:.3f} | ref={ref} | hyp={hyp}")

    print("\n--- Summary ---")
    for lang, vals in scored.items():
        if vals:
            avg = sum(vals) / len(vals)
            print(f"{lang}: n={len(vals)}, mean_WER={avg:.3f}")
    if skipped:
        print(f"Skipped {skipped} row(s) without audio/hypothesis.")
    if all(len(v) == 0 for v in scored.values()):
        print("No recordings or hypotheses evaluated yet. Fill dataset_template.csv and re-run.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
