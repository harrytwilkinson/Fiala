#!/bin/sh
# Compile scripts/build-pages.ts (it renders the app's React screens), then run it. Extra arguments go to Vite,
# e.g. `npm run pages -- --mode store`.
set -e
out=node_modules/.fiala-pages
npx vite build --ssr scripts/build-pages.ts --outDir "$out" --emptyOutDir --logLevel warn "$@"
node "$out/build-pages.js"
