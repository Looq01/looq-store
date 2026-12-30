// Questions answered on the landing pages, as plain data: the visible page and its FAQPage JSON-LD both read this, so they can't drift.

export const PAGE_FAQ = {
  pricing: [
    ["Is there a free trial?", "No. The first month is a paid month. If you want to run the software before paying anything, self-host it: that is free."],
    ["Do you take a commission on orders?", "No. There is no fee per order. What your shoppers pay goes to you, through the chat, your UPI ID or your own payment provider."],
    ["Can I cancel?", "Yes, any time, from Plan & billing in your admin. Your shop stays open until the end of the month you have paid for, and you are not charged again."],
    ["Are payments refundable?", "Payments are non-refundable. If something went wrong, write to us within 7 days of your first payment and we will review it case by case. A refund is not guaranteed; the Terms of service have the full wording."],
    ["What happens to my products if I stop paying?", "Your sheet stays in your own Google account, and looq never edits your product columns. The shop stops taking orders, its data is kept, and it opens again when you pay."],
    ["Is self-hosting really free?", "Yes. looq store is licensed under AGPL-3.0 and there is nothing to pay us. You pay for your own server and any services you connect to it."],
  ],
  sheets: [
    ["Do I have to rename my columns?", "No. looq suggests which of your columns is the name, the price and so on, and asks you to confirm anything it is not sure about."],
    ["Does looq change my sheet?", "It never edits your product tabs. It adds its own tabs, whose names start with looq_, and writes orders there."],
    ["How soon does an edit show in the shop?", "Usually within a few minutes. Change a price in the sheet and reload the shop to check."],
    ["Does a WhatsApp order reduce the stock number?", "No. A chat order is not reserved, because the shopper may never send the message or you may not agree the sale. Update the stock in your sheet when you confirm it."],
    ["Do I need a Google Sheet at all?", "No. You can use an Excel or CSV file, connect an existing Medusa store, or add products by hand in the admin."],
  ],
  whatsapp: [
    ["Do I need the WhatsApp Business API?", "No. The shop opens an ordinary WhatsApp chat with your number, so it works with the WhatsApp Business app or regular WhatsApp."],
    ["Can looq see my WhatsApp chats?", "No. looq does not connect to your WhatsApp account. It only prepares the message that the shopper sends from their own phone."],
    ["Is the order confirmed when it arrives?", "No. Treat it as a request: check stock, agree delivery charge and payment in the chat, then confirm."],
    ["What if the shopper does not press send?", "Then you receive no message. A record of the attempted order may still show in your admin as pending, so check for the message before you pack anything."],
    ["Can orders go to Telegram instead?", "Yes. You can switch on WhatsApp, Telegram or both, and the shopper picks."],
  ],
};
