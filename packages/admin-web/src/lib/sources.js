/**
 * Plain-language docs per source kind. The source is chosen by the SERVER env var STORE_SOURCE,
 * never from the browser, so owners need to know what to put in the server's .env.
 */
export const SOURCES = {
  gsheet: {
    name: "Google Sheet",
    short: "Your Google Sheet is the catalogue. Edit a row, the storefront updates.",
    env: `STORE_SOURCE=gsheet
GSHEET_ID=<the id between /d/ and /edit in your sheet URL>
GOOGLE_SERVICE_ACCOUNT_JSON=<service-account JSON, one line>
# share the sheet with the service account's email (Editor)
GSHEET_WEBHOOK_SECRET=<optional: long random string for instant refresh>`,
    explain: [
      "Your product rows are never modified. Looq only reads the Products tab.",
      "Orders and stock changes are written to separate tabs it creates for you: looq_orders, looq_order_items and looq_stock_log.",
      "Edit a price or add a row in the sheet and it shows on the storefront within seconds (instantly if you set up the webhook).",
    ],
  },
  excel: {
    name: "Excel file",
    short: "An .xlsx file on the server is the catalogue.",
    env: `STORE_SOURCE=excel
EXCEL_PATH=./data/store.xlsx`,
    explain: [
      "Your product rows are never modified. Looq only reads the Products sheet.",
      "Orders and stock changes are written to separate sheets it creates for you: looq_orders, looq_order_items and looq_stock_log.",
      "Save the file and the storefront refreshes automatically (the file is watched).",
    ],
  },
  csv: {
    name: "CSV (read-only)",
    short: "A CSV file is the catalogue. Browsing works, checkout is off.",
    env: `STORE_SOURCE=csv
CSV_PATH=./data/products.csv`,
    explain: [
      "A CSV can't hold orders, so this source is read-only: shoppers can browse but checkout is disabled.",
      "Your file is never modified. Choose Google Sheet or Excel if you want to take orders into a file you own.",
    ],
  },
  medusa: {
    name: "Medusa",
    short: "Medusa owns products, stock and orders.",
    env: `STORE_SOURCE=medusa
MEDUSA_URL=https://your-medusa.example.com
MEDUSA_PUBLISHABLE_KEY=<publishable api key>
MEDUSA_ADMIN_TOKEN=<admin api token (server-side only)>`,
    explain: [
      "Products, variants, stock and orders live in Medusa. Edit them in the Medusa admin — changes appear here automatically.",
      "Orders placed on the storefront are created in Medusa through its standard cart → order flow.",
    ],
  },
  mongo: {
    name: "MongoDB",
    short: "MongoDB holds your catalogue and orders. Full editing from this admin.",
    env: `STORE_SOURCE=mongo
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>`,
    explain: [
      "Products, orders and stock are stored in your MongoDB database.",
      "This is the only source where you can create, edit and delete products straight from this admin.",
    ],
  },
};
export const SOURCE_ORDER = ["gsheet", "excel", "csv", "medusa", "mongo"];
