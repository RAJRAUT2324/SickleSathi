"""
Generate SickleSathi v2 synthetic SCD dataset from a documented latent-risk stochastic process.

IMPORTANT:
- All relationships are illustrative assumptions inspired by published SCD literature,
  NOT real clinical outcomes or patient records.
- crisis_within_72h is sampled stochastically (Bernoulli + 5% label noise) from a latent risk
  variable that includes unobserved frailty and environmental noise. It is NOT a deterministic
  function of the input features or of docs/rules.json.
"""
import csv
from pathlib import Path

import numpy as np

OUT_PATH = Path(__file__).resolve().parent / "scd_latent_risk_20000.csv"
N_ROWS = 20_000
SEED = 20261230

COLUMNS = [
    "temperature_c", "humidity", "rainfall_mm", "aqi", "pm25",
    "weather_change", "hydration_status", "pain_score", "fatigue_level",
    "body_temperature_c", "spo2", "physical_activity", "fever_reported",
    "infection_symptoms", "previous_crises_12m", "previous_hospitalizations",
    "treatment_adherence", "age", "genotype", "crisis_within_72h",
]


def sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(x, -15, 15)))


def main() -> None:
    rng = np.random.default_rng(SEED)

    # Demographics & genotype
    age = np.clip(rng.normal(21.0, 13.5, N_ROWS), 1, 70).round().astype(int)
    genotype = rng.choice(["HbSS", "HbSC", "HbS_beta_thal"], size=N_ROWS, p=[0.56, 0.27, 0.17])
    geno_risk = np.where(genotype == "HbSS", 0.45, np.where(genotype == "HbS_beta_thal", 0.25, -0.25))

    # Unobserved patient frailty & seasonal exposure (not in exported CSV!)
    unobserved_frailty = rng.normal(0.0, 0.85, N_ROWS)
    season = rng.choice([0, 1, 2], size=N_ROWS, p=[0.35, 0.35, 0.30])  # summer, monsoon, winter

    # Correlated environmental exposures (Vidarbha-like seasonal bands)
    base_temp = np.where(season == 0, 38.5, np.where(season == 1, 28.5, 19.5))
    temperature_c = np.clip(base_temp + rng.normal(0.0, 4.2, N_ROWS), 8.0, 47.0).round(1)
    base_hum = np.where(season == 1, 80.0, np.where(season == 0, 34.0, 52.0))
    humidity = np.clip(base_hum + rng.normal(0.0, 14.0, N_ROWS), 12.0, 99.0).round(1)
    rainfall_mm = np.where(season == 1, np.clip(rng.exponential(9.5, N_ROWS), 0, 85), np.clip(rng.exponential(0.6, N_ROWS), 0, 20)).round(1)
    weather_change = (np.abs(rng.normal(0, 1, N_ROWS)) > 1.05).astype(int)

    pm25_base = np.where(season == 2, 58.0, np.where(season == 0, 44.0, 28.0))
    pm25 = np.clip(pm25_base + rng.normal(0.0, 18.0, N_ROWS), 8.0, 220.0).round(1)
    aqi = np.clip(1.95 * pm25 + rng.normal(12.0, 16.0, N_ROWS), 20.0, 450.0).round(1)

    # Correlated clinical history (driven partially by unobserved frailty)
    adherence_logit = 0.65 - 0.15 * unobserved_frailty + rng.normal(0, 0.9, N_ROWS)
    treatment_adherence = (sigmoid(adherence_logit) > 0.45).astype(int)
    lambda_crises = np.exp(0.30 + 0.35 * geno_risk + 0.32 * unobserved_frailty - 0.25 * treatment_adherence)
    previous_crises_12m = np.clip(rng.poisson(lambda_crises), 0, 12).astype(int)
    previous_hospitalizations = np.clip(rng.binomial(previous_crises_12m, 0.42), 0, 8).astype(int)

    # Current symptom measurements (noisy reflections of latent state, NOT identical to label!)
    latent_acute = (
        0.55 * unobserved_frailty
        + 0.40 * geno_risk
        + 0.025 * np.maximum(0.0, temperature_c - 33.0)
        + 0.025 * np.maximum(0.0, 20.0 - temperature_c)
        + 0.008 * (pm25 - 40.0)
        + 0.22 * weather_change
        - 0.28 * treatment_adherence
        + rng.normal(0.0, 0.95, N_ROWS)
    )

    hydration_prob = sigmoid(-0.1 - 0.35 * latent_acute + rng.normal(0, 0.6, N_ROWS))
    hydration_status = np.clip((hydration_prob * 2.6 + rng.normal(0, 0.35, N_ROWS)).round(), 0, 2).astype(int)
    physical_activity = np.clip((1.6 - 0.35 * latent_acute + rng.normal(0, 0.65, N_ROWS)).round(), 0, 3).astype(int)

    infection_symptoms = (sigmoid(-1.55 + 0.50 * latent_acute + rng.normal(0, 0.85, N_ROWS)) > 0.5).astype(int)
    fever_reported = (sigmoid(-1.75 + 0.55 * latent_acute + 0.75 * infection_symptoms + rng.normal(0, 0.85, N_ROWS)) > 0.5).astype(int)
    body_temperature_c = np.clip(36.7 + 1.35 * fever_reported + 0.15 * infection_symptoms + rng.normal(0, 0.48, N_ROWS), 35.4, 41.0).round(1)

    pain_score = np.clip((2.7 + 1.45 * latent_acute + 0.65 * (hydration_status == 0) + rng.normal(0, 1.9, N_ROWS)).round(), 0, 10).astype(int)
    fatigue_level = np.clip((0.9 + 0.45 * latent_acute + 0.15 * pain_score + rng.normal(0, 0.75, N_ROWS)).round(), 0, 3).astype(int)
    spo2 = np.clip(95.8 - 0.55 * np.maximum(0, latent_acute) - 0.6 * infection_symptoms + rng.normal(0, 1.8, N_ROWS), 83.0, 100.0).round(1)

    # True 72h crisis probability depends on latent_acute + unobserved shock (realistic uncertainty)
    unobserved_shock = rng.normal(0.0, 1.15, N_ROWS)
    true_logit = (
        -1.90
        + 0.78 * latent_acute
        + 0.25 * (previous_crises_12m >= 3).astype(float)
        + 0.35 * (age < 5).astype(float)
        + 0.45 * infection_symptoms
        - 0.25 * treatment_adherence
        + unobserved_shock
    )
    true_prob = sigmoid(true_logit)
    y_clean = rng.binomial(1, true_prob)

    # Realistic 5% label noise (missed reporting / mild self-resolved events)
    flip = rng.random(N_ROWS) < 0.05
    crisis_within_72h = np.where(flip, 1 - y_clean, y_clean).astype(int)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(COLUMNS)
        for i in range(N_ROWS):
            writer.writerow([
                temperature_c[i], humidity[i], rainfall_mm[i], aqi[i], pm25[i],
                weather_change[i], hydration_status[i], pain_score[i], fatigue_level[i],
                body_temperature_c[i], spo2[i], physical_activity[i], fever_reported[i],
                infection_symptoms[i], previous_crises_12m[i], previous_hospitalizations[i],
                treatment_adherence[i], age[i], genotype[i], crisis_within_72h[i],
            ])

    pos = int(crisis_within_72h.sum())
    print(f"Generated {OUT_PATH.name}: {N_ROWS} rows, positive={pos} ({pos / N_ROWS:.1%})")


if __name__ == "__main__":
    main()
