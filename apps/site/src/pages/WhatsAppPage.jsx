// /whatsapp-online-store: one order followed from the shop link to the seller's chat, and how the money moves.
import { Block, Bullets, Page, Questions, StartCta, Steps, Table, link, prose } from "./parts";
import { PAGE_FAQ } from "./content";

// The default message a shop sends (the owner can rewrite it in the admin). Values below are made up.
const EXAMPLE_MESSAGE = `Hi Mira Studio, I would like to order.
Order no: LQ-7F3K2A

1 x Linen kurta (M) - ₹899

Total: ₹899

Name: Asha
Phone: (shopper's number)
Address: (shopper's address)

Order details: (link)`;

export default function WhatsAppPage() {
  return (
    <Page eyebrow="WhatsApp orders" title="How an order gets from your shop to your WhatsApp" lead="Your products sit on a shop page with prices and photos. When someone wants to buy, the order arrives in your WhatsApp as one written message, instead of a string of 'price?' and 'which size?' replies.">
      <Block title="What the shopper does">
        <Steps items={[
          ["Opens your link", "from your Instagram bio, a status or a message, and picks a product and size."],
          ["Taps Buy now", "and types their details. You choose whether name, phone, address and a note are required, optional or not asked."],
          ["Taps Send on WhatsApp.", "WhatsApp opens with the message already written."],
          ["Presses send.", "Nothing reaches you until they do."],
        ]} />
      </Block>
      <Block title="The message you receive">
        <p className={prose}>An example with made-up details. You can change the wording in your admin.</p>
        <pre className="mt-5 overflow-x-auto whitespace-pre-wrap rounded-card border border-border bg-white p-5 font-inter text-[15px] leading-7 text-ink">{EXAMPLE_MESSAGE}</pre>
        <p className={prose}>The order is also listed in your admin as pending. If your products come from a Google Sheet, it can be written to the sheet's looq_orders tab too.</p>
      </Block>
      <Block title="How you get paid">
        <p className={prose}>looq store does not hold your shoppers' money and takes no commission. Pick what suits your orders:</p>
        <Table label="Ways to get paid" head={["Way", "What the shopper does", "Who confirms payment"]} rows={[
          ["Agree it in chat", "Pays however you both agree, including cash on delivery", "You"],
          ["Your UPI ID", "Pays from any UPI app to your ID. On a phone the app opens with the amount filled in", "You, in your bank or UPI app"],
          ["Your payment link", "Pays on your provider's page", "You, in your provider's dashboard"],
          ["Your Razorpay or Stripe keys", "Pays by the methods your account accepts", "Your provider, once its webhook is set up"],
        ]} />
        <p className={prose}>Never ship on a payment screenshot alone. The guide to <a href="/blog/sell-on-whatsapp-without-payment-gateway-india" className={link}>selling on WhatsApp without a payment gateway</a> covers the risks, and <a href="/blog/upi-mdr-2026-small-online-sellers" className={link}>the UPI fee explainer</a> covers what UPI costs a small merchant.</p>
      </Block>
      <Block title="Setting it up">
        <Bullets items={[
          "Enter your WhatsApp number, with the country code, in your admin. This switches on chat orders.",
          "Place a test order from your own phone and read the message you get.",
          "Put your shop link where buyers already ask you for prices.",
        ]} />
      </Block>
      <Block title="What it does not do">
        <Bullets items={[
          "It does not reply to shoppers or send WhatsApp messages for you.",
          "It does not create a catalogue inside WhatsApp.",
          "It does not check that a chat or UPI payment arrived.",
          "It does not reserve stock for a chat order.",
          "It is not available when your products come from a Medusa store. Those shops use the standard checkout.",
        ]} />
      </Block>
      <Block title="Questions about WhatsApp orders">
        <Questions items={PAGE_FAQ.whatsapp} />
        <p className={prose}>Your products can come from a sheet: see <a href="/google-sheets-online-store" className={link}>how to set up a Google Sheet as a shop</a>. Costs are on the <a href="/pricing" className={link}>pricing page</a>.</p>
      </Block>
      <StartCta id="whatsapp-page-signup" title="Give your buyers one link" text="The hosted plan is ₹199 a month plus GST with no fee per order." />
    </Page>
  );
}
