# Contributing to looq-store

Thanks for helping. This repo holds the storefront, the store admin, the marketing site and the shared UI kit. The server lives in [looq-store-server](https://github.com/Mayank06711/looq-store-server).

## Getting set up

The quickest way to see everything running is `docker compose up --build` (see the README). To work on the code:

1. Start the server (see its README). It runs on port 5100 with demo data, so you don't need a sheet.
2. `npm install`, then `npm run dev:storefront`, `npm run dev:admin` or `npm run dev:site`.
3. Before you open a pull request, run `npm run build`. It must pass.

## How to contribute, step by step

### 1. Pick or open an issue

- Look for issues labelled `good first issue` or `help wanted`, or pick an item from the list below.
- For anything bigger than a small fix, **open an issue first** and describe what you want to change. We'll agree on the shape before you write code, so your work doesn't go to waste.
- Comment on the issue to say you're taking it, so two people don't do the same work.

### 2. Fork, clone and branch

```bash
# fork on GitHub first, then:
git clone https://github.com/<your-username>/looq-store.git
cd looq-store
git remote add upstream https://github.com/Mayank06711/looq-store.git
git fetch upstream
git switch -c fix/123-cart-total upstream/main
```

Always branch from the latest `main`. Never work on `main` itself.

### 3. Name your branch

`<type>/<issue-number>-<short-description>`, lowercase, words joined with hyphens. The issue number is optional for tiny changes.

| Type | Use it for | Example |
|---|---|---|
| `feat/` | something new a user can see or use | `feat/88-hindi-storefront` |
| `fix/` | a bug fix | `fix/123-cart-total` |
| `docs/` | docs, README, comments only | `docs/self-host-guide` |
| `refactor/` | code changes that don't change behaviour | `refactor/split-checkout` |
| `test/` | adding or fixing tests | `test/order-modes` |
| `perf/` | faster or lighter, same behaviour | `perf/catalog-cache` |
| `chore/` | tooling, config, dependencies | `chore/bump-vite` |

### 4. Write commits the way this repo does

- One logical change per commit. Several small commits are better than one huge one.
- The message is a plain sentence in the imperative, starting with a capital letter, no full stop: **"Fix the cart total when a coupon is removed"**, not "fixed stuff" or "feat: cart".
- An optional area prefix helps in a busy log: **"Admin: show the sheet name on the Source page"**.
- If it needs explaining, leave a blank line and add a short body: *why* the change, not a replay of the diff.
- Reference the issue in the body: `Fixes #123`.
- Don't commit secrets, `.env` files, build output or large media.

### 5. Keep your branch up to date (no merge commits)

We keep a straight, linear history. Update your branch by rebasing, not merging:

```bash
git fetch upstream
git rebase upstream/main
# fix any conflicts, then
git push --force-with-lease
```

Before asking for review, tidy up "fix typo" / "wip" commits with `git rebase -i upstream/main` (squash or fixup).

### 6. Check your work

```bash
npm install
npm run build          # every app must build
```

- Check every screen you touched at **390 px wide and on desktop**. Nothing should scroll sideways, and keyboard focus must be visible.
- If you changed the marketing site, the build also prerenders every page and checks every blog post: read any error it prints.

### 7. Open the pull request

- Push your branch to your fork and open a pull request against **`main`** of `Mayank06711/looq-store`.
- **Title:** the same style as a commit message, e.g. "Fix the cart total when a coupon is removed".
- **Description:** fill in the template: what changed, why, how you tested it, and `Fixes #123`.
- **Screenshots** for any UI change, on a phone (390 px wide) and on desktop.
- Keep it small and focused. If it grows past roughly 400 changed lines, split it.
- Open it as a **Draft** if you want early feedback.
- If your change needs a matching change in [looq-store-server](https://github.com/Mayank06711/looq-store-server), open both and link them to each other.

### 8. Review and merge

- A maintainer reviews, usually within a few days. Reply to every comment, push fixes as new commits while in review, and say when it's ready again.
- The build and tests must pass.
- We merge with **rebase or squash**, so `main` stays linear. You don't need to do anything for that.
- After it's merged, delete your branch and pull `main`.

## What you can help with

looq store is for sellers who run their business from a phone and a spreadsheet. Good first picks are marked *(small)*. Open an issue before you start on a bigger one, so we can agree on the shape.

**In this repo (what people see)**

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
- **Both apps only import `@looq-store/shared`.** They never import each other.

## Reporting bugs and security issues

Open a GitHub issue for bugs. Please don't open public issues for security problems: see [docs/SECURITY.md](docs/SECURITY.md).

## Licence

By contributing you agree that your work is released under the [AGPL-3.0](LICENSE), the same licence as the rest of the project.
