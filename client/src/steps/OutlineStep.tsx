import { useState } from "react";
import type { Outline, OutlineSection, PipelineConfig } from "../types.ts";

interface Props {
  outline: Outline;
  config: PipelineConfig;
  onDone: (outline: Outline) => void;
}

export default function OutlineStep({ outline: initial, config, onDone }: Props) {
  const [outline, setOutline] = useState<Outline>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateSection(sectionIndex: number, updated: OutlineSection) {
    setOutline((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === sectionIndex ? updated : s)),
    }));
  }

  async function regenerate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/outline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? "Unknown error");
      setOutline(data.outline);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const totalWords = outline.sections.reduce((sum, s) => {
    let t = s.wordCount ?? 0;
    for (const sub of s.subSections ?? []) t += sub.wordCount ?? 0;
    return sum + t;
  }, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card">
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: 15, fontWeight: 600 }}>Outline</h2>
            <p style={{ fontSize: 12, color: "#6b7280", marginTop: 3 }}>
              Word budget: <strong>{totalWords}</strong> / target {config.targetWordCount ?? 2000}
            </p>
          </div>
          <button className="btn-secondary" onClick={regenerate} disabled={loading} style={{ fontSize: 13 }}>
            {loading && <span className="spinner" style={{ borderTopColor: "#374151" }} />}
            Regenerate
          </button>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 13, marginBottom: 4 }}>Article title</label>
          <input
            value={outline.title}
            onChange={(e) => setOutline((prev) => ({ ...prev, title: e.target.value }))}
          />
        </div>
        {error && <div className="error-box" style={{ marginBottom: 12 }}>{error}</div>}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {outline.sections.map((section, i) => (
            <SectionCard
              key={section.id}
              section={section}
              onChange={(updated) => updateSection(i, updated)}
            />
          ))}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button className="btn-primary" onClick={() => onDone(outline)} style={{ minWidth: 180 }}>
          Write article →
        </button>
      </div>
    </div>
  );
}

function SectionCard({
  section,
  onChange,
}: {
  section: OutlineSection;
  onChange: (s: OutlineSection) => void;
}) {
  const [expanded, setExpanded] = useState(true);

  function updateHeading(heading: string) {
    onChange({ ...section, heading });
  }

  function updateWordCount(wordCount: number) {
    onChange({ ...section, wordCount });
  }

  function updateSubSection(idx: number, updated: OutlineSection) {
    onChange({
      ...section,
      subSections: (section.subSections ?? []).map((s, i) => (i === idx ? updated : s)),
    });
  }

  return (
    <div
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "10px 14px",
          background: "#f9fafb",
          cursor: "pointer",
        }}
        onClick={() => setExpanded((v) => !v)}
      >
        <span style={{ fontSize: 11, color: "#9ca3af", userSelect: "none" }}>{expanded ? "▼" : "▶"}</span>
        <span style={{ fontSize: 12, fontWeight: 600, color: "#6366f1", minWidth: 28 }}>
          {section.type.toUpperCase()}
        </span>
        <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{section.heading}</span>
        <span style={{ fontSize: 12, color: "#9ca3af" }}>{section.wordCount ?? "—"} words</span>
      </div>

      {expanded && (
        <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }} onClick={(e) => e.stopPropagation()}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 8 }}>
            <div>
              <label>Heading</label>
              <input value={section.heading} onChange={(e) => updateHeading(e.target.value)} />
            </div>
            <div>
              <label>Word target</label>
              <input
                type="number"
                min={0}
                value={section.wordCount ?? 0}
                onChange={(e) => updateWordCount(Number(e.target.value))}
              />
            </div>
          </div>
          {section.points && section.points.length > 0 && (
            <div>
              <label>Key points</label>
              <ul style={{ paddingLeft: 16, fontSize: 13, color: "#4b5563", margin: 0 }}>
                {section.points.map((p, i) => (
                  <li key={i} style={{ marginBottom: 3 }}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          {section.subSections && section.subSections.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingLeft: 12, borderLeft: "2px solid #e5e7eb" }}>
              {section.subSections.map((sub, idx) => (
                <SectionCard
                  key={sub.id}
                  section={sub}
                  onChange={(updated) => updateSubSection(idx, updated)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
