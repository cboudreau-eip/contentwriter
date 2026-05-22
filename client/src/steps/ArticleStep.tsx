import { useEffect, useState } from "react";
import type { Outline, PipelineConfig, ArticleResult } from "../types.ts";

interface Props {
  outline: Outline;
  config: PipelineConfig;
  result: ArticleResult | null;
  onResult: (r: ArticleResult) => void;
}

type Tab = "preview" | "html" | "meta";

export default function ArticleStep({ outline, config, result, onResult }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("preview");

  useEffect(() => {
    if (!result) generate();
  }, []);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const genInput = {
        outline,
        targetWordCount: config.targetWordCount,
        tone: config.tone,
        outputFormat: config.outputFormat ?? "html",
        targetLocation: config.targetLocation,
        secondaryKeywords: config.secondaryKeywords,
        brandVoice: config.brandVoice,
        icp: config.icp,
        bannedPhrases: config.bannedPhrases,
        autoLinkCount: config.autoLinkCount,
      };
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(genInput),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? "Unknown error");
      onResult(data.result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function downloadHtml() {
    if (!result) return;
    const blob = new Blob([result.content], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${config.keyword.replace(/\s+/g, "-")}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {loading && (
        <div className="card" style={{ textAlign: "center", padding: "40px 24px", color: "#6b7280" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>✍️</div>
          <p style={{ fontSize: 14, fontWeight: 500 }}>Writing your article…</p>
          <p style={{ fontSize: 12, marginTop: 6 }}>This usually takes 30–60 seconds.</p>
        </div>
      )}

      {error && !loading && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="error-box">{error}</div>
          <button className="btn-primary" onClick={generate} style={{ alignSelf: "flex-start" }}>Retry</button>
        </div>
      )}

      {result && !loading && (
        <>
          <div className="card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 15, fontWeight: 600 }}>{result.title}</h2>
                <p style={{ fontSize: 12, color: "#6b7280", marginTop: 3 }}>
                  {result.wordCount.toLocaleString()} words · {result.usage.inputTokens.toLocaleString()} in / {result.usage.outputTokens.toLocaleString()} out tokens
                </p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn-secondary" onClick={generate} style={{ fontSize: 13 }}>Regenerate</button>
                <button className="btn-primary" onClick={downloadHtml} style={{ fontSize: 13 }}>Download HTML</button>
              </div>
            </div>

            <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
              {(["preview", "html", "meta"] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  style={{
                    background: tab === t ? "#6366f1" : "#e5e7eb",
                    color: tab === t ? "#fff" : "#374151",
                    padding: "5px 14px",
                    fontSize: 13,
                  }}
                >
                  {t === "meta" ? "Meta" : t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>

            {tab === "preview" && (
              <div
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  padding: "24px 28px",
                  maxHeight: 600,
                  overflowY: "auto",
                  fontFamily: "Georgia, serif",
                  lineHeight: 1.7,
                  fontSize: 15,
                }}
                dangerouslySetInnerHTML={{ __html: result.content }}
              />
            )}

            {tab === "html" && (
              <textarea
                readOnly
                value={result.content}
                style={{ height: 400, fontFamily: "monospace", fontSize: 12, resize: "vertical" }}
              />
            )}

            {tab === "meta" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <Field label="Meta title" value={result.metaTitle} />
                <Field label="Meta description" value={result.metaDescription} />
                <Field label="Model" value={result.model} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <label>{label}</label>
      <textarea readOnly value={value} rows={2} style={{ resize: "none", fontSize: 13 }} />
    </div>
  );
}
