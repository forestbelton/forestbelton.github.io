// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import remarkMath from "remark-math";
import rehypeMathjax from "rehype-mathjax/svg";

// import fs from "node:fs"; // uncomment to load a custom grammar (see below)

import { SITE } from "./src/consts.js";

export default defineConfig({
  site: SITE.url,
  integrations: [sitemap()],
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeMathjax],

    // Shiki highlights code at build time (no client JS). It uses TextMate
    // grammars, so any language with a *.tmLanguage.json grammar works.
    shikiConfig: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },

      // To add a language Shiki doesn't bundle, drop its TextMate grammar in
      // grammars/ and register it here. Example:
      //
      //   langs: [
      //     JSON.parse(fs.readFileSync("./grammars/mylang.tmLanguage.json", "utf-8")),
      //   ],
      //
      // See grammars/README.md for details.
      langs: [],

      wrap: false,
    },
  },
});
