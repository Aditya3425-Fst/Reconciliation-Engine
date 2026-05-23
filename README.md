# Transaction Reconciliation Engine

A Node.js backend that ingests user and exchange transaction CSV files, stores them in MongoDB, reconciles records using configurable tolerances, and exposes REST APIs for reports.

## Tech Stack

- **Node.js** with **Express.js**
- **MongoDB** with **Mongoose**
- **csv-parser** for CSV ingestion
- **dotenv** for configuration

## Project Structure

```
transaction-reconciliation-engine/
├── data/                          # Sample CSV input files
├── src/
│   ├── config/                    # Environment & tolerance config
│   ├── controllers/               # HTTP request handlers
│   ├── db/                        # MongoDB connection
│   ├── middleware/                # Error handling
│   ├── models/                    # Mongoose schemas
│   ├── routes/                    # API routes
│   ├── services/                  # Business logic (ingest, match, reconcile)
│   ├── utils/                     # Normalization & asset aliases
│   ├── app.js                     # Express app setup
│   └── server.js                  # Entry point
├── .env
├── package.json
└── README.md
```

## Setup

### Prerequisites

- Node.js 18+
- MongoDB running locally or a remote MongoDB URI

### Installation

```bash
cd transaction-reconciliation-engine
npm install
```

Configure environment variables in `.env`:

```env
PORT=3001
MONGODB_URI=mongodb://localhost:27017/transaction_reconciliation
TIMESTAMP_TOLERANCE_SECONDS=300
QUANTITY_TOLERANCE_PCT=0.01
USER_TRANSACTIONS_CSV=./data/user_transactions.csv
EXCHANGE_TRANSACTIONS_CSV=./data/exchange_transactions.csv
```

### Start the server

```bash
npm start
```

For development with auto-reload (Node 18+):

```bash
npm run dev
```

Health check:

```bash
curl http://localhost:3001/health
```

## CSV Format

### user_transactions.csv

| Column           | Aliases                         | Required |
|------------------|---------------------------------|----------|
| transaction_id   | id                              | Yes      |
| timestamp        | date                            | Yes      |
| asset            | symbol                          | Yes      |
| quantity         | amount                          | Yes      |
| type             | transaction_type                | Yes      |

### exchange_transactions.csv

| Column           | Aliases                         | Required |
|------------------|---------------------------------|----------|
| exchange_txn_id  | transaction_id, id              | Yes      |
| timestamp        | date                            | Yes      |
| asset            | symbol                          | Yes      |
| quantity         | amount                          | Yes      |
| type             | transaction_type                | Yes      |

Invalid rows are **never silently dropped**. They are stored in MongoDB with `isValid: false` and a `validationErrors` array explaining why the row failed validation.

## API Usage

### POST /reconcile

Triggers CSV ingestion and reconciliation. Returns a `runId` for report retrieval.

**Optional body:**

```json
{
  "timestampToleranceSeconds": 300,
  "quantityTolerancePct": 0.01,
  "userCsvPath": "./data/user_transactions.csv",
  "exchangeCsvPath": "./data/exchange_transactions.csv"
}
```

**Example:**

```bash
curl -X POST http://localhost:3001/reconcile \
  -H "Content-Type: application/json" \
  -d '{
    "timestampToleranceSeconds": 300,
    "quantityTolerancePct": 0.01
  }'
```

**Response:**

```json
{
    "message": "Reconciliation completed",
    "runId": "4a9e7d5a-4546-4f6e-ae01-526bba692cb7",
    "status": "completed",
    "tolerances": {
        "timestampToleranceSeconds": 300,
        "quantityTolerancePct": 0.01
    },
    "summary": {
        "matched": 19,
        "conflicting": 3,
        "unmatchedUser": 4,
        "unmatchedExchange": 3,
        "invalidUserRows": 2,
        "invalidExchangeRows": 0
    },
    "ingest": {
        "ingestBatchId": "ce22de4e-437b-4bed-ac03-77f56db6a531",
        "user": {
            "totalRows": 26,
            "validRows": 24,
            "invalidRows": 2
        },
        "exchange": {
            "totalRows": 25,
            "validRows": 25,
            "invalidRows": 0
        }
    }
}
```

### GET /report/:runId

Returns the full reconciliation report with all entries.

```bash
curl http://localhost:3001/report/<runId>
```

Each entry includes:

