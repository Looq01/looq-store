// /google-sheets-online-store: what a sheet needs to look like, and what happens to it once it is connected.
import { Block, Bullets, Page, Questions, StartCta, Steps, Table, link, prose } from "./parts";
import { PAGE_FAQ } from "./content";

export default function SheetsPage() {
  return (
    <Page eyebrow="Google Sheets" title="How to set up your sheet so it works as a shop" lead="looq store reads a tab of your Google Sheet and shows each product in your own online store. You keep editing the sheet as you do now. Only a product name and a price are required.">
      <Block title="An example product tab">
        <p className={prose}>One row is one thing a shopper can buy. Put a header in the first row. This is a made-up example: two sizes of one kurta and one tote bag.</p>
        <Table label="Example product tab" head={["Product ID", "Name", "Price", "MRP", "Size", "Stock"]} rows={[
          ["KUR-01", "Linen kurta", "899", "1199", "M", "5"],
          ["KUR-01", "Linen kurta", "899", "1199", "L", "3"],
          ["TOT-01", "Canvas tote", "349", "", "", "12"],
        ]} />
        <p className={prose}>The two kurta rows share a Product ID, so the shop shows one product with a choice of size.</p>
      </Block>
      <Block title="Which columns looq understands">
        <Table label="Product columns" head={["Column", "Needed?", "What it does"]} rows={[
          ["Name", "Yes", "The product name shoppers see"],
          ["Price", "Yes", "The selling price"],
          ["Product ID", "For sizes and colours", "Rows with the same ID become options of one product"],
          ["Images", "Recommended", "Links to photos that open publicly. Separate several links with |"],
          ["Category", "No", "Groups products. A path such as Clothing > Kurtas works"],
          ["Description", "No", "The text on the product page"],
          ["Size, Colour", "No", "The options a shopper picks"],
          ["Stock", "No", "Leave it empty if you do not count stock"],
          ["MRP", "No", "Shown struck through next to the price"],
          ["Status", "No", "active, draft or archived"],
        ]} />
        <p className={prose}>Your headings can be different. looq suggests a match for each column and shows a preview before the shop uses it. Columns it does not recognise can be kept as product details.</p>
      </Block>
      <Block title="Connecting the sheet">
        <Steps items={[
          ["Open your admin", "and go to the data source screen."],
          ["Give access to one sheet.", "Either sign in with Google and pick the file, which lets looq see only that file, or share the sheet with the looq service e-mail address shown there and paste its link. With the second way you may be asked to add a small check tab, to prove the sheet is yours."],
          ["Check the column matches.", "Confirm or correct them, and look at the preview."],
          ["Fix anything flagged.", "Rows with problems, such as a missing price, are listed so you can correct them in the sheet."],
        ]} />
      </Block>
      <Block title="What looq reads and what it writes">
        <Bullets items={[
          "It reads the rows of your product tab. It never edits your own tabs or columns.",
          "It creates tabs whose names start with looq_, such as looq_orders, and writes orders there.",
          "When you edit a product in the sheet, the shop usually picks it up within a few minutes.",
          <>How Google data is handled, and how to remove access, is in the <a href="/privacy" className={link}>Privacy policy</a>.</>,
        ]} />
      </Block>
      <Block title="Questions about sheets">
        <Questions items={PAGE_FAQ.sheets} />
      </Block>
      <Block title="Next steps">
        <p className={prose}>Once the products show, decide how orders reach you: read <a href="/whatsapp-online-store" className={link}>how WhatsApp orders work</a>. For the money side, see <a href="/pricing" className={link}>pricing</a> or the guide to <a href="/blog/true-cost-of-selling-online-india-2026" className={link}>what selling online costs in India</a>.</p>
      </Block>
      <StartCta id="sheets-page-signup" title="Try it with your own sheet" text="The hosted plan is ₹199 a month plus GST. Self-hosting is free." />
    </Page>
  );
}
