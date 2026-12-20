import vue from "@vitejs/plugin-vue";
import Icons from "unplugin-icons/vite";
import Markdown from "unplugin-vue-markdown/vite";
import Components from "unplugin-vue-components/vite";

import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";
import { visualizer } from "rollup-plugin-visualizer";
import { getMarkdownTransformers } from "./vite/markdown/index.js";

const apiProxy = {
  "/api": {
    target: "http://localhost:8000",
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [
    vue({
      include: [/\.vue$/, /\.md$/],
      template: {
        transformAssetUrls: {
          includeAbsolute: false,
          tags: {
            video: ["src", "poster"],
            source: ["src"],
            img: ["src"],
            image: ["xlink:href", "href"],
            use: ["xlink:href", "href"],
            // By adding 'ImageWithCaption' and 'VideoWithCaption' here, Vite knows to resolve
            // the 'image-src' and 'video-src' attributes as file paths.
            // This addition ensures images and videos in Markdown articles load correctly.
            ImageWithCaption: ["image-src"],
            VideoWithCaption: ["video-src"],
            InlineIcon: ["icon"],
          },
        },
      },
    }),
    Markdown({
      headEnabled: false,
      markdownItSetup(markdownItInstance) {
        getMarkdownTransformers().forEach((plugin) => markdownItInstance.use(plugin));
      },
    }),
    Components({
      dts: true,
      dirs: ["src/components"],
      extensions: ["vue", "md"],
      include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
    }),
    Icons({
      compiler: "vue3",
      scale: 1,
    }),
    visualizer({
      title: "Bundle visualizer",
      filename: "./stats.json",
      template: "raw-data",
      gzipSize: true,
      brotliSize: true,
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("shiki") || id.includes("@shikijs")) {
            return "vendor-shiki";
          }

          if (id.includes("node_modules")) {
            if (id.includes("katex")) {
              return;
            }
            if (id.includes("vue") || id.includes("vue-router") || id.includes("@vue")) {
              return "vendor-vue";
            }
            return "vendor-libs";
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 8080,
    proxy: apiProxy,
  },
  preview: {
    port: 8080,
    proxy: apiProxy,
  },
  test: {
    globals: true,
    environment: "jsdom",
    include: ["tests/unit/**/*.test.{js,ts,jsx,tsx}"],
    coverage: {
      reporter: ["text", "lcov"],
    },
  },
});