- `category` — `MATCHED`, `CONFLICTING`, `UNMATCHED_USER`, or `UNMATCHED_EXCHANGE`
- `reason` — human-readable explanation
- `userRow` / `exchangeRow` — original CSV row data
- `matchDetails` — timestamp/quantity diffs when applicable

### GET /report/:runId/summary

Returns count summary only.

```bash
curl http://localhost:3001/report/<runId>/summary
```

**Response:**

```json
{
  "runId": "uuid",
  "status": "completed",
  "summary": {
    "matched": 3,
    "conflicting": 2,
    "unmatched": 4,
    "unmatchedUser": 2,
    "unmatchedExchange": 2
  }
}
```

### GET /report/:runId/unmatched

Returns only unmatched transactions (`UNMATCHED_USER` and `UNMATCHED_EXCHANGE`).

```bash
curl http://localhost:3001/report/<runId>/unmatched
```

## Reconciliation Logic

### Categories

| Category            | Description |
|---------------------|-------------|
| `MATCHED`           | Paired transactions within all configured tolerances |
| `CONFLICTING`       | Asset and type match, but timestamp or quantity exceeds tolerance |
| `UNMATCHED_USER`    | User transaction with no compatible exchange counterpart |
| `UNMATCHED_EXCHANGE`| Exchange transaction with no compatible user counterpart |

### Matching Rules

1. **Asset** — Case-insensitive with alias support (e.g. `BTC` = `Bitcoin`, `ETH` = `Ethereum`, `SOL` = `Solana`, `USDT` = `Tether`)
2. **Type** — Must match exactly after normalization, OR be opposite transfer directions (`TRANSFER_IN` ↔ `TRANSFER_OUT`)
3. **Timestamp** — Default ±300 seconds (5 minutes), configurable
4. **Quantity** — Default ±0.01%, configurable

When multiple exchange candidates match asset and type, the engine picks the closest pair by combined timestamp and quantity difference.

## Configuration

| Variable                      | Default | Description |
|-------------------------------|---------|-------------|
| `TIMESTAMP_TOLERANCE_SECONDS` | 300     | Max timestamp difference for a match |
| `QUANTITY_TOLERANCE_PCT`      | 0.01    | Max quantity difference (percent) |
| `MONGODB_URI`                 | local   | MongoDB connection string |
| `USER_TRANSACTIONS_CSV`       | ./data/user_transactions.csv | Default user CSV path |
| `EXCHANGE_TRANSACTIONS_CSV`   | ./data/exchange_transactions.csv | Default exchange CSV path |

Request body parameters override environment defaults for a single reconciliation run.

## Database Design

### UserTransaction / ExchangeTransaction

Stores parsed rows from each source separately:

- `rawRow` — original CSV fields
- `isValid` / `validationErrors` — validation outcome
- Parsed fields: `externalId`, `timestamp`, `asset`, `quantity`, `type`
- `ingestBatchId` — links rows to a reconciliation ingest batch

### ReconciliationRun

Tracks each reconciliation execution:

- `runId`, `status`, `tolerances`, `summary`, timestamps

### ReconciliationReport

One document per reconciliation result:

- `runId`, `category`, `reason`
- References and original rows for user/exchange transactions
- `matchDetails` for matched/conflicting pairs

## Assumptions

1. CSV files have a header row; column names are flexible via alias mapping.
2. Timestamps are ISO 8601 or any format parseable by JavaScript `Date`.
3. One reconciliation run re-ingests CSVs and replaces prior stored transactions (per-run batch).
4. Greedy best-match pairing is sufficient; each exchange transaction matches at most one user transaction.
5. Invalid rows are reported as unmatched with validation reasons rather than blocking the entire run.
6. Transfer direction opposites (`TRANSFER_IN` / `TRANSFER_OUT`) represent the same underlying transfer from different perspectives.

## Key Design Decisions

1. **Separate collections for user vs exchange transactions** — Keeps source data isolated and queryable independently.
2. **Store invalid rows** — Meets the requirement to never silently drop bad data; invalid rows surface in reports with explicit reasons.
3. **Run-scoped reports** — Each `POST /reconcile` creates a new `runId` with immutable report entries for auditability.
4. **Modular services** — Ingestion, validation, matching, and reporting are separated for testability and clarity.
5. **Configurable tolerances** — Environment defaults with per-request overrides support different reconciliation strictness without redeploying.
6. **Asset alias map** — Extensible in `src/utils/assetAliases.js` without changing core matching logic.

## License

MIT
