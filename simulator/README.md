# Business Simulator v2

Browser entry: https://anleokiselev.github.io/food-delivery/simulator/

100–10,000 simulated users, 1–90 completed UTC days, max 650,000 events. Each run is deterministic for its exact configuration, including seed and ID. Food includes delivery fee A/B and independent checkout A/B, segments, weekend effects, retention, outages, and modeled contribution margin. Wallet includes onboarding A/B, registration, tokenization and successful/blocked payment. All events are synthetic and use the existing prototype event names plus experiment_exposed. This model is not historical data or a forecast.

To analyze in Amplitude, filter product, synthetic=true and simulation_run=<unique run ID>, then use experiment_variant A/B. For exposure denominators use unique users with experiment_exposed; the summary conversion is users who completed an order/payment divided by all assigned simulated users. Food GMV is food value excluding delivery; event order_completed.value includes delivery. Margin excludes fixed costs. Wallet GMV is simulated RUB payments, not revenue. No simulator events enter Amplitude until the user explicitly confirms an import. 

## Local validation
Node 22: node simulator/test.mjs
node simulator/run.mjs config.json events.json
node simulator/upload.mjs events.json food --dry-run

## Import
Copy settings JSON from the browser, open the Business Simulator v2 workflow on the main branch, paste JSON in config, choose dry-run first. If approved, launch a new workflow with mode=import and confirm=IMPORT <run> INTO 919910. Use a new run ID for every distinct experiment; never retry a partially imported run without reconciling it first. The shared training project has other data, so filters are mandatory. The import does not delete existing events. The workflow uses existing public ingestion configuration; do not expose credentials. Rerunning the same workflow attempt does not upload again. A new dispatch is not automatically deduplicated. GitHub Pages itself never uploads events.
