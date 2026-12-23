import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode, isSsrBuild }) => ({
  // Relative base so the build works at any path, e.g. GitHub Pages
  // (https://<user>.github.io/<repo>/) or a custom domain root.
  base: "./",
  plugins: [react()],
  define: {
    // Three flavours (see NATIVE.md). Literal booleans let the bundler drop the
    // code as well as the UI:
    //   default              everything
    //   --mode store         the plain converter, but nothing tied to a named drug, and no Fiala Plus
    //   --mode no-converter  neither, in case App Review objects to the converter
    __CONVERTER__: JSON.stringify(mode !== "no-converter"),
    __FULL__: JSON.stringify(mode !== "store" && mode !== "no-converter"),
    // Its own switch, so Plus can go into the store builds once it's sold through Apple's and Google's payments.
    __PLUS__: JSON.stringify(mode !== "store" && mode !== "no-converter"),
  },
  build: isSsrBuild
    ? { copyPublicDir: false } // scripts/build-pages.ts, compiled to run in Node
    : {
        manifest: true, // tells scripts/build-pages.ts which files to link to
        rolldownOptions: { input: ["index.html", "src/site/site.ts"] },
      },
}));
