import { useState, useEffect } from "react";
import { problemsApi } from "../../lib/admin-api";
import SchemaBuilder from "./SchemaBuilder";
import TestGenerator from "./TestGenerator";
import RefSolutionEditor from "./RefSolutionEditor";
import "../../styles/admin.css";

const LANGUAGES = [
  { id: "java", label: "Java" },
  { id: "python", label: "Python" },
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
];

const blank = () => ({
  title: "", description: "", company: "", difficulty: "easy",
  constraints: "", input_format: "", output_format: "",
  reference_solution: "", reference_language: "java",
  parameter_schema: [], generation_config: {},
  serialization_mode: "stdin", status: "draft",
});

const REQUIRED = ["title", "description", "input_format", "output_format", "constraints"];

const Label = ({ text, required, htmlFor }) => (
  <label className="admin-label" htmlFor={htmlFor}>
    {text}
    {required && <span style={{ color: "#dc2626", marginLeft: 3, fontSize: 13, lineHeight: 1 }}>*</span>}
  </label>
);

const fieldError = (touched, value) =>
  touched && !value?.trim() ? { borderColor: "#FCA5A5", background: "#FEF2F2" } : {};

const ProblemForm = ({ problemId, onBack, onSaved }) => {
  const [form, setForm] = useState(blank());
  const [loading, setLoading] = useState(!!problemId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const [touched, setTouched] = useState({});
  const [triedSave, setTriedSave] = useState(false);

  useEffect(() => {
    if (!problemId) return;
    (async () => {
      try {
        const p = await problemsApi.get(problemId);
        setForm({ ...blank(), ...p, parameter_schema: p.parameter_schema || [], generation_config: p.generation_config || {} });
      } catch (e) { setError(e.message); }
      setLoading(false);
    })();
  }, [problemId]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target ? e.target.value : e }));
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }));
  const showErr = (field) => (triedSave || touched[field]) && REQUIRED.includes(field) && !form[field]?.trim();

  const [currentId, setCurrentId] = useState(problemId);

  const validate = () => {
    const missing = REQUIRED.filter((f) => !form[f]?.trim());
    if (missing.length) {
      setTriedSave(true);
      throw new Error(`Required fields missing: ${missing.map((f) => f.replace(/_/g, " ")).join(", ")}`);
    }
  };

  const saveProblem = async () => {
    validate();
    if (currentId) {
      const { id, created_at, created_by, ...updates } = form;
      await problemsApi.update(currentId, updates);
    } else {
      const created = await problemsApi.create(form);
      setCurrentId(created.id);
    }
  };

  const save = async () => {
    setSaving(true); setError(null);
    try { await saveProblem(); onSaved?.(); onBack(); }
    catch (e) { setError(e.message); }
    setSaving(false);
  };

  const saveAndStay = async () => {
    setSaving(true); setError(null);
    try { await saveProblem(); }
    catch (e) { setError(e.message); }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="admin-section">
        <div className="admin-section-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="admin-skeleton" style={{ height: 24, width: 200 }}/>
          {[1,2,3,4].map(i => <div key={i} className="admin-skeleton" style={{ height: 44 }}/>)}
        </div>
      </div>
    );
  }

  return (
    <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={onBack} style={{ padding: "6px 10px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>
          {problemId ? "Edit Problem" : "New Problem"}
        </h2>
        {currentId && <span className="admin-badge admin-badge-gray">ID: {currentId}</span>}
      </div>

      {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Basic info */}
      <div className="admin-section" style={{ marginBottom: 20 }}>
        <div className="admin-section-header">
          <span className="admin-section-title">Basic Information</span>
          <span style={{ fontSize: 11, color: "#64748B" }}>
            <span style={{ color: "#dc2626" }}>*</span> Required fields
          </span>
        </div>
        <div className="admin-section-body">
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 14, marginBottom: 14 }}>
            <div>
              <Label text="Title" required htmlFor="pf-title" />
              <input id="pf-title" className="admin-input" value={form.title}
                onChange={set("title")} onBlur={blur("title")}
                placeholder="e.g. Two Sum" style={fieldError(showErr("title"), form.title)} />
              {showErr("title") && <span style={{ fontSize: 11, color: "#dc2626", marginTop: 2, display: "block" }}>Title is required</span>}
            </div>
            <div>
              <Label text="Difficulty" required htmlFor="pf-diff" />
              <select id="pf-diff" className="admin-input" style={{}} value={form.difficulty} onChange={set("difficulty")}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <Label text="Company" htmlFor="pf-company" />
              <input id="pf-company" className="admin-input" value={form.company || ""} onChange={set("company")} placeholder="e.g. Google, Amazon" />
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <Label text="Description" required htmlFor="pf-desc" />
            <textarea id="pf-desc" className="admin-textarea" value={form.description}
              onChange={set("description")} onBlur={blur("description")}
              placeholder="Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target..."
              style={{ minHeight: 100, ...fieldError(showErr("description"), form.description) }} />
            {showErr("description") && <span style={{ fontSize: 11, color: "#dc2626", marginTop: 2, display: "block" }}>Description is required</span>}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
            <div>
              <Label text="Input Format" required htmlFor="pf-infmt" />
              <textarea id="pf-infmt" className="admin-textarea" value={form.input_format || ""}
                onChange={set("input_format")} onBlur={blur("input_format")}
                placeholder={"Line 1: n (size of array)\nLine 2: n space-separated integers\nLine 3: target integer"}
                style={{ minHeight: 80, ...fieldError(showErr("input_format"), form.input_format) }} />
              {showErr("input_format") && <span style={{ fontSize: 11, color: "#dc2626", marginTop: 2, display: "block" }}>Input format is required</span>}
            </div>
            <div>
              <Label text="Output Format" required htmlFor="pf-outfmt" />
              <textarea id="pf-outfmt" className="admin-textarea" value={form.output_format || ""}
                onChange={set("output_format")} onBlur={blur("output_format")}
                placeholder="Two space-separated indices (0-indexed)"
                style={{ minHeight: 80, ...fieldError(showErr("output_format"), form.output_format) }} />
              {showErr("output_format") && <span style={{ fontSize: 11, color: "#dc2626", marginTop: 2, display: "block" }}>Output format is required</span>}
            </div>
          </div>

          <div>
            <Label text="Constraints" required htmlFor="pf-cons" />
            <textarea id="pf-cons" className="admin-textarea" value={form.constraints || ""}
              onChange={set("constraints")} onBlur={blur("constraints")}
              placeholder={"2 <= nums.length <= 10^4\n-10^9 <= nums[i] <= 10^9\nOnly one valid answer exists."}
              style={{ minHeight: 70, ...fieldError(showErr("constraints"), form.constraints) }} />
            {showErr("constraints") && <span style={{ fontSize: 11, color: "#dc2626", marginTop: 2, display: "block" }}>Constraints are required</span>}
          </div>
        </div>
      </div>

      {/* Reference Solution */}
      <div className="admin-section" style={{ marginBottom: 20 }}>
        <div className="admin-section-header">
          <span className="admin-section-title">Reference Solution</span>
          <select className="admin-input" style={{ width: 120 }} value={form.reference_language} onChange={set("reference_language")}>
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </div>
        <div className="admin-section-body">
          <button
            onClick={() => setShowEditor(true)}
            className={`admin-card ${form.reference_solution ? "admin-card-focus" : ""}`}
            style={{
              width: "100%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between",
              borderColor: form.reference_solution ? "#86EFAC" : undefined,
              background: form.reference_solution ? "#DCFCE7" : undefined,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={form.reference_solution ? "#16a34a" : "#64748B"} strokeWidth="2">
                <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
              </svg>
              <span style={{ fontSize: 13, fontWeight: 500, color: form.reference_solution ? "#16a34a" : "#64748B" }}>
                {form.reference_solution ? `Solution written (${form.reference_language})` : "Open Code Editor to write solution"}
              </span>
            </span>
            <span className={`admin-badge ${form.reference_solution ? "admin-badge-green" : "admin-badge-yellow"}`}>
              {form.reference_solution ? "Edit" : "Open Editor"}
            </span>
          </button>
        </div>
      </div>

      {showEditor && (
        <RefSolutionEditor
          code={form.reference_solution}
          language={form.reference_language}
          onSave={(code) => setForm((f) => ({ ...f, reference_solution: code }))}
          onClose={() => setShowEditor(false)}
        />
      )}

      {/* Parameter Schema */}
      <div className="admin-section" style={{ marginBottom: 20 }}>
        <div className="admin-section-body">
          <SchemaBuilder schema={form.parameter_schema} onChange={(s) => setForm((f) => ({ ...f, parameter_schema: s }))} language={form.reference_language} />
        </div>
      </div>

      {/* Test Case Generation */}
      <div className="admin-section" style={{ marginBottom: 20 }}>
        <div className="admin-section-body">
          {currentId ? (
            <TestGenerator problem={{ ...form, id: currentId }} onSaveFirst={saveProblem} />
          ) : (
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#172F63", marginBottom: 10 }}>Test Cases</div>
              <div className="admin-alert admin-alert-info">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                Save the problem first to enable "Generate & Run" test case pipeline.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 12, marginTop: 8, paddingBottom: 40, alignItems: "center" }}>
        <button className="admin-btn admin-btn-primary" onClick={save} disabled={saving} style={{ padding: "10px 28px", fontSize: 14 }}>
          {saving ? "Saving..." : currentId ? "Save & Close" : "Create Problem"}
        </button>
        <button className="admin-btn admin-btn-success" onClick={saveAndStay} disabled={saving} style={{ padding: "10px 24px", fontSize: 14 }}>
          {saving ? "Saving..." : currentId ? "Save" : "Save & Continue Editing"}
        </button>
        <button className="admin-btn admin-btn-ghost" onClick={onBack} style={{ padding: "10px 24px", fontSize: 14 }}>Cancel</button>
        {triedSave && REQUIRED.some((f) => !form[f]?.trim()) && (
          <span style={{ fontSize: 12, color: "#dc2626", marginLeft: 8, animation: "adminFadeIn 0.3s ease-out" }}>
            Please fill all required fields
          </span>
        )}
      </div>
    </div>
  );
};

export default ProblemForm;
