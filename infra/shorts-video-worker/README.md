# edujp-video — Video Shorts HLS from Cloudflare R2

A read-only Worker on `workers.dev` that serves our own HLS videos from the R2
bucket `edujp-videos`. No DNS change on ahost is needed.

- R2 free tier: 10 GB storage, 1M writes and 10M reads a month, **egress free**.
- Workers free: 100k requests a day. A 60 s short at 4 s segments is ~17
  requests per view (playlist + segments + poster), and segments are edge-cached.

## One-time setup

1. Cloudflare dashboard → **R2** → enable R2 (needs a payment method on file
   even on the free tier) → **Create bucket** `edujp-videos` (location: Automatic).
2. In this folder:

   ```powershell
   pnpm dlx wrangler@4 login     # opens the browser, approve Cloudflare access
   pnpm dlx wrangler@4 deploy    # prints https://edujp-video.<subdomain>.workers.dev
   ```

3. Check: `https://edujp-video.<subdomain>.workers.dev/health` → `ok`.
4. Backend `.env` (local and VPS):

   ```
   SHORTS_HLS_BASE=https://edujp-video.<subdomain>.workers.dev
   ```

   and restart the backend.

## Adding a video

```powershell
./scripts/shorts-hls-upload.ps1 -Source C:\videos\konbini.mp4 -Folder shorts/konbini-01
```

Then in the admin studio choose **R2**, folder `shorts/konbini-01`, thumbnail
`<SHORTS_HLS_BASE>/shorts/konbini-01/poster.jpg`, add subtitles and publish.

## What the Worker allows

- `GET`/`HEAD`/`OPTIONS` only; keys `folder/name.(m3u8|ts|m4s|mp4|aac|vtt|jpg|webp)`
  with the same folder rule as the backend (`HLS_FOLDER`).
- `Range` and `If-None-Match` are passed to R2 (206 / 304).
- Playlists cache 60 s, everything else a year (`immutable`) — upload a
  changed video under a **new folder** rather than overwriting segments.
- CORS `*` so the web build (hls.js) can fetch it. There is no listing, write
  or delete route.
