import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const base = process.env.VITE_BASE || "/";

const allowedHosts = process.env.VITE_ALLOWED_HOSTS
  ?.split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const hostConfig = allowedHosts?.length ? { allowedHosts } : {};

function rewriteCssRootUrls(css: string, normalizedBase: string): string {
  if (normalizedBase === "/") return css;
  return css.replace(
    /url\(\s*(?:"(\/(?!\/)[^"]+)"|'(\/(?!\/)[^']+)'|(\/(?!\/)[^)\s'"]+))\s*\)/gi,
    (match, doubleQuoted?: string, singleQuoted?: string, unquoted?: string) => {
      const assetPath = doubleQuoted ?? singleQuoted ?? unquoted ?? "";
      if (!assetPath || assetPath.startsWith(normalizedBase)) return match;
      const quote =
        doubleQuoted !== undefined ? '"' : singleQuoted !== undefined ? "'" : "";
      return `url(${quote}${normalizedBase}${assetPath.slice(1)}${quote})`;
    },
  );
}

function inlineStylesPlugin(publicBase: string): Plugin {
  const normalizedBase = publicBase.endsWith("/") ? publicBase : `${publicBase}/`;

  return {
    name: "ewooth-inline-styles",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const htmlEntry = bundle["index.html"];
      if (!htmlEntry || htmlEntry.type !== "asset" || typeof htmlEntry.source !== "string") {
        return;
      }

      const inlinedAssets = new Set<string>();
      const linkRe = /<link\b[^>]*\brel=["']stylesheet["'][^>]*>/gi;

      htmlEntry.source = htmlEntry.source.replace(linkRe, (tag) => {
        const hrefMatch = tag.match(/\bhref=["']([^"']+\.css)(?:\?[^"']*)?["']/i);
        if (!hrefMatch) return tag;

        const rawHref = hrefMatch[1];
        const assetKey = rawHref.startsWith(normalizedBase)
          ? rawHref.slice(normalizedBase.length)
          : rawHref.replace(/^\.?\/+/, "");

        const cssEntry = bundle[assetKey];
        if (!cssEntry || cssEntry.type !== "asset") return tag;

        const cssText =
          typeof cssEntry.source === "string"
            ? cssEntry.source
            : new TextDecoder().decode(cssEntry.source);

        const rewrittenCss = rewriteCssRootUrls(cssText, normalizedBase);

        inlinedAssets.add(assetKey);
        const safeCss = rewrittenCss.replace(/<\/style/gi, "<\\/style");
        return `<style>${safeCss}</style>`;
      });

      for (const key of inlinedAssets) {
        delete bundle[key];
        delete bundle[`${key}.map`];
      }
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), inlineStylesPlugin(base)],
  server: {
    host: "127.0.0.1",
    port: 4317,
    strictPort: true,
    ...hostConfig,
  },
  preview: {
    host: "127.0.0.1",
    port: 4317,
    strictPort: true,
    ...hostConfig,
  },
});
