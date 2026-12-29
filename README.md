# ᗪᗩᖇᗩᑎᎥƳᗩ — 3D / Analytics Portal

پورتال سه‌بعدی مستندات و تحلیل کمی ᗪᗩᖇᗩᑎᎥƳᗩ (Vite + React + TypeScript + Three.js)، ساخته‌شده در Google AI Studio.

Live: https://daraniyaproject.github.io/daraniya-docs/

The old address https://daraniyaproject.github.io/daraniya-portal/ now redirects here.

The site is self-contained: volume texts, chart data and artwork are served from the same deployment (`public/data/`, `public/assets/`). The originals stay on `main` of `daraniyaproject/daraniya-docs`. The previous docs site is archived on branch `archive/old-site` and tag `old-site-2026-12-29` of that repo.

## Development

```bash
npm install
npm run dev
npm run build   # output in dist/
```

## Deploy

The live site is the `gh-pages` branch of `daraniyaproject/daraniya-docs` (GitHub Pages source: branch `gh-pages`, folder `/`).

```bash
npm run build
# in a checkout of daraniyaproject/daraniya-docs on branch gh-pages:
git rm -rq .
cp -r /path/to/app/dist/. .
touch .nojekyll
git add -A
git -c user.name=daraniyaproject -c user.email=360962507+daraniyaproject@users.noreply.github.com commit -m "Deploy portal"
git push origin gh-pages
```

Do not push to `main` of `daraniya-docs` for deploys, and do not switch its Pages source back to GitHub Actions: the old workflow on `main` would republish the old site.

ᗪᗩᖇƳOᑌᔕᕼ.ᖇ
