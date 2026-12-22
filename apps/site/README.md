# looq store: marketing site

The public landing page for looq store (`npm run dev:site`, http://localhost:5175). Static, except the `/signup` page, which calls the platform API.

- The "Start free" buttons go to `/signup` (`src/Signup.jsx`). `VITE_API_URL` sets the platform API it talks to (default https://api.looqstore.com).
- Sections: hero with the animated store film, works-with marquee, the problem, how it works (3 animated steps),
  getting paid (WhatsApp / Telegram / UPI QR / own gateway), AI assistant, a live branding playground, the product tour
  video, open source and self-hosting, pricing, FAQ.
- `public/media/looq-store-demo.{mp4,webm}` is the recorded product tour (real admin + storefront), with
  `looq-store-poster.jpg`.
- Hosted stores live on a looq subdomain (`name.looq.app`); your own domain needs self-hosting.
