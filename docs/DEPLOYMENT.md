# Hosting the demo as a static site

The demo is a static single-page app. `npm run build` produces a `dist/` folder that any static file host can serve. It needs no server code, database, environment variables or secrets.

**Nothing has been deployed.** Publishing the demo anywhere, even privately, needs the owner's approval first. This guide covers only how to host this demo. It is not a recommendation for production infrastructure.

## Build

```sh
npm ci            # exact dependency versions from package-lock.json
npm run build     # type-checks, then writes dist/
npm run preview   # optional: serve dist/ locally on http://localhost:4173 to check it
```

`dist/` contains:
- `index.html`
- `favicon.svg`
- `assets/`: hashed JS and CSS chunks and the fonts

Files in `assets/` can be cached for a long time, because their names change whenever their content does. `index.html` should not be cached, so that visitors pick up new releases.

## The one host requirement: fall back to `index.html`

The app uses browser-history routes such as `/student/classes/ses-…`. When someone reloads such a page or opens a shared link, the host must answer **any unknown path with `index.html`**, with status 200, and leave real files in `assets/` alone. The app then shows the right screen, or its own *Page not found* page.

Example configuration for common hosts. Use only the one for the chosen host:

**Netlify**: put this in `public/_redirects` (Vite copies it into `dist/`):
```
/*    /index.html   200
```

**Vercel**: `vercel.json`:
```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

**nginx**:
```nginx
location / {
  try_files $uri $uri/ /index.html;
}
location /assets/ {
  add_header Cache-Control "public, max-age=31536000, immutable";
}
```

**Apache** (`.htaccess`):
```apache
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ /index.html [L]
```

Hosts that serve only plain files (with no rewrites) will show their own 404 page when a deep link is reloaded. Start the demo from the root URL on such hosts.

## Hosting under a sub-path

The build assumes the site lives at the domain root (`/`). To serve it from a sub-path such as `https://example.com/tla-demo/`:
- build with `npx vite build --base=/tla-demo/`;
- point the host's fallback at `/tla-demo/index.html`.

The router's base path would also need to be set to match. That has **not** been done or tested, so prefer hosting at a root (a subdomain works).

## Data and privacy behaviour
- All demo data lives in the visitor's own browser (localStorage), separately on each browser and device. Visitors do not see each other's changes.
- The first visit creates fictional data around that day's Toronto date. *Reset demo data* (on the sign-in page or in Admin → Demo settings) restores it.
- Clearing site data, or a private window, starts fresh.
- The app makes no network calls beyond loading its own files: no analytics, no third-party fonts (they are bundled) and no APIs.
- The demo sign-in is **not security**: its fictional accounts and password are documented, and the check runs in the browser. Anyone with the link can use every portal. Share the link only with the intended audience.

## Check after publishing
1. Open the root URL: the sign-in page shows the "Demo environment" label.
2. Sign in with the **Admin** demo account, open a student, then **reload**: the same page should come back (this confirms the fallback).
3. Open a made-up path such as `/nothing-here`: the app's *Page not found* page should appear.
4. Open the browser console: there should be no errors.
5. Run *Reset demo data* once before presenting.
