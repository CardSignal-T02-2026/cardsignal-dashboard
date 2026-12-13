
# CardSignal Results Dashboard

An interactive credit card fraud detection analytics dashboard developed for the CardSignal Big Data project.

## Live Demo

**https://cardsignal-dashboard.netlify.app**

The dashboard is deployed on Netlify and can be accessed directly through a web browser without installation, database credentials, or manual CSV uploads.

## Project Overview

CardSignal visualizes historical transaction activity, confirmed blocked-card alerts, five-minute transaction trends, the most active cards, and benchmark comparisons between Bloom filter pre-screening and exact lookup.

The dashboard combines a professional fintech interface with verified analytical results from the underlying Scala and Spark SQL pipeline.

- Jira issue: KAN-16
- Analysis type: Historical replay analytics
- Data source: Verified Spark SQL exports and Bloom filter benchmark results
- Deployment: Netlify

## User Interface

The dashboard features a modern, responsive fintech interface designed to communicate the credit card fraud detection context clearly.

### Interface Highlights

- Interactive 3D credit card illustrations.
- Mouse-responsive card tilting.
- Floating card animations.
- Dynamic lighting and reflections.
- Animated hero background and radar elements.
- Animated KPI counters.
- Smooth navigation and page transitions.
- Refined chart styling and tooltips.
- Responsive layouts.
- Reduced-motion accessibility support.

All visual enhancements preserve the original datasets, calculations, and analytical functionality.

## Technology Stack

### Frontend

- React
- TypeScript
- Vite
- Recharts
- CSS
- CSV-based data processing

### Analytics Pipeline

- Scala
- Apache Spark SQL
- MongoDB Atlas
- Bloom filter membership testing
- Exact blocklist verification

### Deployment

- Netlify
- Static production build
- HTTPS

The dashboard is a standalone frontend. No backend server, database credentials, AI API keys, or external analytics services are required to use the deployed dashboard.

## System Architecture

```mermaid
flowchart TD
    A[Historical Transaction Dataset] --> B[CardSignal Processing Pipeline]
    B --> C[Bloom Filter Pre-screening]
    C -->|Possible Match| D[Exact Blocklist Verification]
    C -->|Negative| E[No Blocklist Alert]
    D -->|Confirmed Match| F[Confirmed Alert]
    D -->|Not Blocklisted| E
    E --> G[MongoDB Atlas]
    F --> G
    G --> H[Scala and Spark SQL Analytics]
    H --> I[Exported CSV Results]
    J[Bloom Filter Benchmark] --> K[Benchmark CSV]
    I --> L[React Dashboard]
    K --> L
    L --> M[Netlify Deployment]
```

The deployed dashboard reads exported CSV snapshots rather than connecting directly to MongoDB Atlas.

## Dashboard Features

### 1. Overview

- Interactive credit card fraud detection hero banner.
- Total replayed transactions.
- Confirmed blocked-card alerts.
- Distinct alerted cards.
- Confirmed alert rate.
- Daily transaction activity.
- Most active cards.
- Automatically calculated analyst findings.
- CSV dataset inventory.

### 2. Transaction Activity

- Five-minute transaction and confirmed-alert trends.
- UTC date selection.
- Previous and next date navigation.
- Daily and monthly activity charts.
- Transaction-only and combined activity views.
- Most active card ranking.

Each selected UTC date contains 288 five-minute intervals. Missing windows are displayed with zero transactions and unknown alert counts.

### 3. Confirmed Alerts

- Confirmed blocked-card alert records.
- Transaction and card identifiers.
- UTC event timestamps.
- Alert reasons.
- Bloom and exact lookup verification.
- Search, sorting, and pagination.
- Filtered CSV export.

### 4. Bloom Benchmark

- Average lookup latency in nanoseconds per lookup.
- Object-graph memory footprint in bytes.
- False-positive and false-negative counts.
- Observed false-positive rate.
- Benchmark sample size and lookup rounds.
- Raw benchmark CSV inspection.
- Bloom-to-exact latency comparison.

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

