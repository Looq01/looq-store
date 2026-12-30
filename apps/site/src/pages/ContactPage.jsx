// /contact: support is by e-mail, with the existing contact form as a second way in.
import { EnvelopeSimple } from "@phosphor-icons/react";
import { Block, Bullets, Page, link, prose } from "./parts";
import { Container, CtaButton } from "../ui";
import { SUPPORT_EMAIL } from "../lib";

export default function ContactPage() {
  return (
    <Page eyebrow="Contact" title="Contact looq store" lead="Support is by e-mail. Write about your shop, billing, a problem you hit or something you wish it did.">
      <Container className="mt-10 max-w-[860px]">
        <div className="rounded-card border border-border bg-white p-6">
          <p className="text-[15px] text-ink-muted">E-mail</p>
          <p className="mt-1 break-all text-[24px] font-extrabold tracking-[-0.02em]"><a href={`mailto:${SUPPORT_EMAIL}`} className={link}>{SUPPORT_EMAIL}</a></p>
          <CtaButton href={`mailto:${SUPPORT_EMAIL}`} data-contact="" data-cta="contact-page-form" variant="ghost" icon={EnvelopeSimple} className="mt-5">Use the contact form</CtaButton>
        </div>
      </Container>
      <Block title="What to include">
        <Bullets items={[
          "Your shop address, such as yourname.looqstore.com, and the e-mail you signed up with.",
          "What you were doing, what you expected and what happened instead.",
          "A screenshot if there is an error message.",
          "Never send passwords, card numbers or secret payment keys.",
        ]} />
      </Block>
      <Block title="Billing and refunds">
        <p className={prose}>You can cancel from Plan & billing in your admin without writing to us. For a payment that went wrong, write within 7 days of your first payment; payments are otherwise non-refundable, as the <a href="/terms" className={link}>Terms of service</a> explain. <a href="/pricing" className={link}>Pricing</a> explains how renewals work.</p>
      </Block>
      <Block title="Deleting your data">
        <p className={prose}>Ask by e-mail from the address on your account. The <a href="/privacy" className={link}>Privacy policy</a> says what is deleted and when.</p>
      </Block>
      <Block title="Bought something from a shop built on looq store?">
        <p className={prose}>Contact that shop about your order, delivery or refund. The sale is between you and the seller, and for chat orders looq store never handles the money.</p>
      </Block>
      <Block title="Found a bug in the code?">
        <p className={prose}>The source is public under the <a href="https://github.com/Looq01" className={link} target="_blank" rel="noopener">Looq01 organisation on GitHub</a>. Open an issue for bugs; <a href="/about" className={link}>about looq store</a> lists the two repositories. For a security problem, don't open a public issue: use <a href="https://github.com/Looq01/looq-store/security" className={link} target="_blank" rel="noopener">GitHub's private vulnerability report</a>.</p>
      </Block>
    </Page>
  );
}
