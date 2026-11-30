# PM Analytics MVP

Open https://anleokiselev.github.io/food-delivery/pm-analytics/

Independent, browser-only analytics for the two training prototypes. Input: JSON array of simulator events, exact configuration from Business Simulator, generated 1,000-user demo, or deterministic historical practice01 fixture. No network ingestion, backend, database, account system, or LLM. Data lives only in the worker's memory, up to 650,000 events. Do not import sensitive real-user datasets on a public-hosted demo.

Reports: event counts, unique users, sessions, DAU (any event), outcomes, GMV and margin where inputs exist, ordered funnels by session or user with window, exact-day retention, segmentation and experiment results. A/B reports use first exposure within selected date range and subsequent outcomes, assigned only, conflict groups excluded, and do not calculate significance. All dates UTC. Event-level filtering may remove steps and alter cohort results; match settings before comparing with Amplitude. User identity = product + user_id, session identity = product + user_id + session_id. No Amplitude identity merging.

Automatic analyst uses fixed heuristics: largest relative funnel drop, equal period session conversion, device-level changes; no causal attribution or model-generated text.

## Validation
Run node pm-analytics/test.mjs. The practice01 Food fixture reproduces the actual Amplitude session funnel for 2026-08-31 through 2026-11-28: 868 / 868 / 631 / 399 / 399 / 340 / 248. Reference: https://app.amplitude.com/analytics/yellow-lake-416608/chart/new/foqrjv7u . This confirms one fixture, not universal metric parity.
