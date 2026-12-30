// /refunds: cancellation and refunds for the hosted plan, in plain words. Every statement restates "Payments, cancellation and refunds"
// in ../legalText.js (the Terms of service). Change the two together: this page must never promise more or less than the terms do.
import { Block, Bullets, Page, link, prose } from "./parts";
import { SUPPORT_EMAIL } from "../lib";

export default function RefundsPage() {
  return (
    <Page eyebrow="Refunds" title="Refund and cancellation policy" lead="The hosted plan is ₹199 a month and you can cancel at any time. Payments are non-refundable; if something went wrong with your first payment, write to us within 7 days.">
      <Block title="What you are buying">
        <p className={prose}>A month of the hosted looq store plan: your own online shop at an address like yourname.looqstore.com, with its admin. It costs ₹199 a month. That is the whole price and no tax is added to it. <a href="/pricing" className={link}>Pricing</a> lists what is included.</p>
        <p className={prose}>This policy covers what you pay looq store. If you bought something from a shop built on looq store, contact that shop: the sale is between you and the seller, who handles delivery, returns and refunds.</p>
      </Block>
      <Block title="Nothing is shipped">
        <p className={prose}>looq store is a hosted digital service. Your shop is created as soon as your payment is confirmed. There is no physical delivery, so there is no shipping policy.</p>
      </Block>
      <Block title="When you are charged">
        <Bullets items={[
          "The plan is billed monthly in advance, through Razorpay or Dodo Payments depending on the checkout you are offered. Where Dodo Payments takes the payment, Dodo is the merchant of record: it processes the payment and appears as the seller on your receipt.",
          "The first month is a one-time payment by card, UPI or QR, and it opens your shop.",
          "Automatic renewal by card mandate or UPI AutoPay is optional and is set up after that first payment. If you do not set it up, we email you a payment link before each month is due.",
          "If a charge fails, your shop is paused after a short grace period. Your data is kept, and the shop opens again once the payment goes through.",
        ]} />
      </Block>
      <Block title="How to cancel">
        <p className={prose}>Cancel at any time from Plan & billing in your admin. You do not need to write to us.</p>
      </Block>
      <Block title="What happens when you cancel">
        <p className={prose}>Your shop stays open until the end of the month you have paid for, and you are not charged again.</p>
        <p className={prose}>If you also want your account and data deleted, the <a href="/privacy" className={link}>Privacy policy</a> says how to ask and what is deleted.</p>
      </Block>
      <Block title="Whether you can get a refund">
        <p className={prose}>Payments are non-refundable. If something went wrong, write to us within 7 days of your first payment and we will review it case by case. This is not a guarantee of a refund.</p>
        <p className={prose}>Later months are not refunded, except where the law requires it.</p>
      </Block>
      <Block title="How long a refund takes">
        <p className={prose}>If we approve a refund, it goes back to the original payment method through whichever provider took it — Razorpay or Dodo Payments — usually in 5 to 7 working days. Your bank decides how long it takes to appear.</p>
      </Block>
      <Block title="How to get in touch">
        <p className={prose}>Use the contact form on the <a href="/contact" className={link}>contact page</a> (topic: Sales & pricing), or write to <a href={`mailto:${SUPPORT_EMAIL}`} className={link}>{SUPPORT_EMAIL}</a> from the e-mail address on your account.</p>
        <p className={prose}>These are the same terms as in the section "Payments, cancellation and refunds" of the <a href="/terms" className={link}>Terms of service</a>.</p>
      </Block>
    </Page>
  );
}
