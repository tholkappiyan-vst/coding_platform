import { useState } from "react";
import { generateInput, serializeStdin } from "../../lib/generator";
import "../../styles/admin.css";

const TYPE_MAP = {
  java: {
    int: "int", long: "long", float: "float", double: "double",
    boolean: "boolean", char: "char", string: "String",
    "int[]": "int[]", "long[]": "long[]", "float[]": "float[]", "double[]": "double[]",
    "char[]": "char[]", "boolean[]": "boolean[]", "string[]": "String[]",
    "int[][]": "int[][]", "long[][]": "long[][]", "float[][]": "float[][]", "double[][]": "double[][]",
    "boolean[][]": "boolean[][]", "string[][]": "String[][]",
  },
  python: {
    int: "int", long: "int", float: "float", double: "float",
    boolean: "bool", char: "str", string: "str",
    "int[]": "List[int]", "long[]": "List[int]", "float[]": "List[float]", "double[]": "List[float]",
    "char[]": "List[str]", "boolean[]": "List[bool]", "string[]": "List[str]",
    "int[][]": "List[List[int]]", "long[][]": "List[List[int]]", "float[][]": "List[List[float]]", "double[][]": "List[List[float]]",
    "boolean[][]": "List[List[bool]]", "string[][]": "List[List[str]]",
  },
  c: {
    int: "int", long: "long", float: "float", double: "double",
    boolean: "int", char: "char", string: "char[]",
    "int[]": "int[]", "long[]": "long[]", "float[]": "float[]", "double[]": "double[]",
    "char[]": "char[]", "boolean[]": "int[]", "string[]": "char[][]",
    "int[][]": "int[][]", "long[][]": "long[][]", "float[][]": "float[][]", "double[][]": "double[][]",
    "boolean[][]": "int[][]", "string[][]": "char[][][]",
  },
  cpp: {
    int: "int", long: "long long", float: "float", double: "double",
    boolean: "bool", char: "char", string: "string",
    "int[]": "vector<int>", "long[]": "vector<long long>", "float[]": "vector<float>", "double[]": "vector<double>",
    "char[]": "vector<char>", "boolean[]": "vector<bool>", "string[]": "vector<string>",
    "int[][]": "vector<vector<int>>", "long[][]": "vector<vector<long long>>", "float[][]": "vector<vector<float>>", "double[][]": "vector<vector<double>>",
    "boolean[][]": "vector<vector<bool>>", "string[][]": "vector<vector<string>>",
  },
};

const TYPE_GROUPS = [
  { label: "Scalars (single value)", types: ["int", "long", "float", "double", "boolean", "char"] },
  { label: "String / char array", types: ["string"] },
  { label: "1D Arrays / Lists", types: ["int[]", "long[]", "float[]", "double[]", "char[]", "boolean[]"] },
  { label: "Array of Strings", types: ["string[]"] },
  { label: "2D Arrays / List of Lists", types: ["int[][]", "long[][]", "float[][]", "double[][]", "boolean[][]"] },
  { label: "2D Array of Strings", types: ["string[][]"] },
];

const typeLabel = (generic, lang) => {
  const mapped = TYPE_MAP[lang]?.[generic];
  if (!mapped || mapped === generic) return generic;
  return `${generic}  →  ${mapped}`;
};

const isArray = (t) => t.endsWith("[]");
const isMatrix = (t) => t.endsWith("[][]");
const baseType = (t) => t.replace(/\[\]/g, "");
const isNumeric = (t) => ["int", "long", "float", "double"].includes(baseType(t));

const emptyParam = () => ({
  name: "", type: "int",
  min: "", max: "", sizeRef: "", rowsRef: "", colsRef: "",
  colMin: "", colMax: "",
  elemMin: "", elemMax: "", minLen: "", maxLen: "",
  sorted: false, unique: false,
});

