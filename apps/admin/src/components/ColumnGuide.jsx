import { CodeBlock } from "./common";

const ROWS = [
  ["title, handle, description, brand", "Basics. Handle is the URL key; leave it empty to generate one from the title."],
  ["category", "The category as a path using “>”, from the top down: Electronics > Phones > Android. Any depth; thousands of categories are fine. A single word (“Shoes”) is a top-level category."],
  ["collection", "Optional named groups such as “Summer sale” or “Staff picks”. Use several by separating them with commas. Collections cut across categories."],
  ["price, compare_at_price, stock, sku", "Money and inventory per variant row. Leave stock empty for untracked items."],
  ["rating, rating_count", "Optional average rating (0–5) and how many ratings it is based on. Shown as stars and used for the “rating” filter and sorting."],
  ["attr:<Name>", "Any extra, category-specific detail: attr:RAM, attr:Storage, attr:Material, attr:Fit… Each becomes a filter on the storefront for the products that have it."],
  ["images, tags, status", "Image URLs, tags for search and filters, and active / draft / archived."],
];

const EXAMPLE = `title,category,collection,price,rating,rating_count,attr:RAM,attr:Storage
Galaxy A55,Electronics > Phones > Android,"New in, Staff picks",34999,4.4,1280,8GB,128GB
Linen Cushion Cover,Home > Living Room > Cushions,Summer sale,799,4.1,86,,`;

export default function ColumnGuide() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-ink-muted">Use the same columns for any kind of product — electronics, home, beauty, groceries, clothing. Download the template for the full header row; these are the columns worth knowing.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border text-caption uppercase tracking-wide text-ink-muted"><th className="py-2 pr-4 font-medium">Column</th><th className="py-2 font-medium">What goes in it</th></tr>
          </thead>
          <tbody>
            {ROWS.map(([col, text]) => (
              <tr key={col} className="border-b border-border/60 align-top last:border-0">
                <td className="py-2.5 pr-4 font-mono text-[13px] font-medium text-ink">{col}</td>
                <td className="py-2.5 text-body text-ink-muted">{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <CodeBlock label="Example rows (CSV)" code={EXAMPLE} />
    </div>
  );
}
