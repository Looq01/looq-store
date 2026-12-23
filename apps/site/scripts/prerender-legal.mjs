// Writes dist/privacy.html and dist/terms.html with the full policy text in the HTML itself.
// Reviewers and crawlers (Google's OAuth brand check among them) read the raw page and don't run our JavaScript;
// the React app still takes over on load and renders the same text from src/legalText.js.
import { readFileSync, writeFileSync } from "node:fs";
import { PRIVACY, TERMS, UPDATED } from "../src/legalText.js";

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const linkify = (t) => esc(t).replace(/https:\/\/[^\s)]+[^\s).,]/g, (u) => `<a href="${u}">${u}</a>`).replace(/[\w.+-]+@looqstore\.com/g, (m) => `<a href="mailto:${m}">${m}</a>`);
const shell = readFileSync("dist/index.html", "utf8");

for (const [file, title, sections, other] of [["privacy", "Privacy policy", PRIVACY, ["/terms", "Terms of service"]], ["terms", "Terms of service", TERMS, ["/privacy", "Privacy policy"]]]) {
  const body = `<main style="max-width:48rem;margin:0 auto;padding:3rem 1.25rem;font-family:system-ui,sans-serif;line-height:1.7">
<p><a href="/">looq store</a></p>
<h1>${title}</h1>
<p>Last updated ${UPDATED}.</p>
${sections.map(([h, ps], i) => `<section><h2>${i + 1}. ${esc(h)}</h2>${ps.map((p) => `<p>${linkify(p)}</p>`).join("")}</section>`).join("\n")}
<p>See also our <a href="${other[0]}">${other[1]}</a>.</p>
</main>`;
  if (!shell.includes('<div id="root"></div>')) throw new Error("prerender-legal: <div id=\"root\"></div> not found in dist/index.html");
  const html = shell
    .replace(/<title>[^<]*<\/title>/, `<title>${title} · looq store</title>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
  writeFileSync(`dist/${file}.html`, html);
  console.log(`prerendered dist/${file}.html`);
}
