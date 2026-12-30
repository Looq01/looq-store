// The list of blog posts. To publish a post: write src/blog/posts/<slug>.js (format: see README.md), import it here and add it to the array.
// Order doesn't matter: POSTS is sorted newest first below. Everything else (the /blog pages, sitemap.xml, llms.txt, llms-full.txt,
// the JSON-LD, rss.xml) reads from this list at build time, and the build fails with a clear message if a post is malformed.
//
// import exampleSlug from "./posts/example-slug.js";
import dukaanInstamojoZohoCommerceLooqStoreCompared from "./posts/dukaan-instamojo-zoho-commerce-looq-store-compared.js";
import indiaMsmeOnlineSellingNumbers2026 from "./posts/india-msme-online-selling-numbers-2026.js";
import sellOnWhatsappWithoutPaymentGatewayIndia from "./posts/sell-on-whatsapp-without-payment-gateway-india.js";
import shopifyVsLooqStoreIndia from "./posts/shopify-vs-looq-store-india.js";
import trueCostOfSellingOnlineIndia2026 from "./posts/true-cost-of-selling-online-india-2026.js";
import upiMdr2026SmallOnlineSellers from "./posts/upi-mdr-2026-small-online-sellers.js";
import meeshoAmazonOrOwnLink from "./posts/meesho-amazon-or-own-link-what-each-costs.js";
import woocommerceVsHostedStore from "./posts/woocommerce-vs-hosted-store-yearly-cost-india.js";
import { PUBLISH_MARKETPLACE_POST, PUBLISH_WOOCOMMERCE_POST } from "./drafts.js";

const posts = [
  dukaanInstamojoZohoCommerceLooqStoreCompared,
  indiaMsmeOnlineSellingNumbers2026,
  sellOnWhatsappWithoutPaymentGatewayIndia,
  shopifyVsLooqStoreIndia,
  trueCostOfSellingOnlineIndia2026,
  upiMdr2026SmallOnlineSellers,
  // drafts: switched on in drafts.js
  ...(PUBLISH_MARKETPLACE_POST ? [meeshoAmazonOrOwnLink] : []),
  ...(PUBLISH_WOOCOMMERCE_POST ? [woocommerceVsHostedStore] : []),
];

export const POSTS = posts.slice().sort((a, b) => (b.date + b.slug).localeCompare(a.date + a.slug));
