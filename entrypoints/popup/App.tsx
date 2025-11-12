import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { browser } from "wxt/browser";
import { Link, Calendar, Info } from "lucide-react";

type PageData = {
  title: string;
  url: string;
  markdown: string;
  meta?: { published?: string; description?: string };
};

function App() {
  const [data, setData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fullMarkdown = useMemo(() => {
    if (!data) return "";
    const title = data.title ? `# ${data.title}\n\n` : "";
    const source = data.url ? `\n\nSource: ${data.url}` : "";
    return `${title}${data.markdown}${source}`.trim();
  }, [data]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) throw new Error("No active tab");
        let resp = await browser.tabs.sendMessage(tab.id, { type: "extract-markdown" });
        if (!resp) {
          await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["content-scripts/extract.js"] });
          resp = await browser.tabs.sendMessage(tab.id, { type: "extract-markdown" });
        }
        if (!resp) throw new Error("内容脚本未响应");
        if (resp?.error) throw new Error(resp.error);
        setData(resp as PageData);
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullMarkdown);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = fullMarkdown;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
  };

  return (
    <div className="w-[400px] h-[600px] max-w-[400px] max-h-[600px] bg-white flex flex-col">
      <div className="px-4 pt-4">
        <h1 className="text-xl font-semibold truncate">{data?.title ?? (loading ? "加载中..." : "")}</h1>
      </div>

      <div className="px-4 py-2">
        <div className="text-sm text-gray-700 font-medium">Properties</div>
        <div className="mt-2 space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Info className="h-4 w-4 shrink-0" />
            <div className="truncate">{data?.title ?? ""}</div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link className="h-4 w-4 shrink-0" />
            <a className="truncate text-blue-600 hover:underline" href={data?.url} target="_blank" rel="noreferrer">
              {data?.url ?? ""}
            </a>
          </div>
          {data?.meta?.published && (
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 shrink-0" />
              <div className="truncate">{data.meta.published}</div>
            </div>
          )}
          {data?.meta?.description && (
            <div className="flex items-center gap-2 text-sm">
              <Info className="h-4 w-4 shrink-0" />
              <div className="truncate">{data.meta.description}</div>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto px-4">
        {error ? (
          <div className="text-red-600 text-sm">{error}</div>
        ) : (
          <pre className="text-sm whitespace-pre-wrap leading-relaxed">{data?.markdown ?? ""}</pre>
        )}
      </div>

      <div className="p-4 border-t bg-white sticky bottom-0">
        <Button className="w-full" onClick={onCopy} disabled={!data}>
          Copy to clipboard
        </Button>
      </div>
    </div>
  );
}

export default App;
