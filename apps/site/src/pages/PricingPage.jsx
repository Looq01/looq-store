// /pricing: what you pay, when you pay it, and what the price does not cover.
import { Pricing } from "../sections";
import { Block, Bullets, Page, Questions, StartCta, Steps, Table, link, prose } from "./parts";
import { PAGE_FAQ } from "./content";

export default function PricingPage() {
  return (
    <Page eyebrow="Pricing" title="What looq store costs" lead="The hosted plan is ₹199 a month, with no fee per order. If you would rather run it yourself, the software is free. This page covers what you pay, when you pay it and what is not included.">
      <Pricing head={false} />
      <Block title="How paying works">
        <Steps items={[
          ["Sign up.", "Choose your shop name and address and confirm your e-mail. The address is held for you and nothing has been charged yet."],
          ["Pay for the first month once.", "Pay by card, UPI or QR. It is a single payment, with no auto-debit and no mandate. Your shop goes live when the payment is confirmed."],
          ["Choose how to renew.", "Set up automatic renewal with a saved card or UPI AutoPay, or skip it and pay each month from the link we e-mail you. If you set it up while a month is already paid for, the first automatic charge happens when that month ends."],
          ["If a month is not paid,", "the shop keeps working for 3 more days. After that it stops taking orders until you pay. Your products and data are kept."],
        ]} />
      </Block>
      <Block title="What the monthly price does not cover">
        <Table label="Costs outside the hosted plan" head={["Cost", "When it applies", "Who you pay"]} rows={[
          ["Payment gateway fees", "Only if you connect Razorpay, Stripe or a payment link", "Your payment provider, at its own rates"],
          ["Delivery", "Every order you ship. There is no built-in courier service", "Your courier"],
          ["Your own domain", "The hosted plan uses yourname.looqstore.com. Your own domain needs self-hosting", "Your domain registrar"],
          ["More AI replies or more shops", "Above 1,000 AI replies a month, or several shops", "Write to us first"],
          ["A server", "Only when you self-host, plus an AI model key if you want one", "The providers you choose"],
        ]} />
        <p className={prose}>Your own time is a cost too: with chat orders you answer the shopper and check each payment yourself. <a href="/whatsapp-online-store" className={link}>See how a WhatsApp order works</a> before you decide.</p>
      </Block>
      <Block title="Paying from outside India">
        <p className={prose}>The price card shows the amount converted into your currency. The charge itself is ₹199 in Indian rupees, so your bank does the conversion. It may show as an international payment and your bank may add its own fee.</p>
      </Block>
      <Block title="Questions about billing">
        <Questions items={PAGE_FAQ.pricing} />
        <p className={prose}>The full wording is in the <a href="/terms" className={link}>Terms of service</a>. For anything else, <a href="/contact" className={link}>contact us</a>.</p>
      </Block>
      <Block title="Compare before you pay">
        <p className={prose}>A monthly price is only part of the bill. These guides show the sums with their sources:</p>
        <Bullets items={[
          <a href="/blog/true-cost-of-selling-online-india-2026" className={link}>The true cost of selling online in India, with a worked example</a>,
          <a href="/blog/dukaan-instamojo-zoho-commerce-looq-store-compared" className={link}>Dukaan, Instamojo, Zoho Commerce and looq store compared</a>,
          <a href="/blog/shopify-vs-looq-store-india" className={link}>Shopify and looq store, including where Shopify is the better choice</a>,
        ]} />
      </Block>
      <StartCta id="pricing-page-signup" title="Ready to open your shop?" text="Pick a name and an address. You pay for the first month after you confirm your e-mail." />
    </Page>
  );
}
