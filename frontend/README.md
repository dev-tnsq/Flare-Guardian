# Flare Guardian — frontend

Next.js dashboard + landing page. See the [root README](../README.md) for the full
architecture and live Coston2 deployment addresses.

```bash
npm install
npm run dev      # localhost:3000 — landing page at /, working app at /dashboard
npm run build
npm run lint
```

Requires the backend (`../backend`) running on `:8787` and `.env.local` filled in with the
deployed contract addresses (see `.env.example`).
