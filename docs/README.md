# SickleSathi Documentation

This folder holds the shared source of truth between the ASHA developer and Doctor developer:

- [`rules.json`](./rules.json) — Single source of truth for risk scoring weights, thresholds, red-flag overrides, lookback windows, and referral escalation hours.
- [`API.md`](./API.md) — Shared REST API contract, collection roles, authentication header, and error format.

## Safety & Governance Rules
- No diagnosis, no medicine names with doses, and no treatment advice anywhere in the UI or API.
- Red flags always override scores and ML predictions with `"Refer Immediately"`.
- Genetic results are displayed only when an active consent flag is recorded.
- All demo data is synthetic: *"Demo uses synthetic data. This tool supports decisions; it does not diagnose or prescribe."*
- Rule weights are illustrative: *"Illustrative weights. Clinical review required."*
