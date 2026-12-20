# CAIRN — web client

Frontend for CAIRN. Phase 0 contains the design system foundation and the public landing page.

## Commands

```bash
npm install       # install dependencies
npm run dev       # start the dev server (http://localhost:5173)
npm run build     # type-check and build for production into dist/
npm run preview   # serve the production build (http://localhost:4173)
npm run lint      # lint with oxlint
```

## Structure

```
src/
  app/            router and root layout
  components/
    brand/        CAIRN logo mark, app icon and wordmark (markPaths.ts holds the SVG geometry)
    layout/       floating header, sky backdrop, footer, theme toggle
    ui/           primitives: Button, ArrowLink, Container, Section, Badge, IconTile, SectionHeader
  config/site.ts  routes, navigation, and pages planned for later phases
  features/
    landing/      landing page sections, content data and the dashboard preview
  lib/            small utilities (class names, theme)
  pages/          status pages (in-progress pages, 404)
  styles/         design tokens and global styles
```

## Design system

- Colour tokens live in `src/styles/index.css` as CSS variables (`--canvas`, `--ink`, `--accent`, ...)
  and are exposed to Tailwind as `bg-canvas`, `text-ink`, etc. Light, dark and the navy
  `tone-inverse` band are all defined there, so components never use raw hex values.
- Desktop layouts start at 992px (`lg`). Every page uses the shared `container-page` width.
- Motion is CSS-only and disabled under `prefers-reduced-motion`.

Pages linked from the navigation but not built yet render an explicit "In progress" page.
