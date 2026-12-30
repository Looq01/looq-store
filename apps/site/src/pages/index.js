// Which component renders each entry of PAGES (src/pagesMeta.js), by its id.
import AboutPage from "./AboutPage";
import ContactPage from "./ContactPage";
import PricingPage from "./PricingPage";
import RefundsPage from "./RefundsPage";
import SheetsPage from "./SheetsPage";
import WhatsAppPage from "./WhatsAppPage";

export const PAGE_COMPONENTS = { pricing: PricingPage, sheets: SheetsPage, whatsapp: WhatsAppPage, about: AboutPage, contact: ContactPage, refunds: RefundsPage };
