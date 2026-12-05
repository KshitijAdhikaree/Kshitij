# Portfolio

A Next.js Pages Router portfolio for software projects, photography, and film.

## Development

Use Node.js 20 or later and npm. Run `npm ci`, then `npm run dev` and open http://localhost:3000. Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` before shipping. Run `npx playwright install chromium` once before browser tests. The incremental type check covers the content data models. The production server runs with `npm start` after a build. Set `NEXT_DIST_DIR` to use a separate build directory when a development server is running.

## Structure and content

Each file in `src/pages` owns its route. Page layouts live in `src/components/Reference*`, with shared navigation, dialogs, theme and viewer components alongside them. `src/data/work.js` holds project records; published records generate `/work/[slug]` pages at build time. Photography, video and site contact data live in the other files in `src/data`. Images and the résumé live in `public`.

Global styles are in `src/styles`; theme colors use CSS custom properties. Keep mobile and reduced-motion behavior when changing layouts. External video is loaded only when selected.

## Deployment

Deploy with a Node-compatible Next.js host or an adapter that supports Next.js image optimization. Review the host's runtime configuration, environment variables and dependency advisories before deployment. Do not commit secrets. No application API keys are required by the current source.
