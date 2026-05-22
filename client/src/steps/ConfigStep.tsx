import { useState } from "react";
import type { PipelineConfig, Outline } from "../types.ts";

interface Props {
  onDone: (config: PipelineConfig, outline: Outline) => void;
}

const DEFAULT_CONFIG: PipelineConfig = {
  keyword: "",
  contentType: "blog post",
  tone: "professional and informative",
  targetWordCount: 2000,
  numSections: 7,
  numFaqs: 4,
  outputFormat: "html",
  targetLocation: "United States",
  secondaryKeywords: [],
  autoLinkCount: 0,
  runResearch: false,
  brandVoice: {
    name: "Trusted Advisor",
    toneTraits: "PRIMARY:Professional,Clear|SUPPORTING:Empathetic,Reassuring",
    perspective: "second",
    sentenceStyle: "mixed",
    avoidList: "PRESETS:jargon,fear,exaggerated,cliches",
  },
};

export default function ConfigStep({ onDone }: Props) {
  const [cfg, setCfg] = useState<PipelineConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondaryKwInput, setSecondaryKwInput] = useState("");

  function update<K extends keyof PipelineConfig>(key: K, value: PipelineConfig[K]) {
    setCfg((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cfg.keyword.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/outline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? "Unknown error");
      onDone(cfg, data.outline);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function addSecondaryKw() {
    const kw = secondaryKwInput.trim();
    if (!kw) return;
    update("secondaryKeywords", [...(cfg.secondaryKeywords ?? []), kw]);
    setSecondaryKwInput("");
  }

  function removeSecondaryKw(i: number) {
    update("secondaryKeywords", (cfg.secondaryKeywords ?? []).filter((_, idx) => idx !== i));
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card">
        <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>Topic</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <label>Seed keyword *</label>
            <input
              value={cfg.keyword}
              onChange={(e) => update("keyword", e.target.value)}
              placeholder="e.g. medicare supplement plan"
              required
            />
          </div>
          <Row>
            <div>
              <label>Content type</label>
              <select value={cfg.contentType} onChange={(e) => update("contentType", e.target.value)}>
                <option>blog post</option>
                <option>guide</option>
                <option>landing page</option>
                <option>listicle</option>
                <option>comparison</option>
              </select>
            </div>
            <div>
              <label>Target location</label>
              <input
                value={cfg.targetLocation ?? ""}
                onChange={(e) => update("targetLocation", e.target.value)}
                placeholder="United States"
              />
            </div>
          </Row>
          <Row>
            <div>
              <label>Target word count</label>
              <input
                type="number"
                min={500}
                max={8000}
                step={100}
                value={cfg.targetWordCount ?? 2000}
                onChange={(e) => update("targetWordCount", Number(e.target.value))}
              />
            </div>
            <div>
              <label>Sections</label>
              <input
                type="number"
                min={3}
                max={15}
                value={cfg.numSections ?? 7}
                onChange={(e) => update("numSections", Number(e.target.value))}
              />
            </div>
            <div>
              <label>FAQs</label>
              <input
                type="number"
                min={0}
                max={10}
                value={cfg.numFaqs ?? 4}
                onChange={(e) => update("numFaqs", Number(e.target.value))}
              />
            </div>
          </Row>
          <div>
            <label>Tone</label>
            <input
              value={cfg.tone ?? ""}
              onChange={(e) => update("tone", e.target.value)}
              placeholder="professional and informative"
            />
          </div>
          <div>
            <label>Secondary keywords</label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                value={secondaryKwInput}
                onChange={(e) => setSecondaryKwInput(e.target.value)}
                placeholder="Add keyword and press Enter"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSecondaryKw(); } }}
              />
              <button type="button" className="btn-secondary" style={{ whiteSpace: "nowrap" }} onClick={addSecondaryKw}>
                Add
              </button>
            </div>
            {(cfg.secondaryKeywords?.length ?? 0) > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {cfg.secondaryKeywords!.map((kw, i) => (
                  <Tag key={i} label={kw} onRemove={() => removeSecondaryKw(i)} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>Brand Voice</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Row>
            <div>
              <label>Voice name</label>
              <input
                value={cfg.brandVoice?.name ?? ""}
                onChange={(e) => update("brandVoice", { ...cfg.brandVoice, name: e.target.value })}
              />
            </div>
            <div>
              <label>Perspective</label>
              <select
                value={cfg.brandVoice?.perspective ?? "second"}
                onChange={(e) => update("brandVoice", { ...cfg.brandVoice, perspective: e.target.value as "first" | "second" | "third" })}
              >
                <option value="first">First person (we/our)</option>
                <option value="second">Second person (you/your)</option>
                <option value="third">Third person (they/their)</option>
              </select>
            </div>
            <div>
              <label>Sentence style</label>
              <select
                value={cfg.brandVoice?.sentenceStyle ?? "mixed"}
                onChange={(e) => update("brandVoice", { ...cfg.brandVoice, sentenceStyle: e.target.value as "short" | "mixed" | "detailed" })}
              >
                <option value="short">Short & punchy</option>
                <option value="mixed">Mixed (natural)</option>
                <option value="detailed">Detailed & explanatory</option>
              </select>
            </div>
          </Row>
          <div>
            <label>Tone traits</label>
            <input
              value={cfg.brandVoice?.toneTraits ?? ""}
              onChange={(e) => update("brandVoice", { ...cfg.brandVoice, toneTraits: e.target.value })}
              placeholder="PRIMARY:Professional,Clear|SUPPORTING:Empathetic"
            />
          </div>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="submit" className="btn-primary" disabled={loading} style={{ minWidth: 160 }}>
          {loading && <span className="spinner" />}
          {loading ? "Generating outline…" : "Generate outline →"}
        </button>
      </div>
    </form>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>{children}</div>;
}

function Tag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "#e0e7ff", color: "#4338ca", borderRadius: 20, padding: "2px 10px", fontSize: 12 }}>
      {label}
      <button type="button" onClick={onRemove} style={{ background: "none", padding: 0, color: "#4338ca", fontSize: 14, lineHeight: 1 }}>×</button>
    </span>
  );
}
