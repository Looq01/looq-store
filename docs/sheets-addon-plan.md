# Google Sheets add-on: plan (not built)

Status: plan only, written 27 December 2026. Nothing is built. It needs the owner's approval first.

## Goal

A free listing in Google Workspace Marketplace, so a seller who keeps products in a Google Sheet can turn
that sheet into a looq store shop from inside Sheets.

Not checked: how much search traffic a Marketplace listing gets, or where it would rank. Treat that as a
hypothesis to measure, not a promise.

## What version 1 does

A card in the Sheets side panel with three buttons:

1. **Add shop columns.** Adds a new tab with the headers looq reads (Product ID, Item Name, Category, Price,
   MRP, Size, Stock, Photo, Description) and two example rows, clearly marked as examples.
2. **Check this sheet.** Reads the open tab and lists rows with no name, no price, a price that is not a
   number, a repeated Product ID and size, or a photo link that is not a web address. Nothing leaves the sheet.
3. **Make my shop.** Opens the looq store admin on the "Connect Google Sheet" step. The owner signs in and
   picks the sheet with Google Picker, which is the flow that exists today.

It does not sync, take orders or store data of its own. The server already reads the sheet after the
existing connect step.

## Permissions

| Scope | Where | Why |
|---|---|---|
| `spreadsheets.currentonly` | add-on | Add the template tab and check the open sheet. Only the open file. |
| `drive.file`, `openid`, `email` | already used by the web "Connect Google Sheet" flow | Read the one sheet the owner picks, and write only `looq_` tabs. |

`drive.file` is already what the web flow asks for (`CONNECT_SCOPES` in
`looq-store-server/src/sources/gsheetOauth.ts`). The add-on does not need to ask for it in version 1.

Google's scope pages mark `drive.file` as non-sensitive. I did not find a page stating the class of
`spreadsheets.currentonly`; the Cloud Console shows it when the scope is added. Check that before promising
a timeline. Do not add `spreadsheets` (all sheets): Google marks it sensitive and it is not needed.

### Possible version 2: connect without leaving Sheets

A Workspace add-on can ask for `drive.file` on the open spreadsheet
(`CardService.newEditorFileScopeActionResponseBuilder().requestFileScopeForActiveDocument()`, with
`onFileScopeGrantedTrigger`). If the add-on and the web client share one Cloud project, the server may then
be able to read that file with the owner's existing connection. **This is unverified.** Build a half-day
prototype before planning around it. The same prototype should test whether Google Picker can open with the
current sheet already selected.

## Steps to publish

1. Use the same Google Cloud project as the web connect flow. Set the OAuth consent screen to External and
   In production.
2. Verify `looqstore.com` in Google Search Console. Home page, privacy policy and terms must be on it.
3. Add the scopes, then complete OAuth verification (brand, and scope review if the Console marks any scope
   sensitive: that needs a written reason per scope and an unlisted YouTube demo video).
4. Enable the Google Workspace Marketplace SDK and fill in the store listing. Public or private cannot be
   changed after publishing, so choose Public.
5. Test as an unpublished deployment, then submit for review.

### What the review typically requires

- Narrowest scopes that work, matching between the consent screen, manifest and Marketplace SDK.
- App name up to 50 characters, with no Google product name in it, matching the consent screen.
- Icons 32×32 and 128×128 (square, transparent), card banner 220×140, 1 to 10 screenshots (1280×800
  recommended).
- Working terms, privacy policy and support links. A test account if the reviewer needs one.
- A finished app. Common rejections: consent screen left in Testing, broken links, weak graphics,
  trademark misuse.

Google says Marketplace review typically takes several days, and sensitive scope verification can take up
to 10 days.

Sources, read 27 December 2026:

- https://developers.google.com/workspace/marketplace/how-to-publish
- https://developers.google.com/workspace/marketplace/about-app-review
- https://developers.google.com/workspace/marketplace/create-listing
- https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification
- https://developers.google.com/workspace/add-ons/concepts/workspace-scopes

## Effort (my estimate, not measured)

| Work | Time |
|---|---|
| Prototype: file access and Picker preselection | 0.5 day |
| Add-on: card, template tab, sheet check, tests | 2 to 3 days |
| Admin: a link that lands on the connect step | 0.5 day |
| Listing: icons, banner, screenshots, demo video, privacy text | 1 day |
| **Build total** | **4 to 5 days** |
| Review, allowing for one rejection and resubmission | 2 to 4 weeks of waiting |

Ongoing: answering support mail and keeping up with Google policy changes.

## Before submitting

- Add a short section to the privacy policy: what the add-on reads (the open sheet only), that the check runs
  inside Google, and that data is sent to looq only after the owner connects the sheet. Include a statement
  that use of Google data follows the Google API Services User Data Policy.
- Decide who answers `support@looqstore.com`, and confirm the mailbox receives mail.

## Draft listing text

**App name** (39 of 50 characters): looq store: shop from your spreadsheet

**Short description** (under 200 characters):
Turn your product list into an online shop with its own link. Orders reach you on WhatsApp or Telegram.

**Detailed description:**

Keep your products in a spreadsheet, the way you already do, and give your buyers a shop link.

What the add-on does:
- Adds a tab with the columns a shop needs.
- Checks your list for missing names, prices and repeated product IDs.
- Takes you to looq store to connect the sheet and open your shop.

In your shop, buyers browse products, pick a size and send you the order on WhatsApp or Telegram. You can
also take cash on delivery or your own UPI, Razorpay or Stripe. looq never holds your money.

Price: the add-on is free. A hosted looq store shop is ₹199 a month with no tax added and no fee per order.
There is no free trial. You can also run looq store yourself for free; it is open source (AGPL-3.0).

Good to know: looq store is new and built by one person in India. It does not book couriers. A custom domain
is available only if you self-host.

**Category:** Business tools (confirm against the list in the listing form).

**Screenshots to take:** the side card with its three buttons, the sheet check result, the connect step, a
sample shop on a phone, the WhatsApp order message.
