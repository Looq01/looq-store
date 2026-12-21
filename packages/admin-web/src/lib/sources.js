/**
 * Plain-language docs per source kind for the NEW platform model: store owners never host a server.
 * They tell the platform where their data lives (a link or a Medusa URL); the platform stores that and reads it.
 */
export const SOURCES = {
  gsheet: {
    name: "Google Sheet",
    short: "Your Google Sheet is the catalogue. Edit a row and the storefront updates.",
    steps: [
      "Paste your sheet's link (the address in your browser while it's open).",
      "Share the sheet with the platform's service-account email shown below (a normal “Share” — no passwords).",
      "Press Connect. We read the sheet, then you match your column names to ours in “Map columns”.",
    ],
    explain: [
      "Your product rows are never modified. We only read your Products tab.",
      "Orders and stock changes are written to separate tabs we create for you: looq_orders, looq_order_items and looq_stock_log (this needs Editor access; Viewer access is browse-only).",
      "Edit a price or add a row in the sheet and it shows on the storefront within seconds.",
    ],
  },
  excel: {
    name: "Excel file",
    short: "An .xlsx file you host is the catalogue.",
    steps: [
      "Put your .xlsx file somewhere it has a direct download link (cloud storage, your website…).",
      "Paste that link below and press Connect.",
      "Then match your column names to ours in “Map columns”.",
    ],
    explain: [
      "Your product rows are never modified. We only read your Products sheet.",
      "A file you host can't take orders back, so shoppers can browse but checkout stays off unless the platform keeps orders for you.",
      "The file is re-read regularly, so a re-uploaded file shows up on the storefront.",
    ],
  },
  csv: {
    name: "CSV (read-only)",
    short: "A CSV file you host is the catalogue. Browsing works, checkout is off.",
    steps: [
      "Put your .csv file somewhere with a direct download link.",
      "Paste that link below and press Connect.",
      "Then match your column names to ours in “Map columns”.",
    ],
    explain: [
      "A CSV can't hold orders, so this source is read-only: shoppers can browse but checkout is disabled.",
      "Your file is never modified. Choose Google Sheet if you want to take orders into a file you own.",
    ],
  },
  medusa: {
    name: "Medusa",
    short: "Your own Medusa owns products, stock and orders.",
    steps: [
      "Enter your Medusa store's address (its base URL).",
      "Enter its publishable API key (Medusa admin → Settings → Publishable API keys). Publishable keys are meant to be public.",
      "Press Connect. Your storefront talks to Medusa directly; the platform keeps your storefront settings, ads and AI.",
    ],
    explain: [
      "Products, variants, stock and orders live in Medusa. Edit them in the Medusa admin — changes appear here automatically.",
      "There are no sheet columns to map: Medusa already has its own product structure.",
    ],
  },
  demo: {
    name: "Demo catalogue",
    short: "A ready-made sample catalogue to try the store.",
    steps: ["Pick this to explore the storefront with sample products.", "Switch to your own Google Sheet, Excel, CSV or Medusa whenever you're ready."],
    explain: ["Sample products only — nothing of yours is read or stored.", "Column mapping isn't needed for the demo."],
  },
  mongo: {
    name: "Platform database",
    short: "Products and orders are stored by the platform. Full editing from this admin.",
    steps: [],
    explain: [
      "Products, orders and stock are stored by the platform.",
      "This is the source where you can create, edit and delete products straight from this admin.",
    ],
  },
};
export const SOURCE_ORDER = ["gsheet", "excel", "csv", "medusa", "demo"];
