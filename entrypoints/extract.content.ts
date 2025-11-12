import { browser } from "wxt/browser";
import TurndownService from "turndown";
import { Readability } from "@mozilla/readability";

type ExtractResult = {
  title: string;
  url: string;
  markdown: string;
  meta: {
    published?: string;
    description?: string;
  };
};

function getMeta(name: string): string | undefined {
  const el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  return el?.content?.trim() || undefined;
}

function getOG(property: string): string | undefined {
  const el = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement | null;
  return el?.content?.trim() || undefined;
}

function getPublished(): string | undefined {
  const fromMeta =
    getOG("article:published_time") ||
    getMeta("pubdate") ||
    getMeta("date") ||
    getMeta("publish_date") ||
    undefined;
  if (fromMeta) return fromMeta;
  const timeEl = document.querySelector("time[datetime]") as HTMLTimeElement | null;
  return timeEl?.getAttribute("datetime") || undefined;
}

function extractMarkdown(): ExtractResult {
  const docClone = document.cloneNode(true) as Document;
  docClone.querySelectorAll("script, style, noscript").forEach((el) => el.remove());
  const reader = new Readability(docClone);
  const article = reader.parse();
  const title = (article?.title || document.title || "").trim();
  const html = article?.content || document.body.innerHTML || "";
  const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
  const markdown = turndown.turndown(html);
  const url = location.href;
  const description = getMeta("description") || getOG("og:description") || undefined;
  const published = getPublished();
  return { title, url, markdown, meta: { published, description } };
}

export default defineContentScript({
  matches: ["<all_urls>"],
  main() {
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === "extract-markdown") {
        try {
          const result = extractMarkdown();
          sendResponse(result);
        } catch (e) {
          sendResponse({ error: String(e) });
        }
        return true;
      }
    });
  },
});
