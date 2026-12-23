// When the privacy policy and terms were last changed, as an ISO date for sitemap.xml, derived from UPDATED in legalText.js ("22 December 2026").
import { UPDATED } from "./legalText";

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const [d, m, y] = UPDATED.split(" ");
export const LEGAL_UPDATED_ISO = `${y}-${String(MONTHS.indexOf(m.toLowerCase()) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
