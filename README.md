# Fatomate

Privacy-first browser extension that automates Facebook clean-up from a side panel: unlike pages, leave groups, manage friend requests, unfollow and delete activity in bulk. Everything runs locally in your browser.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

- Chrome Web Store: https://chromewebstore.google.com/detail/fatomate/clghabkjkpncdblnobokhhhmfdidigdg
- Website and web dashboard: https://fatomate-production.up.railway.app ([source](https://github.com/fabwaseem/automate-facebook-web))

## Features

- Activity log manager: view and bulk-delete activity history
- Unlike pages, leave groups, unfollow, unfriend
- Friend requests: manage incoming and outgoing requests in bulk
- Configurable delays and batch sizes, with progress tracking
- Runs in the browser and talks to Facebook directly; an optional login connects the extension to the web dashboard so activity can be logged

## Install

Use the Chrome Web Store link above, or build it yourself:

```bash
git clone https://github.com/fabwaseem/fatomate.git
cd fatomate
npm install
cp .env.example .env     # set VITE_API_URL to the web dashboard URL
npm run build
```

Then open `chrome://extensions/`, enable Developer mode, choose "Load unpacked" and select the `dist` folder. Open Facebook, click the Fatomate icon to open the side panel and pick an action.

## Development

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev build with hot reload |
| `npm run build` | Type-check and build the extension |

Stack: React 18, TypeScript, Vite, Manifest V3 (side panel, service worker, content scripts). Firefox uses Manifest V2 through conditional keys in `src/manifest.json`.

Layout: `src/background.ts` (service worker), `src/content.ts` and `src/inject.ts` (page scripts), `src/lib/fb-api.ts` and `src/lib/fb-actions.ts` (Facebook requests and automation), `src/pages/` (side-panel screens).

## Environment

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Base URL of the [web dashboard](https://github.com/fabwaseem/automate-facebook-web) used for sign-in and activity logging |

## Disclaimer

Automating actions on Facebook may conflict with its terms. Use sensible delays and your own judgement; the software is provided as is.

## License

MIT, see [LICENSE](LICENSE).

Built by [Waseem Anjum](https://fabwaseem.com).
