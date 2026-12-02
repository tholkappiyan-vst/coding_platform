import React, { useEffect, useState, useCallback, useRef } from "react";
import CodeEditorWindow from "./CodeEditorWindow";
import { languageOptions } from "../constants/languageOptions";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import useKeyPress from "../hooks/useKeyPress";
import OutputWindow from "./OutputWindow";
import LanguagesDropdown from "./LanguagesDropdown";
import { submitCode } from "../lib/judge0";
import { fetchProblems, fetchTestCases } from "../lib/sheets";
import { submissions as submissionsApi } from "../lib/api";
import useAuth from "../hooks/useAuth";
import { GREEN, RED, YELLOW } from "../constants/colors";
import { slogans } from "../constants/slogans";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

const languageDefaults = {
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, Java!");\n    }\n}`,
  python: `print("Hello, Python!")`,
  c: `#include <stdio.h>\n\nint main() {\n    printf("Hello, C!\\n");\n    return 0;\n}`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, C++!" << endl;\n    return 0;\n}`,
};

function useRotatingIndex(list, intervalMs) {
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * list.length));
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % list.length), intervalMs);
    return () => clearInterval(id);
  }, [list.length, intervalMs]);
  return idx;
}

const Landing = ({ problemId, onBack, allowedLanguages }) => {
  const { user } = useAuth();
  const availableLanguages = allowedLanguages
    ? languageOptions.filter(l => allowedLanguages.includes(l.value))
    : languageOptions;
  const defaultLang = availableLanguages[0] || languageOptions[0];
  const [code, setCode] = useState(languageDefaults[defaultLang.value] || languageDefaults.java);
  const [processing, setProcessing] = useState(false);
  const [theme, setTheme] = useState("vs-dark");
  const [language, setLanguage] = useState(defaultLang);
  const [splitX, setSplitX] = useState(40);
  const [splitY, setSplitY] = useState(65);
  const [activeTab, setActiveTab] = useState("description");
  const [resultTab, setResultTab] = useState("testcase");
  const dragX = useRef(false);
  const dragY = useRef(false);
  const rightRef = useRef(null);

  const [problem, setProblem] = useState(null);
  const [testCases, setTestCases] = useState([]);
  const [activeTestCase, setActiveTestCase] = useState(0);
  const [testResults, setTestResults] = useState([]);
  const [submitResult, setSubmitResult] = useState(null);
  const [submissions, setSubmissions] = useState([]);

  const sloganIdx = useRotatingIndex(slogans, 10000);
  const enterPress = useKeyPress("Enter");
  const ctrlPress = useKeyPress("Control");

  useEffect(() => {
    const onMove = (e) => {
      if (dragX.current) {
        setSplitX(Math.min(70, Math.max(20, (e.clientX / window.innerWidth) * 100)));
      }
      if (dragY.current && rightRef.current) {
        const rect = rightRef.current.getBoundingClientRect();
        setSplitY(Math.min(85, Math.max(30, ((e.clientY - rect.top) / rect.height) * 100)));
      }
    };
    const onUp = () => { dragX.current = false; dragY.current = false; document.body.style.cursor = ""; document.body.style.userSelect = ""; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, []);

  useEffect(() => {
    setTheme("vs");
  }, []);

  useEffect(() => {
    const lang = availableLanguages[0] || languageOptions[0];
    setLanguage(lang);
    setCode(languageDefaults[lang.value] || `// ${lang.label} code`);
  }, [problemId, allowedLanguages?.join(",")]);

  useEffect(() => {
    if (!problemId) return;
    let cancelled = false;
    (async () => {
      try {
        const problems = await fetchProblems();
        const p = problems.find((pr) => pr.id === problemId || pr.id === String(problemId));
        if (cancelled || !p) return;
        setProblem(p);
        const tc = await fetchTestCases(problemId);
        if (!cancelled) setTestCases(tc.filter((t) => !t.hidden));
        if (user) {
          const subs = await submissionsApi.forProblem(problemId);
          if (!cancelled) setSubmissions(subs.map((s) => ({
            id: s.id, timestamp: s.created_at, status: s.status, language: s.language,
            runtime: s.runtime || "—", memory: s.memory || "—",
          })));
        }
      } catch (e) {
        if (!cancelled) toast.error("Failed to load problem: " + e.message, { position: "top-center" });
      }
    })();
    return () => { cancelled = true; };
  }, [problemId, user]);

  const onSelectChange = (sl) => {
    setLanguage(sl);
    setCode(languageDefaults[sl?.value] || `// ${sl?.label || "Selected language"} code`);
  };

  const onChange = (action, data) => {
    if (action === "code") setCode(data);
  };

  const runCode = useCallback(async (isSubmit) => {
    setProcessing(true);
    if (isSubmit) setSubmitResult(null);
    setTestResults([]);
    setResultTab("testresult");

    try {
      const stdin = testCases.length > 0 ? testCases.map(tc => tc.input).join("\n---\n") : "";
      const data = await submitCode(code, language.id, stdin);

      if (data.status?.id === 6) {
        const err = { error: data.compile_output || "Compilation failed.", status: "compile_error" };
        if (isSubmit) {
          setSubmitResult({ status: "compile_error", error: err.error, passed: 0, total: testCases.length || 1, testResults: [] });
        } else {
          setTestResults([err]);
        }
        return;
      }

      if (data.status?.id >= 7) {
        const err = { error: data.stderr || data.message || "Runtime error.", status: "runtime_error" };
        if (isSubmit) {
          setSubmitResult({ status: "runtime_error", error: err.error, passed: 0, total: testCases.length || 1, testResults: [] });
        } else {
          setTestResults([err]);
        }
        return;
      }

      const output = data.stdout || "";
      if (testCases.length > 0) {
        const outputs = output.trim().split("\n---\n");
        const results = testCases.map((tc, i) => {
          const actual = (outputs[i] || "").trim();
          const expected = (tc.expectedOutput || "").trim();
          return { input: tc.input, expectedOutput: tc.expectedOutput, actualOutput: actual, passed: actual === expected, time: data.time, memory: data.memory };
        });
        setTestResults(results);
        if (isSubmit) {
          const passed = results.filter(r => r.passed).length;
          setSubmitResult({ passed, total: results.length, time: data.time, memory: data.memory, testResults: results });
        }
      } else {
        const result = { input: "", expectedOutput: "", actualOutput: output.trim(), passed: true, time: data.time, memory: data.memory };
        setTestResults([result]);
        if (isSubmit) {
          setSubmitResult({ passed: 1, total: 1, time: data.time, memory: data.memory, testResults: [result] });
        }
      }
      toast.success(`${isSubmit ? "Submitted" : "Finished"} in ${data.time || "?"}s`, { position: "top-center", autoClose: 2000 });

      if (isSubmit && user) {
        const status = data.status?.id === 6 ? "compile_error"
          : data.status?.id >= 7 ? "runtime_error"
          : (testCases.length > 0 && testCases.every((tc, i) => {
              const actual = ((data.stdout || "").trim().split("\n---\n")[i] || "").trim();
              return actual === (tc.expectedOutput || "").trim();
            })) ? "accepted" : "wrong_answer";
        submissionsApi.save({
          problem_id: problemId, language: language.value, code, status,
          passed: status === "accepted" ? (testCases.length || 1) : 0,
          total: testCases.length || 1, runtime: data.time, memory: data.memory,
        }).catch(() => {});
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Judge0 request failed.", { position: "top-center", autoClose: 3000 });
    } finally {
      setProcessing(false);
    }
  }, [code, language, testCases, user, problemId]);

  const handleRun = useCallback(() => runCode(false), [runCode]);
  const handleSubmit = useCallback(() => runCode(true), [runCode]);

  useEffect(() => {
    if (enterPress && ctrlPress) handleRun();
  }, [ctrlPress, enterPress, handleRun]);

  const getVerdict = () => {
    if (submitResult) {
      if (submitResult.status === "compile_error") return { text: "Compilation Error", color: RED };
      if (submitResult.passed === submitResult.total) return { text: "Accepted", color: GREEN };
      return { text: `${submitResult.passed}/${submitResult.total} Passed`, color: YELLOW };
    }
    if (testResults.length > 0) {
      const hasError = testResults.some(r => r.error);
      if (hasError) return { text: "Compilation Error", color: RED };
      const passed = testResults.filter(r => r.passed).length;
      const total = testResults.length;
      if (passed === total) return { text: `${passed}/${total} Passed`, color: GREEN };
      return { text: `${passed}/${total} Passed`, color: YELLOW };
    }
    return null;
  };

  const verdict = getVerdict();

  const panelStyle = { background: "#fff", borderRadius: 14, border: "1px solid #E2E8F0", overflow: "hidden" };
  const tabStyle = (active) => ({
    padding: "9px 18px", fontSize: 13, fontWeight: active ? 600 : 500,
    color: active ? "#2563EB" : "#64748B", background: "transparent", border: "none",
    borderBottom: active ? "2px solid #2563EB" : "2px solid transparent", cursor: "pointer",
    fontFamily: "'Inter', sans-serif",
    transition: "all 0.25s ease",
  });

  return (
    <AnimatedCodeBackground opacity={0.18}>
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#EFF6FF", color: "#172F63", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", position: "relative", zIndex: 1 }}>
      <ToastContainer position="top-center" autoClose={2000} hideProgressBar newestOnTop closeOnClick draggable pauseOnHover theme="dark" />

      {/* Navbar */}
      <div style={{ height: 48, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", background: "#fff", borderBottom: "1px solid #E2E8F0", position: "relative", zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {onBack && (
            <button onClick={onBack} className="admin-btn admin-btn-ghost admin-btn-sm" title="Back to problems">←</button>
          )}
          <span style={{ fontSize: 14, color: "#64748B", whiteSpace: "nowrap", fontWeight: 500, letterSpacing: -0.01 }}>Sodak Coding Platform</span>
        </div>
        <div style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", fontSize: 13, color: "#64748B", fontStyle: "italic", whiteSpace: "nowrap", transition: "opacity 0.5s", opacity: 0.7 }}>
          {slogans[sloganIdx]}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {verdict && (
            <span className={`admin-badge admin-badge-${verdict.color === GREEN ? "green" : verdict.color === RED ? "red" : "yellow"}`} style={{ fontSize: 13 }}>
              {verdict.text}
            </span>
          )}
          <button onClick={handleRun} disabled={!code || processing} className="admin-btn admin-btn-success admin-btn-sm"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, opacity: code ? 1 : 0.5, cursor: code ? "pointer" : "not-allowed" }}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: 12, height: 12 }}><path d="M8 5v14l11-7z"/></svg>
            {processing ? "Running..." : "Run"}
          </button>
          <button onClick={handleSubmit} disabled={!code || processing} className="admin-btn admin-btn-primary admin-btn-sm"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, opacity: code ? 1 : 0.5, cursor: code ? "pointer" : "not-allowed" }}
          >
            Submit
          </button>
        </div>
      </div>

      {/* Main content */}
      <div style={{ display: "flex", flex: 1, minHeight: 0, padding: 8, gap: 0 }}>

        {/* Left panel: Question */}
        <div style={{ width: splitX + "%", minWidth: 0, display: "flex", flexDirection: "column", position: "relative", ...panelStyle, marginRight: 0 }}>
          <div style={{ display: "flex", borderBottom: "1px solid #E2E8F0" }}>
            {["Description", "Submissions"].map((t) => (
              <button key={t} onClick={() => setActiveTab(t.toLowerCase())} style={tabStyle(activeTab === t.toLowerCase())}>{t}</button>
            ))}
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>

            {activeTab === "description" && (
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  {problem?.difficulty && (
                    <span className={`admin-badge admin-badge-${problem.difficulty === "easy" ? "green" : problem.difficulty === "medium" ? "yellow" : "red"}`}>
                      {problem.difficulty.charAt(0).toUpperCase() + problem.difficulty.slice(1)}
                    </span>
                  )}
                </div>

                <h1 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 16px", minHeight: 28, color: problem?.title ? "#172F63" : "#64748B" }}>
                  {problem?.title || "—"}
                </h1>

                <div style={{ fontSize: 15, color: "#172F63", lineHeight: 1.8, marginBottom: 20, minHeight: 60 }}>
                  {problem?.description || "Problem description will appear here."}
                </div>

                {problem?.inputFormat && (
                  <div style={{ marginTop: 20 }}>
                    <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8, color: "#172F63" }}>Input Format:</h3>
                    <div style={{ background: "#EFF6FF", borderRadius: 8, padding: "12px 16px", fontSize: 14, fontFamily: "monospace", lineHeight: 1.8, color: "#172F63", whiteSpace: "pre-wrap", border: "1px solid #E2E8F0" }}>
                      {problem.inputFormat}
                    </div>
                  </div>
                )}

                {problem?.outputFormat && (
                  <div style={{ marginTop: 20 }}>
                    <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8, color: "#172F63" }}>Output Format:</h3>
                    <div style={{ background: "#EFF6FF", borderRadius: 8, padding: "12px 16px", fontSize: 14, fontFamily: "monospace", lineHeight: 1.8, color: "#172F63", whiteSpace: "pre-wrap", border: "1px solid #E2E8F0" }}>
                      {problem.outputFormat}
                    </div>
                  </div>
                )}

                {testCases.length > 0 && (
                  <div style={{ marginTop: 20 }}>
                    <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8, color: "#172F63" }}>Examples:</h3>
                    {testCases.map((tc, i) => (
                      <div key={tc.id} style={{ marginTop: i > 0 ? 12 : 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#172F63", marginBottom: 4 }}>Example {i + 1}:</div>
                        <div style={{ background: "#EFF6FF", borderRadius: 8, padding: "12px 16px", fontSize: 14, fontFamily: "monospace", lineHeight: 1.8, color: "#172F63", border: "1px solid #E2E8F0" }}>
                          <div><strong style={{ color: "#172F63" }}>Input:</strong></div>
                          <pre style={{ margin: "2px 0 8px", whiteSpace: "pre-wrap" }}>{tc.input}</pre>
                          <div><strong style={{ color: "#172F63" }}>Output:</strong></div>
                          <pre style={{ margin: "2px 0", whiteSpace: "pre-wrap" }}>{tc.expectedOutput}</pre>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {problem?.constraints?.length > 0 && (
                  <div style={{ marginTop: 20 }}>
                    <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8, color: "#172F63" }}>Constraints:</h3>
                    <ul style={{ fontSize: 15, color: "#172F63", lineHeight: 2, paddingLeft: 20 }}>
                      {problem.constraints.map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === "submissions" && (
              <div>
                {submissions.length === 0 ? (
                  <p style={{ fontSize: 15, color: "#172F63" }}>No submissions yet.</p>
                ) : (
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Status</th>
                        <th>Language</th>
                        <th>Runtime</th>
                        <th>Memory</th>
                      </tr>
                    </thead>
                    <tbody className="admin-stagger">
                      {submissions.map((s) => (
                        <tr key={s.id}>
                          <td style={{ color: s.status === "Accepted" ? GREEN : RED, fontWeight: 600 }}>{s.status}</td>
                          <td>{s.language}</td>
                          <td>{s.runtime}</td>
                          <td>{s.memory}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Vertical drag handle */}
        <div onMouseDown={() => { dragX.current = true; document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none"; }}
          style={{ width: 8, cursor: "col-resize", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 3, height: 40, borderRadius: 2, background: "#E2E8F0", transition: "background 0.15s" }}
            onMouseEnter={(e) => e.currentTarget.style.background = "#94A3B8"}
            onMouseLeave={(e) => e.currentTarget.style.background = "#E2E8F0"} />
        </div>

        {/* Right panel: Editor + Output */}
        <div ref={rightRef} style={{ width: (100 - splitX) + "%", minWidth: 0, display: "flex", flexDirection: "column" }}>

          {/* Editor panel */}
          <div style={{ height: splitY + "%", minHeight: 0, display: "flex", flexDirection: "column", ...panelStyle }}>
            <div style={{ display: "flex", alignItems: "center", padding: "0 4px 0 0", borderBottom: "1px solid #E2E8F0", flexShrink: 0 }}>
              <div style={{ width: 180 }}>
                <LanguagesDropdown onSelectChange={onSelectChange} language={language} options={availableLanguages} />
              </div>
            </div>
            <div style={{ flex: 1, minHeight: 0 }}>
              <CodeEditorWindow code={code} onChange={onChange} language={language?.value} theme={theme} />
            </div>
          </div>

          {/* Horizontal drag handle */}
          <div onMouseDown={() => { dragY.current = true; document.body.style.cursor = "row-resize"; document.body.style.userSelect = "none"; }}
            style={{ height: 8, cursor: "row-resize", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ height: 3, width: 40, borderRadius: 2, background: "#E2E8F0", transition: "background 0.15s" }}
              onMouseEnter={(e) => e.currentTarget.style.background = "#94A3B8"}
              onMouseLeave={(e) => e.currentTarget.style.background = "#E2E8F0"} />
          </div>

          {/* Output panel */}
          <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", ...panelStyle }}>
            <div style={{ display: "flex", alignItems: "center", borderBottom: "1px solid #E2E8F0", flexShrink: 0 }}>
              {["Testcase", "Test Result"].map((t) => (
                <button key={t} onClick={() => setResultTab(t.toLowerCase().replace(" ", ""))} style={tabStyle(resultTab === t.toLowerCase().replace(" ", ""))}>{t}</button>
              ))}
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
              <OutputWindow
                testCases={testCases}
                testResults={testResults}
                submitResult={submitResult}
                activeTab={resultTab}
                activeTestCase={activeTestCase}
                setActiveTestCase={setActiveTestCase}
                processing={processing}
              />
            </div>
          </div>

        </div>
      </div>
    </div>
    </AnimatedCodeBackground>
  );
};

export default Landing;
