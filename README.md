# LoanAssay

LoanAssay explores document verification for SME lending teams in Bangladesh. The [English](https://tanzir71.github.io/loanassay/) and [Bangla](https://tanzir71.github.io/loanassay/?lang=bn) landing pages show how a credit officer could review a file and trace a risk grade to its evidence.

This is a **design preview** with fictional cases. The setup prompt illustrates a planned installation. The repository contains no banking backend, Docker deployment or live LOS connection. Use sample data only.

## Local development

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Open [the landing page](http://localhost:5173/loanassay/). Use the language button or add `?lang=bn` to the URL.

```sh
npm run typecheck
npm run build
npm run preview
```

Vite builds the site in `dist/` and previews it at [localhost:4173/loanassay/](http://localhost:4173/loanassay/).

## Source

- `src/landing/` contains the two locales and the setup prompt.
- `src/tokens.css` and `src/components/` define the shared styles and React components.
- `public/screens/` contains the sample case, queue, dashboard, access and field mapping screens.

## [Component library](https://tanzir71.github.io/loanassay/storybook/)

Run `npm run storybook` to browse the stories on port 6006, or `npm run build-storybook` to build a standalone copy in `storybook-static/`.

The examples in `src/stories/` cover brand and type, buttons, tags, CIB classes, case tabs, charts, ratings, field mapping, permissions and both landing pages. Use the arrow keys, Home and End to move between case tabs. The file picker example only displays a local count.

## Licence

[Apache 2.0](LICENSE). IBM Plex Sans, IBM Plex Mono and Hind Siliguri are bundled locally under their [font licences](public/fonts/).
