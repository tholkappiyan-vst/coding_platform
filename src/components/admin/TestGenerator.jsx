import { useState, useEffect } from "react";
import { runTestGeneration } from "../../lib/test-runner";
import { supabase } from "../../lib/supabase";
import "../../styles/admin.css";

const TestGenerator = ({ problem, onSaveFirst }) => {
  const [count, setCount] = useState(10);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [testCases, setTestCases] = useState([]);
  const [showCases, setShowCases] = useState(false);

  const canRun = problem?.reference_solution && problem?.parameter_schema?.length > 0;

  const loadTestCases = async () => {
    if (!problem?.id) return;
    const { data } = await supabase
      .from("test_cases")
      .select("id, sequence_number, input_data, expected_output, execution_status, is_sample")
      .eq("problem_id", problem.id)
      .order("sequence_number");
    setTestCases(data || []);
  };

  useEffect(() => { if (problem?.id) loadTestCases(); }, [problem?.id]);

  const generate = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    setProgress({ generated: 0, successful: 0, failed: 0, total: count, progress: 0 });
    try {
      if (onSaveFirst) await onSaveFirst();
      const res = await runTestGeneration(problem, count, setProgress);
      setResult(res);
      loadTestCases();
    } catch (e) { setError(e.message); }
    setRunning(false);
  };

  const deleteAll = async () => {
    if (!confirm("Delete all test cases for this problem?")) return;
    await supabase.from("test_cases").delete().eq("problem_id", problem.id);
    setTestCases([]);
    setResult(null);
  };

  if (!problem?.id) {
    return <div className="admin-alert admin-alert-info">Save the problem first to generate test cases.</div>;
  }

  const pct = progress ? Math.round(progress.progress * 100) : 0;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <span style={{ fontSize: 16, fontWeight: 700, color: "#172F63" }}>
          Test Cases
          <span style={{ fontWeight: 400, fontSize: 13, color: "#64748B", marginLeft: 8 }}>({testCases.length} existing)</span>
        </span>
        {testCases.length > 0 && (
          <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={deleteAll}>Delete All</button>
        )}
      </div>

      {!canRun && (
        <div className="admin-alert admin-alert-warn" style={{ marginBottom: 14 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          Add a reference solution and at least one parameter to enable generation.
        </div>
      )}

      {canRun && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
          <label className="admin-label" style={{ margin: 0, textTransform: "none", letterSpacing: 0, fontSize: 13 }}>Generate</label>
          <input className="admin-input" type="number" min={1} max={100} value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(100, +e.target.value)))}
            style={{ width: 64, textAlign: "center" }} />
          <label style={{ fontSize: 13, color: "#64748B" }}>test cases</label>
          <button className="admin-btn admin-btn-primary" onClick={generate} disabled={running}>
            {running ? "Generating..." : "Generate & Run"}
          </button>
          <span style={{ fontSize: 11, color: "#64748B" }}>
            Saves → generates inputs → runs via Judge0 → stores results
          </span>
        </div>
      )}

      {running && progress && (
        <div style={{ marginBottom: 16 }}>
          <div className="admin-progress" style={{ marginBottom: 6 }}>
            <div className="admin-progress-fill" style={{ width: `${pct}%` }}/>
          </div>
          <div style={{ fontSize: 12, color: "#64748B" }}>
            {progress.generated}/{progress.total} — {progress.successful} passed, {progress.failed} failed
          </div>
        </div>
      )}

      {result && !running && (
        <div className={`admin-alert ${result.failed === result.generated ? "admin-alert-error" : "admin-alert-success"}`} style={{ marginBottom: 14 }}>
          Done: {result.successful} successful, {result.failed} failed out of {result.generated}
        </div>
      )}

      {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 14 }}>{error}</div>}

      {testCases.length > 0 && (
        <div>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setShowCases(!showCases)} style={{ marginBottom: 8 }}>
            {showCases ? "Hide" : "Show"} test cases
          </button>

          {showCases && (
            <div style={{ maxHeight: 400, overflowY: "auto", borderRadius: 10, border: "1px solid #E2E8F0", animation: "adminFadeIn 0.3s ease-out" }}>
              {testCases.map((tc) => (
                <div key={tc.id} style={{ padding: "10px 14px", borderBottom: "1px solid #E2E8F0", fontSize: 13, transition: "background 0.2s" }}
                  onMouseEnter={(e) => e.currentTarget.style.background = "#E2E8F0"}
                  onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: "#172F63" }}>
                      #{tc.sequence_number}
                      {tc.is_sample && <span className="admin-badge admin-badge-yellow" style={{ marginLeft: 6, fontSize: 10 }}>sample</span>}
                    </span>
                    <span className={`admin-badge admin-badge-${tc.execution_status === "success" ? "green" : "red"}`} style={{ fontSize: 10 }}>
                      {tc.execution_status}
                    </span>
                  </div>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", color: "#64748B", whiteSpace: "pre-wrap", marginBottom: 2, fontSize: 12 }}>
                    <strong style={{ color: "#172F63" }}>In:</strong> {tc.input_data?.slice(0, 200)}{tc.input_data?.length > 200 ? "..." : ""}
                  </div>
                  {tc.expected_output && (
                    <div style={{ fontFamily: "'JetBrains Mono', monospace", color: "#16a34a", whiteSpace: "pre-wrap", fontSize: 12 }}>
                      <strong style={{ color: "#172F63" }}>Out:</strong> {tc.expected_output?.slice(0, 200)}{tc.expected_output?.length > 200 ? "..." : ""}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TestGenerator;
