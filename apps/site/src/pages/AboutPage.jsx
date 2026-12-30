// /about: who is behind looq store. Plain facts only.
import { Block, Bullets, Page, link, prose } from "./parts";
import { Container } from "../ui";
import { GITHUB_SERVER_URL, GITHUB_URL, SUPPORT_EMAIL } from "../lib";

// TODO(owner): fill in your name, a photo (put the file in public/media/) and a two or three line bio. Nothing here may be made up.
// Until all three are filled the live site shows no founder block; `npm run dev:site` shows a reminder box in its place.
const FOUNDER = { name: "", photo: "", bio: "" };

function Founder() {
  const ready = FOUNDER.name && FOUNDER.photo && FOUNDER.bio;
  if (!ready) {
    return import.meta.env.DEV ? (
      <Container className="mt-10 max-w-[860px]"><p className="rounded-card border-2 border-dashed border-accent-strong p-5 font-semibold text-accent-strong">TODO(owner): founder name, photo and bio (src/pages/AboutPage.jsx)</p></Container>
    ) : null;
  }
  return (
    <Block title="The founder">
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <img src={FOUNDER.photo} alt={FOUNDER.name} width="112" height="112" className="h-28 w-28 rounded-full border border-border object-cover" />
        <div className="min-w-0 flex-1"><p className="text-[19px] font-bold">{FOUNDER.name}</p><p className="mt-1 text-[16px] leading-7 text-ink/90">{FOUNDER.bio}</p></div>
      </div>
    </Block>
  );
}

export default function AboutPage() {
  return (
    <Page eyebrow="About" title="About looq store" lead="looq store helps small sellers turn a product list they already keep into an online shop that sends orders to their chat. It is built by a solo founder in India.">
      <Founder />
      <Block title="Why it exists">
        <p className={prose}>Many small sellers take orders in direct messages and keep stock in a spreadsheet. A custom website is often more work and money than that business needs. looq store starts from the sheet: see <a href="/google-sheets-online-store" className={link}>how a Google Sheet becomes a shop</a> and <a href="/whatsapp-online-store" className={link}>how orders reach WhatsApp</a>.</p>
      </Block>
      <Block title="Where it stands">
        <p className={prose}>looq store is new and small, and one person runs it. You will not find testimonials or ratings here. Judge it on what it does, on the <a href="/pricing" className={link}>price</a> and on the code, which you can read.</p>
      </Block>
      <Block title="Open source">
        <p className={prose}>The storefront, the admin and the platform server are open source under AGPL-3.0, published by the <a href="https://github.com/Looq01" className={link} target="_blank" rel="noopener">Looq01 organisation on GitHub</a>:</p>
        <Bullets items={[
          <a href={GITHUB_URL} className={link} target="_blank" rel="noopener">looq-store: the storefront and admin</a>,
          <a href={GITHUB_SERVER_URL} className={link} target="_blank" rel="noopener">looq-store-server: the platform server</a>,
        ]} />
        <p className={prose}>You can use the hosted version or run your own copy on your own domain.</p>
      </Block>
      <Block title="How it is paid for">
        <p className={prose}>By the hosted plan. There is no commission on orders, and we do not sell your data: the <a href="/privacy" className={link}>Privacy policy</a> says what is collected.</p>
      </Block>
      <Block title="Support">
        <p className={prose}>Support is by e-mail at <a href={`mailto:${SUPPORT_EMAIL}`} className={link}>{SUPPORT_EMAIL}</a>. The <a href="/contact" className={link}>contact page</a> says what to include.</p>
      </Block>
    </Page>
  );
}