All dashboard metrics are calculated from the loaded CSV datasets rather than hardcoded values.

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

## Project Repositories

| Repository | Responsibility |
| --- | --- |
| [credit-card-fraud-detection](https://github.com/CardSignal-T02-2026/credit-card-fraud-detection) | Transaction processing, persistence, Spark SQL analytics, and CSV exports |
| [cardsignal-bloom-filter](https://github.com/CardSignal-T02-2026/cardsignal-bloom-filter) | Bloom filter implementation and benchmark results |
| [cardsignal-dashboard](https://github.com/CardSignal-T02-2026/cardsignal-dashboard) | Frontend visualization, historical analysis, and deployment |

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
| `daily_transactions.csv` | Supporting daily transaction analytics |
| `daily_blocked_alerts.csv` | Supporting daily confirmed-alert analytics |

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

## Automatic Data Loading

The dashboard automatically loads the bundled CSV datasets when the application starts.

Users do not need to manually upload files to view the default dataset.

The local CSV upload functionality remains available for importing updated or alternative compatible datasets.

The dashboard also provides dataset availability information and reload functionality.

## Installation

Requirements:

- Node.js
- npm

Clone the dashboard repository:

```bash
git clone https://github.com/CardSignal-T02-2026/cardsignal-dashboard.git
cd cardsignal-dashboard
```

For the dashboard implementation branch, if it has not yet been merged:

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

The generated production application is stored in the `dist/` directory.

## Deployment

The dashboard is deployed on Netlify:

https://cardsignal-dashboard.netlify.app

### Deployment Configuration

| Setting | Value |
| --- | --- |
| Platform | Netlify |
| Application type | Static frontend |
| Build command | `npm run build` |
| Publish directory | `dist/` |
| Backend required | No |
| Database credentials required | No |
| Environment variables required | None |
| Current deployment method | Manual production build upload |

### Updating the Deployment

After making frontend or dataset changes:

```bash
npm run lint
npm run build
```

Upload the updated `dist/` directory to the existing Netlify project.

The existing website address remains unchanged.

## Updating Dashboard Data

Regenerate the analytics CSV files using the Scala and Spark SQL pipeline.

Copy the generated files from the pipeline repository into the dashboard's `public/data/` directory.

Copy the saved Bloom filter benchmark results into the same directory.

Rebuild and redeploy the dashboard to publish the updated dataset.

Alternatively, users can import compatible CSV files locally through the dashboard's CSV upload interface.

## Data Interpretation

- All transaction timestamps are interpreted in UTC.
- Card identifiers are preserved as strings.
- Activity charts represent historical transaction event times, not live processing throughput.
- Missing alert decisions are preserved rather than interpreted as confirmed zero alerts.
- Daily charts use limited historical date ranges for readability and rendering performance.
- Benchmark metrics are calculated from the saved benchmark CSV.
- Confirmed blocked-card alerts are distinct from Bloom filter false positives.

## Security and Privacy

The frontend does not require direct database access or store MongoDB connection credentials.

The deployed CSV datasets are static public assets and can be downloaded by website visitors. Only datasets approved for public distribution should be included in the deployed application.

Environment files, installed dependencies, and generated production builds are excluded from Git through `.gitignore`.

## Validation

The following checks were completed during development:

- TypeScript validation.
- Production build.
- Development server testing.
- Production preview testing.
- Navigation across all four dashboard sections.
- Five-minute transaction and alert total verification.
- Bloom benchmark data and unit verification.
- Benchmark source comparison.
- Confirmed alert CSV export verification.
- Browser refresh and responsiveness testing.
- Interactive frontend animation testing.
- Netlify deployment.

Final online functionality should be checked after each new deployment.

## Limitations

- The dashboard uses exported historical CSV snapshots.
- It does not perform live transaction monitoring.
- New pipeline results must be imported or redeployed.
- Benchmark results depend on the tested configuration and environment.
- Blocklist matches do not independently prove fraudulent behavior.

## Project

CardSignal - University Big Data Credit Card Fraud Detection Project.
