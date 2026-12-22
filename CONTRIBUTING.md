# Contributing to looq-store

Thanks for helping. This repo holds the storefront, the store admin, the marketing site and the shared UI kit. The server lives in [looq-store-server](https://github.com/Mayank06711/looq-store-server).

## Getting set up

1. Start the server (see its README). It runs on port 5100 with demo data, so you don't need a sheet.
2. `npm install`, then `npm run dev:storefront`, `npm run dev:admin` or `npm run dev:site`.
3. Before you open a pull request, run `npm run build`. It must pass.

## What we look for

- **Plain words.** Shop owners are not developers. Write "Browser tab icon", not "favicon"; "Product ID", not "handle".
- **Phone first.** Check every screen at 390 px wide and on desktop. Nothing should scroll sideways.
- **Small pull requests.** One change per pull request, with a short note on what and why, and a screenshot for UI changes.
- **Both apps only import `@looq-store/shared`.** They never import each other.

## Reporting bugs and security issues

Open a GitHub issue for bugs. Please don't open public issues for security problems: see [docs/SECURITY.md](docs/SECURITY.md).

## Licence

By contributing you agree that your work is released under the [AGPL-3.0](LICENSE), the same licence as the rest of the project.
