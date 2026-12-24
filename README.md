# Bookspot

## Run on your computer (needs Node.js)
1. `npm install`
2. Create a file named `.dev.vars` containing: `OWNER_PASSWORD=choose-a-long-password`
3. `npm run dev` and open the address it shows.

## Put it online
1. In Cloudflare, open R2 and create a bucket named `bookspot-books`.
2. Push this folder to GitHub.
3. In Cloudflare, create a Pages project from that repository. Build command: `npm run build`. Output folder: `public`.
4. In the project settings, add a secret named `OWNER_PASSWORD` (long and hard to guess), then redeploy.

The R2 connection is set in `wrangler.toml`.
