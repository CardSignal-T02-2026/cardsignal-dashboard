
# CardSignal Results Dashboard

An interactive historical transaction analytics dashboard developed for the CardSignal Big Data Credit Card Fraud Detection project.

The dashboard displays confirmed blocked-card alerts, five-minute transaction trends, historical activity, the most active cards, and benchmark comparisons between Bloom filter pre-screening and exact lookup.

## Project Task

- Task: T15 - Build the results dashboard
- Jira: KAN-16
- Analysis type: Historical replay analytics
- Data source: Verified Spark SQL exports and Bloom filter benchmark results

## Technology Stack

- React
- TypeScript
- Vite
- Recharts
- CSS
- CSV-based data processing

The underlying analytics pipeline uses Scala, Apache Spark SQL, and MongoDB Atlas.

The dashboard is a standalone frontend. No backend server, database credentials, AI API keys, or external analytics services are required.

## Dashboard Features

### 1. Overview

- Total replayed transactions
- Confirmed blocked-card alerts
- Distinct alerted cards
- Confirmed alert rate
- Daily transaction activity
- Most active cards
- Automatically calculated analyst findings

### 2. Transaction Activity

- Five-minute transaction and confirmed-alert trends
- UTC date selection
- Previous and next date navigation
- Daily and monthly activity charts
- Transaction-only and combined activity views
- Most active card ranking

Each selected UTC date contains 288 five-minute intervals. Missing windows are displayed with zero transactions and unknown alert counts.

### 3. Confirmed Alerts

- Confirmed blocked-card alert records
- Transaction and card identifiers
- UTC event timestamps
- Alert reasons
- Bloom and exact lookup verification
- Search, sorting, and pagination
- Filtered CSV export

### 4. Bloom Benchmark

- Average lookup latency in nanoseconds per lookup
- Object-graph memory footprint in bytes
- False-positive and false-negative counts
- Observed false-positive rate
- Benchmark sample size and lookup rounds
- Raw benchmark CSV inspection
- Bloom-to-exact latency comparison

## Verified Dataset

| Metric | Result |
| --- | ---: |
| Total replayed transactions | 100,000 |
| Confirmed blocked-card alerts | 59 |
| Distinct alerted cards | 2 |
| Confirmed alert rate | 0.059% |
| Recorded five-minute windows | 96,327 |
| Recorded daily periods | 8,214 |
| Recorded monthly periods | 338 |

The five-minute transaction and alert totals were independently checked against the dashboard summary.

## Benchmark Results

| Metric | Exact Set | Bloom Filter |
| --- | ---: | ---: |
| Lookups per round | 1,001 | 1,001 |
| Lookup rounds | 100 | 100 |
| Blocklist size | 3 | 3 |
| Average lookup latency (ns) | 108.23 | 220.39 |
| Object-graph memory (bytes) | 168 | 72 |
| False positives | 0 | 10 |
| False negatives | 0 | 0 |
| Observed false-positive rate | 0% | 1.002% |

The benchmark includes three positive lookup inputs and 998 negative lookup inputs per round.

In this benchmark, the Bloom filter uses approximately 57.14% less measured object-graph memory than the exact set. However, its average lookup latency is approximately 2.04 times the exact lookup latency.

These results describe the individual lookup structures under the tested conditions, not the performance or memory consumption of the complete fraud detection pipeline.

## Analyst Findings

The verified historical dataset supports the following findings:

- Confirmed blocked-card alerts represent 0.059% of all replayed transactions.
- All 59 confirmed alerts involve two distinct cards.
- Card 2-0 accounts for 38 confirmed alerts, approximately 64.41% of all confirmed alerts.
- Card 0-0 accounts for the remaining 21 confirmed alerts.
- The highest recorded daily transaction count is 37.
- The highest recorded five-minute transaction count is 4.
- The Bloom filter reduces measured memory usage but does not outperform exact lookup latency in this benchmark.
- No false negatives were observed in the saved benchmark.

High transaction activity alone does not establish fraudulent behavior. Confirmed alerts represent transactions involving cards matched against the project's blocklist.

## Data Sources and Traceability

All dashboard datasets are stored in `public/data/`.

| Dataset | Dashboard use |
| --- | --- |
| `dashboard_summary.csv` | Summary metrics and confirmed alert rate |
| `five_minute_activity.csv` | Five-minute UTC activity charts |
| `daily_activity.csv` | Daily transaction and alert trends |
| `monthly_activity.csv` | Monthly transaction and alert trends |
| `top_cards.csv` | Most active card rankings |
| `confirmed_alerts.csv` | Confirmed alert inspection and export |
| `benchmark_results.csv` | Bloom versus exact lookup comparison |

The additional daily transaction and daily blocked-alert exports are retained as supporting analytics files.

### Spark SQL Analytics

Repository:

https://github.com/CardSignal-T02-2026/credit-card-fraud-detection

Source:

`analytics/ReadAtlasTransactions.scala`

Results directory:

`analytics/results/`

Five-minute aggregation branch:

`dashboard-data-export`

Implementation commit:

`59ad1d7`

Analytics documentation commit:

`5e18bd8`

### Bloom Filter Benchmark

Repository:

https://github.com/CardSignal-T02-2026/cardsignal-bloom-filter

Source dataset:

`data/benchmark_results.csv`
Benchmark source commit:

`c279b53`

Each dashboard chart identifies its source CSV file.

## Installation

Requirements:

- Node.js
- npm

Clone the dashboard repository:

```bash
git clone https://github.com/CardSignal-T02-2026/cardsignal-dashboard.git
cd cardsignal-dashboard
```

For the dashboard implementation branch:

```bash
git switch build-results-dashboard
```

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal.

## Production Build

Run TypeScript validation:

```bash
npm run lint
```

Build the production application:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Updating Dashboard Data

Regenerate the analytics CSV files using the Scala and Spark SQL pipeline.

Copy the generated files from the pipeline repository into the dashboard's `public/data/` directory.

Copy the saved Bloom filter benchmark results into the same directory.

The dashboard also supports loading compatible CSV files through its Load CSV Files interface.

## Data Interpretation

- All transaction timestamps are interpreted in UTC.
- Card identifiers are preserved as strings.
- Activity charts represent historical transaction event times, not live processing throughput.
- Missing alert decisions are preserved rather than interpreted as confirmed zero alerts.
- Daily charts display the last 90 recorded UTC dates for readability and rendering performance.
- Benchmark metrics are calculated from the saved benchmark CSV.
- Confirmed blocked-card alerts are distinct from Bloom filter false positives.

## Validation

The following checks were completed:

- TypeScript validation
- Production build
- Development server testing
- Production preview testing
- Navigation across all four dashboard sections
- Five-minute transaction and alert total verification
- Bloom benchmark data and unit verification
- Confirmed alert CSV export verification
- Browser refresh and responsiveness testing

The dashboard is designed for offline historical analysis rather than real-time fraud monitoring.

## Project

CardSignal - University Big Data Credit Card Fraud Detection Project.
