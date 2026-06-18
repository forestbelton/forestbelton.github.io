// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import remarkMath from "remark-math";
import rehypeMathjax from "rehype-mathjax/svg";

import fs from "node:fs";

import { SITE } from "./src/consts.js";

export default defineConfig({
  site: SITE.url,
  integrations: [sitemap()],
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeMathjax],
    shikiConfig: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
      langs: [
        // RGBDS / RGBASM (Game Boy Z80 assembly). Tags: rgbasm, gbz80, rgbds.
        JSON.parse(
          fs.readFileSync("./grammars/rgbasm.tmLanguage.json", "utf-8"),
        ),
      ],
      wrap: false,
    },
  },
});
