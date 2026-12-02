import { useState, useRef } from "react";
import { generateTemplate, parseWorkbook, importToDb } from "../../lib/sheet-import";
import "../../styles/admin.css";

const DIFF_BADGE = { easy: "green", medium: "yellow", hard: "red" };

const SheetImporter = ({ onDone }) => {
  const [parsed, setParsed] = useState(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const processFile = async (file) => {
    if (!file) return;
    setError(null);
    setParsed(null);
    setResults(null);
    try { setParsed(await parseWorkbook(file)); }
    catch (err) { setError(err.message); }
  };

  const handleFile = (e) => processFile(e.target.files?.[0]);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    processFile(e.dataTransfer.files?.[0]);
  };

  const handleImport = async () => {
    if (!parsed) return;
    setImporting(true);
    setError(null);
    setResults(null);
    try { setResults(await importToDb(parsed, setProgress)); }
    catch (err) { setError(err.message); }
    setImporting(false);
  };

  const reset = () => {
    setParsed(null);
    setResults(null);
    setError(null);
    setProgress(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const totalTC = parsed ? parsed.reduce((s, p) => s + p.testCases.length, 0) : 0;
  const pct = progress ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <span className="admin-section-title">Import from Excel</span>
        <button className="admin-btn admin-btn-ghost" onClick={generateTemplate}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download Template
          </span>
        </button>
      </div>

      <div className="admin-section-body">
        {/* Info */}
        <div className="admin-alert admin-alert-info" style={{ marginBottom: 16 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
          Upload an <strong>.xlsx</strong> file with two sheets: <strong>Problems</strong> and <strong>TestCases</strong>. Download the template for the exact format.
        </div>

        {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

        {/* Drop zone */}
        {!results && !parsed && (
          <div
            className={`admin-dropzone ${dragOver ? "admin-dropzone-active" : ""}`}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={handleFile} style={{ display: "none" }} />
            <div className="admin-dropzone-icon">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={dragOver ? "#2563EB" : "#64748B"} strokeWidth="1.5">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: dragOver ? "#E65A00" : "#fff", marginBottom: 4 }}>
              Drop your Excel file here
            </div>
            <div style={{ fontSize: 13, color: "#64748B" }}>or click to browse (.xlsx, .xls)</div>
          </div>
        )}

        {/* Preview */}
        {parsed && !results && (
          <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <span className="admin-badge admin-badge-indigo" style={{ fontSize: 13, padding: "5px 14px" }}>
                {parsed.length} problem{parsed.length !== 1 ? "s" : ""}
              </span>
              <span className="admin-badge admin-badge-green" style={{ fontSize: 13, padding: "5px 14px" }}>
                {totalTC} test case{totalTC !== 1 ? "s" : ""}
              </span>
            </div>

            <table className="admin-table" style={{ marginBottom: 20 }}>
              <thead>
                <tr>
                  <th>Title</th>
                  <th style={{ width: 90 }}>Difficulty</th>
                  <th style={{ width: 90 }}>Company</th>
                  <th style={{ width: 120 }}>Test Cases</th>
                </tr>
              </thead>
              <tbody className="admin-stagger">
                {parsed.map((p, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>{p.title}</td>
                    <td><span className={`admin-badge admin-badge-${DIFF_BADGE[p.difficulty] || "gray"}`}>{p.difficulty}</span></td>
                    <td style={{ color: "#64748B" }}>{p.company || "—"}</td>
                    <td>
                      <span style={{ color: "#172F63", fontWeight: 500 }}>{p.testCases.length}</span>
                      <span style={{ color: "#64748B", fontSize: 12, marginLeft: 4 }}>({p.testCases.filter(t => t.is_sample).length} sample)</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {importing && (
              <div style={{ marginBottom: 16 }}>
                <div className="admin-progress" style={{ marginBottom: 6 }}>
                  <div className="admin-progress-fill" style={{ width: `${pct}%` }}/>
                </div>
                <div style={{ fontSize: 12, color: "#64748B" }}>{progress?.done || 0} / {progress?.total || parsed.length} problems imported</div>
              </div>
            )}

            <div style={{ display: "flex", gap: 10 }}>
              <button className="admin-btn admin-btn-primary" onClick={handleImport} disabled={importing}>
                {importing ? "Importing..." : "Import to Database"}
              </button>
              <button className="admin-btn admin-btn-ghost" onClick={reset}>Cancel</button>
            </div>
          </div>
        )}

        {/* Results */}
        {results && (
          <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
            <div className="admin-alert admin-alert-success" style={{ marginBottom: 16 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
              Import complete — {results.filter(r => r.status !== "error").length} of {results.length} succeeded
            </div>

            <div className="admin-stagger" style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
              {results.map((r, i) => (
                <div key={i} className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px" }}>
                  <span style={{ fontWeight: 600, color: "#172F63" }}>{r.title}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {r.testCases > 0 && <span style={{ fontSize: 12, color: "#64748B" }}>{r.testCases} tests</span>}
                    <span className={`admin-badge admin-badge-${r.status === "error" ? "red" : r.status === "created" ? "green" : "yellow"}`}>
                      {r.status === "error" ? r.error : r.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button className="admin-btn admin-btn-success" onClick={() => { reset(); onDone?.(); }}>Done</button>
              <button className="admin-btn admin-btn-ghost" onClick={reset}>Import Another</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SheetImporter;
