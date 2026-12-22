# Contributing to looq-store

Thanks for helping. This repo holds the storefront, the store admin, the marketing site and the shared UI kit. The server lives in [looq-store-server](https://github.com/Mayank06711/looq-store-server).

## Getting set up

The quickest way to see everything running is `docker compose up --build` (see the README). To work on the code:

1. Start the server (see its README). It runs on port 5100 with demo data, so you don't need a sheet.
2. `npm install`, then `npm run dev:storefront`, `npm run dev:admin` or `npm run dev:site`.
3. Before you open a pull request, run `npm run build`. It must pass.

## What you can help with

looq store is for sellers who run their business from a phone and a spreadsheet. Good first picks are marked *(small)*. Open an issue before you start on a bigger one, so we can agree on the shape.

**In this repo (what people see)**

- **Sign-up flow.** A shop owner should be able to create a shop from the site in a few taps: name, sheet link, a look. The server API exists (`PLATFORM_SIGNUP`); the screens don't.
- **Order inbox that AI fills.** A simple list where the owner sees what the AI already answered and only handles what needs them.
- **Product photo helper.** Take one phone photo and get clean product images (background removed, light fixed). Start with the upload and preview screens.
- **More ready-made looks** *(small)*. New presets in `apps/admin/src/lib/storefront.js`, checked on phone and desktop.
- **Translations.** Hindi first, then other Indian languages, for both the shop and the admin.
- **Plain-words pass** *(small)*. Find any word a shop owner wouldn't use and suggest a better one.
- **Accessibility checks** *(small)*. Keyboard paths, screen reader labels, contrast in every look.

**In the server** ([looq-store-server](https://github.com/Mayank06711/looq-store-server/blob/main/CONTRIBUTING.md)): Tally and other connectors, AI replies on WhatsApp and Telegram, MCP ordering, and more.

## What we look for

- **Plain words.** Shop owners are not developers. Write "Browser tab icon", not "favicon"; "Product ID", not "handle".
- **Phone first.** Check every screen at 390 px wide and on desktop. Nothing should scroll sideways.
- **Small pull requests.** One change per pull request, with a short note on what and why, and a screenshot for UI changes.
- **Both apps only import `@looq-store/shared`.** They never import each other.

## Reporting bugs and security issues

Open a GitHub issue for bugs. Please don't open public issues for security problems: see [docs/SECURITY.md](docs/SECURITY.md).

## Licence

By contributing you agree that your work is released under the [AGPL-3.0](LICENSE), the same licence as the rest of the project.