const SchemaBuilder = ({ schema, onChange, language = "java" }) => {
  const params = schema || [];
  const [preview, setPreview] = useState(null);
  const [previewCount, setPreviewCount] = useState(1);

  const update = (idx, field, value) => {
    setPreview(null);
    const next = params.map((p, i) => {
      if (i !== idx) return p;
      const updated = { ...p, [field]: value };

      const clampPair = (minF, maxF, floor) => {
        const lo = updated[minF] === "" ? "" : Number(updated[minF]);
        const hi = updated[maxF] === "" ? "" : Number(updated[maxF]);
        if (lo !== "" && lo < floor) updated[minF] = String(floor);
        if (hi !== "" && hi < floor) updated[maxF] = String(floor);
        if (lo !== "" && hi !== "" && hi < lo) updated[maxF] = updated[minF];
      };

      const t = updated.type;
      const isLen = t.endsWith("[]");
      clampPair("min", "max", isLen ? 1 : -Infinity);
      clampPair("colMin", "colMax", 1);
      clampPair("minLen", "maxLen", 1);
      clampPair("elemMin", "elemMax", -Infinity);

      return updated;
    });
    onChange(next);
  };

  const add = () => { setPreview(null); onChange([...params, emptyParam()]); };
  const remove = (idx) => { setPreview(null); onChange(params.filter((_, i) => i !== idx)); };

  const moveUp = (idx) => {
    if (idx === 0) return;
    setPreview(null);
    const next = [...params];
    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
    onChange(next);
  };

  const moveDown = (idx) => {
    if (idx >= params.length - 1) return;
    setPreview(null);
    const next = [...params];
    [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
    onChange(next);
  };

  const priorNames = (idx) => params.slice(0, idx).map((p) => p.name).filter(Boolean);

  const handleGenerate = () => {
    const cases = [];
    for (let i = 0; i < previewCount; i++) {
      const { ordered } = generateInput(params);
      cases.push(serializeStdin(ordered));
    }
    setPreview(cases);
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <span style={{ fontSize: 16, fontWeight: 700, color: "#172F63" }}>Parameter Schema</span>
        <button className="admin-btn admin-btn-primary admin-btn-sm" onClick={add}>+ Add Parameter</button>
      </div>

      {params.length === 0 && (
        <div className="admin-empty" style={{ padding: "32px 20px" }}>
          <div style={{ fontSize: 28, opacity: 0.3, marginBottom: 8 }}>{"{}"}</div>
          <div style={{ fontSize: 14, fontWeight: 500, color: "#64748B" }}>No parameters defined</div>
          <div style={{ fontSize: 12, color: "#64748B" }}>Click "Add Parameter" to define the input schema.</div>
        </div>
      )}

      <div className="admin-stagger" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {params.map((p, idx) => {
          const base = baseType(p.type);
          const is1D = isArray(p.type) && !isMatrix(p.type);
          const is2D = isMatrix(p.type);
          const showNumericBounds = isNumeric(p.type);
          const showStringLen = base === "string";
          const showCharLen = base === "char" && is1D;
          const canSort = (is1D || is2D) && (isNumeric(p.type) || base === "string");
          const canUnique = is1D && ["int", "long"].includes(base);

          return (
            <div key={idx} className="admin-card" style={{ borderLeft: "3px solid #2563EB" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#2563EB" }}>
                  Parameter {idx + 1}
                  {p.name && p.type && (
                    <span style={{ fontWeight: 400, color: "#64748B", marginLeft: 8, fontSize: 12 }}>
                      {p.name}: {TYPE_MAP[language]?.[p.type] || p.type}
                    </span>
                  )}
                </span>
                <div style={{ display: "flex", gap: 4 }}>
                  {idx > 0 && <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => moveUp(idx)}>↑</button>}
                  {idx < params.length - 1 && <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => moveDown(idx)}>↓</button>}
                  <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => remove(idx)}>Remove</button>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label className="admin-label">Name</label>
                  <input className="admin-input" value={p.name} onChange={(e) => update(idx, "name", e.target.value)} placeholder="e.g. nums" />
                </div>
                <div>
                  <label className="admin-label">Type</label>
                  <select className="admin-input" style={{}} value={p.type} onChange={(e) => update(idx, "type", e.target.value)}>
                    {TYPE_GROUPS.map((g) => (
                      <optgroup key={g.label} label={g.label}>
                        {g.types.map((t) => <option key={t} value={t}>{typeLabel(t, language)}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </div>

                {/* Scalar numeric: min/max */}
                {!is1D && !is2D && showNumericBounds && (
                  <>
                    <div>
                      <label className="admin-label">Min Value</label>
                      <input className="admin-input" type="number" value={p.min} onChange={(e) => update(idx, "min", e.target.value)} placeholder="0" />
                    </div>
                    <div>
                      <label className="admin-label">Max Value</label>
                      <input className="admin-input" type="number" value={p.max} onChange={(e) => update(idx, "max", e.target.value)} placeholder="100" />
                    </div>
                  </>
                )}

                {/* Scalar string: length bounds */}
                {!is1D && !is2D && showStringLen && (
                  <>
                    <div>
                      <label className="admin-label">Min Length</label>
                      <input className="admin-input" type="number" min="1" value={p.minLen} onChange={(e) => update(idx, "minLen", e.target.value)} placeholder="1" />
                    </div>
                    <div>
                      <label className="admin-label">Max Length</label>
                      <input className="admin-input" type="number" min="1" value={p.maxLen} onChange={(e) => update(idx, "maxLen", e.target.value)} placeholder="10" />
                    </div>
                  </>
                )}

                {/* 1D Array */}
                {is1D && (
                  <>
                    <div>
                      <label className="admin-label">Array Length (from parameter)</label>
                      <select className="admin-input" style={{}} value={p.sizeRef} onChange={(e) => update(idx, "sizeRef", e.target.value)}>
                        <option value="">Enter manually</option>
                        {priorNames(idx).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                    {!p.sizeRef && (
                      <>
                        <div>
                          <label className="admin-label">Min Array Length</label>
                          <input className="admin-input" type="number" min="1" value={p.min} onChange={(e) => update(idx, "min", e.target.value)} placeholder="1" />
                        </div>
                        <div>
                          <label className="admin-label">Max Array Length</label>
                          <input className="admin-input" type="number" min="1" value={p.max} onChange={(e) => update(idx, "max", e.target.value)} placeholder="10" />
                        </div>
                      </>
                    )}
                    {showNumericBounds && (
                      <>
                        <div>
                          <label className="admin-label">Element Min Value</label>
                          <input className="admin-input" type="number" value={p.elemMin} onChange={(e) => update(idx, "elemMin", e.target.value)} placeholder="0" />
                        </div>
                        <div>
                          <label className="admin-label">Element Max Value</label>
                          <input className="admin-input" type="number" value={p.elemMax} onChange={(e) => update(idx, "elemMax", e.target.value)} placeholder="100" />
                        </div>
                      </>
                    )}
                    {(showStringLen || showCharLen) && (
                      <>
                        <div>
                          <label className="admin-label">Each String Min Length</label>
                          <input className="admin-input" type="number" min="1" value={p.minLen} onChange={(e) => update(idx, "minLen", e.target.value)} placeholder="1" />
                        </div>
                        <div>
                          <label className="admin-label">Each String Max Length</label>
                          <input className="admin-input" type="number" min="1" value={p.maxLen} onChange={(e) => update(idx, "maxLen", e.target.value)} placeholder="10" />
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* 2D Matrix */}
                {is2D && (
                  <>
                    <div>
                      <label className="admin-label">Row Count (from parameter)</label>
                      <select className="admin-input" style={{}} value={p.rowsRef} onChange={(e) => update(idx, "rowsRef", e.target.value)}>
                        <option value="">Enter manually</option>
                        {priorNames(idx).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="admin-label">Column Count (from parameter)</label>
                      <select className="admin-input" style={{}} value={p.colsRef} onChange={(e) => update(idx, "colsRef", e.target.value)}>
                        <option value="">Enter manually</option>
                        {priorNames(idx).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                    {!p.rowsRef && (
                      <>
                        <div>
                          <label className="admin-label">Min Rows</label>
                          <input className="admin-input" type="number" min="1" value={p.min} onChange={(e) => update(idx, "min", e.target.value)} placeholder="2" />
                        </div>
                        <div>
                          <label className="admin-label">Max Rows</label>
                          <input className="admin-input" type="number" min="1" value={p.max} onChange={(e) => update(idx, "max", e.target.value)} placeholder="5" />
                        </div>
                      </>
                    )}
                    {!p.colsRef && (
                      <>
                        <div>
                          <label className="admin-label">Min Columns</label>
                          <input className="admin-input" type="number" min="1" value={p.colMin} onChange={(e) => update(idx, "colMin", e.target.value)} placeholder="2" />
                        </div>
                        <div>
                          <label className="admin-label">Max Columns</label>
                          <input className="admin-input" type="number" min="1" value={p.colMax} onChange={(e) => update(idx, "colMax", e.target.value)} placeholder="5" />
                        </div>
                      </>
                    )}
                    {showNumericBounds && (
                      <>
                        <div>
                          <label className="admin-label">Element Min Value</label>
                          <input className="admin-input" type="number" value={p.elemMin} onChange={(e) => update(idx, "elemMin", e.target.value)} placeholder="0" />
                        </div>
                        <div>
                          <label className="admin-label">Element Max Value</label>
                          <input className="admin-input" type="number" value={p.elemMax} onChange={(e) => update(idx, "elemMax", e.target.value)} placeholder="100" />
                        </div>
                      </>
                    )}
                    {showStringLen && (
                      <>
                        <div>
                          <label className="admin-label">Each String Min Length</label>
                          <input className="admin-input" type="number" min="1" value={p.minLen} onChange={(e) => update(idx, "minLen", e.target.value)} placeholder="1" />
                        </div>
                        <div>
                          <label className="admin-label">Each String Max Length</label>
                          <input className="admin-input" type="number" min="1" value={p.maxLen} onChange={(e) => update(idx, "maxLen", e.target.value)} placeholder="10" />
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* Constraints: sorted + unique */}
                {(canSort || canUnique) && (
                  <div style={{ gridColumn: "1 / -1", display: "flex", gap: 16 }}>
                    {canSort && (
                      <label style={{ fontSize: 13, fontWeight: 500, color: "#64748B", display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                        <input type="checkbox" checked={!!p.sorted} onChange={(e) => update(idx, "sorted", e.target.checked)}
                          style={{ accentColor: "#2563EB" }} />
                        Sorted
                      </label>
                    )}
                    {canUnique && (
                      <label style={{ fontSize: 13, fontWeight: 500, color: "#64748B", display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                        <input type="checkbox" checked={!!p.unique} onChange={(e) => update(idx, "unique", e.target.checked)}
                          style={{ accentColor: "#2563EB" }} />
                        Unique elements
                      </label>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Generate Test Input */}
      {params.length > 0 && params.some((p) => p.name) && (
        <div className="admin-card" style={{ marginTop: 8, background: "#EFF6FF", borderStyle: "dashed" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: preview ? 12 : 0, flexWrap: "wrap" }}>
            <button className="admin-btn admin-btn-warn admin-btn-sm" onClick={handleGenerate}>Generate Test Input</button>
            <label style={{ fontSize: 12, color: "#64748B" }}>Count:</label>
            <input className="admin-input" type="number" min={1} max={20} value={previewCount}
              onChange={(e) => setPreviewCount(Math.max(1, Math.min(20, +e.target.value)))}
              style={{ width: 54, textAlign: "center", padding: "4px 6px" }} />
            {preview && (
              <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setPreview(null)} style={{ marginLeft: "auto" }}>Clear</button>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {preview && preview.map((tc, i) => (
            <div key={i} style={{ animation: "adminFadeIn 0.3s ease-out" }}>
              {preview.length > 1 && <div style={{ fontSize: 11, fontWeight: 600, color: "#64748B", marginBottom: 2 }}>Test Case {i + 1}</div>}
              <pre style={{
                margin: 0, padding: 10, borderRadius: 8,
                background: "#E2E8F0", color: "#172F63",
                fontSize: 13, fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                whiteSpace: "pre-wrap", overflowX: "auto",
              }}>{tc}</pre>
            </div>
          ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SchemaBuilder;
