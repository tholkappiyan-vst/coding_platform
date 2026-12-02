import { useState, useEffect, useMemo } from "react";
import { contestsApi } from "../lib/contests-api";
import { supabase } from "../lib/supabase";
import { fetchTestCases } from "../lib/sheets";
import { submitCode } from "../lib/judge0";
import CodeEditorWindow from "./CodeEditorWindow";
import { languageOptions } from "../constants/languageOptions";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

const LANG_IDS = { java: 62, python: 71, c: 50, cpp: 54 };

function timeLeft(end) {
  const diff = new Date(end).getTime() - Date.now();
  if (diff <= 0) return { text: "00:00:00", done: true };
  const h = String(Math.floor(diff / 3600000)).padStart(2, "0");
  const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
  return { text: `${h}:${m}:${s}`, done: false };
}

const ContestArena = ({ contestId, profile, onBack }) => {
  const [contest, setContest] = useState(null);
  const [problems, setProblems] = useState([]);
  const [standings, setStandings] = useState([]);
  const [mySubs, setMySubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeProblem, setActiveProblem] = useState(null);
  const [activeTab, setActiveTab] = useState("problems"); // problems | standings
  const [, setTick] = useState(0);

  // Code editor state
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState(languageOptions.find(l => l.value === "java"));
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [c, cp, subs] = await Promise.all([
          contestsApi.get(contestId),
          contestsApi.getProblems(contestId),
          contestsApi.myContestSubs(contestId),
        ]);
        setContest(c);
        setProblems(cp);
        setMySubs(subs);
        loadStandings();
      } catch {}
      setLoading(false);
    })();
  }, [contestId]);

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Refresh standings periodically
  useEffect(() => {
    const id = setInterval(loadStandings, 30000);
    return () => clearInterval(id);
  }, [contestId]);

  const loadStandings = async () => {
    try {
      const [subs, { data: profiles }] = await Promise.all([
        contestsApi.getStandings(contestId),
        supabase.from("profiles").select("id, username").eq("approval_status", "approved"),
      ]);
      const byUser = {};
      for (const s of subs) {
        if (!byUser[s.user_id]) byUser[s.user_id] = { points: 0, solved: new Set(), lastSolve: 0 };
        if (s.status === "accepted" && !byUser[s.user_id].solved.has(s.problem_id)) {
          byUser[s.user_id].solved.add(s.problem_id);
          byUser[s.user_id].points += s.points_earned;
          const t = new Date(s.submitted_at).getTime();
          if (t > byUser[s.user_id].lastSolve) byUser[s.user_id].lastSolve = t;
        }
      }
      const nameMap = Object.fromEntries((profiles || []).map(p => [p.id, p.username]));
      const ranked = Object.entries(byUser)
        .map(([uid, d]) => ({ userId: uid, username: nameMap[uid] || "?", points: d.points, solved: d.solved.size, lastSolve: d.lastSolve }))
        .sort((a, b) => b.points - a.points || a.lastSolve - b.lastSolve);
      setStandings(ranked);
    } catch {}
  };

  const timer = contest ? timeLeft(contest.end_time) : { text: "--:--:--", done: false };
  const isLive = contest && !timer.done && Date.now() >= new Date(contest.start_time).getTime();
  const isEnded = contest && (timer.done || Date.now() >= new Date(contest.end_time).getTime());

  const solvedSet = useMemo(() => {
    const s = new Set();
    for (const sub of mySubs) { if (sub.status === "accepted") s.add(sub.problem_id); }
    return s;
  }, [mySubs]);

  const handleSubmit = async () => {
    if (!activeProblem || !code.trim()) return;
    setSubmitting(true); setResult(null);
    try {
      const tests = await fetchTestCases(activeProblem.problem_id);
      let passed = 0;
      for (const tc of tests) {
        const r = await submitCode(code, language.id, tc.input);
        const actual = (r.stdout || "").trim();
        const expected = (tc.expectedOutput || "").trim();
        if (actual === expected) passed++;
      }
      const total = tests.length;
      const status = passed === total ? "accepted" : "wrong_answer";
      const cp = problems.find(p => p.problem_id === activeProblem.problem_id);
      const points = status === "accepted" ? (cp?.points || 100) : 0;

      await contestsApi.submitSolution(contestId, activeProblem.problem_id, {
        language: language.value, code, status, passed, total,
        points_earned: points,
      });

      setResult({ status, passed, total, points });
      const updated = await contestsApi.myContestSubs(contestId);
      setMySubs(updated);
      loadStandings();
    } catch (e) { setResult({ status: "error", message: e.message }); }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <AnimatedCodeBackground opacity={0.12}>
        <div className="admin-page">
          <div className="admin-skeleton" style={{ height: 40, width: 300, marginBottom: 16 }} />
          <div className="admin-skeleton" style={{ height: 400 }} />
        </div>
      </AnimatedCodeBackground>
    );
  }

  if (!contest) {
    return (
      <AnimatedCodeBackground opacity={0.12}>
        <div className="admin-page">
          <div className="admin-alert admin-alert-error">Contest not found.</div>
          <button className="admin-btn admin-btn-ghost" onClick={onBack} style={{ marginTop: 12 }}>← Back</button>
        </div>
      </AnimatedCodeBackground>
    );
  }

  // Problem solving view
  if (activeProblem) {
    return (
      <div style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
        {/* Top bar */}
        <div style={{
          height: 48, display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0 16px", borderBottom: "1px solid #E2E8F0",
          background: "#fff", flexShrink: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={() => { setActiveProblem(null); setResult(null); }} style={{
              border: "none", background: "transparent", color: "#64748B", cursor: "pointer", fontSize: 13,
            }}>← Problems</button>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#172F63" }}>{activeProblem.problems?.title}</span>
            <span className="admin-badge admin-badge-saffron" style={{ fontSize: 11 }}>{activeProblem.points} pts</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{
              fontFamily: "'JetBrains Mono', monospace", fontSize: 16, fontWeight: 700,
              color: timer.done ? "#dc2626" : isLive ? "#16a34a" : "#ca8a04",
            }}>{timer.text}</span>
            <select value={language.value} onChange={e => setLanguage(languageOptions.find(l => l.value === e.target.value))}
              style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid #E2E8F0", background: "#E2E8F0", color: "#172F63", fontSize: 13 }}>
              {languageOptions.filter(l => LANG_IDS[l.value]).map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
            <button className="admin-btn admin-btn-success" onClick={handleSubmit}
              disabled={submitting || !isLive} style={{ padding: "6px 18px", fontSize: 13 }}>
              {submitting ? "Running..." : "Submit"}
            </button>
          </div>
        </div>

        {/* Editor */}
        <div style={{ flex: 1, position: "relative" }}>
          <CodeEditorWindow code={code} onChange={(_, val) => setCode(val)} language={language.value} theme="vs-dark" />

          {/* Result toast */}
          {result && (
            <div style={{
              position: "absolute", bottom: 16, right: 16, padding: "12px 20px", borderRadius: 10,
              border: `1px solid ${result.status === "accepted" ? "#86EFAC" : "#FCA5A5"}`,
              background: result.status === "accepted" ? "#DCFCE7" : "#FEE2E2",
              backdropFilter: "blur(8px)", animation: "adminSlideUp 0.3s ease-out",
            }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: result.status === "accepted" ? "#16a34a" : "#dc2626" }}>
                {result.status === "accepted" ? `Accepted! +${result.points} pts` : result.status === "error" ? "Error" : `Wrong Answer (${result.passed}/${result.total})`}
              </div>
              {result.message && <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>{result.message}</div>}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Main contest view
  const myRank = standings.findIndex(s => s.userId === profile?.id) + 1;
  const myPoints = standings.find(s => s.userId === profile?.id)?.points || 0;

  return (
    <AnimatedCodeBackground opacity={0.12}>
      <div className="admin-page">
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={onBack} style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "#172F63", margin: 0 }}>{contest.title}</h1>
            {contest.description && <div style={{ fontSize: 13, color: "#64748B", marginTop: 2 }}>{contest.description}</div>}
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{
              fontFamily: "'JetBrains Mono', monospace", fontSize: 28, fontWeight: 800,
              color: timer.done ? "#dc2626" : isLive ? "#16a34a" : "#ca8a04",
            }}>{timer.text}</div>
            <div style={{ fontSize: 12, color: "#64748B" }}>
              {isEnded ? "Contest ended" : isLive ? "Time remaining" : "Starts soon"}
            </div>
          </div>
        </div>

        {/* Stats bar */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
          {[
            { label: "Problems", value: problems.length, color: "#2563EB" },
            { label: "Your Points", value: myPoints, color: "#2563EB" },
            { label: "Your Rank", value: myRank || "—", color: "#ca8a04" },
            { label: "Solved", value: solvedSet.size, color: "#16a34a" },
          ].map(s => (
            <div key={s.label} style={{
              padding: "14px 16px", borderRadius: 10, border: "1px solid #E2E8F0",
              textAlign: "center",
            }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4, marginBottom: 16 }}>
          {["problems", "standings"].map(t => (
            <button key={t} onClick={() => setActiveTab(t)} style={{
              padding: "8px 18px", borderRadius: 8, border: "none", cursor: "pointer",
              fontSize: 14, fontWeight: activeTab === t ? 600 : 500, textTransform: "capitalize",
              color: activeTab === t ? "#2563EB" : "#64748B",
              background: activeTab === t ? "#DBEAFE" : "transparent",
            }}>{t}</button>
          ))}
        </div>

        {/* Problems list */}
        {activeTab === "problems" && (
          <div className="admin-section">
            {problems.length === 0 ? (
              <div className="admin-empty" style={{ padding: 32 }}>
                <div style={{ fontSize: 14, color: "#64748B" }}>No problems assigned to this contest yet.</div>
              </div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>#</th>
                    <th>Problem</th>
                    <th style={{ width: 90 }}>Difficulty</th>
                    <th style={{ width: 70 }}>Points</th>
                    <th style={{ width: 80 }}>Status</th>
                    <th style={{ width: 90 }}></th>
                  </tr>
                </thead>
                <tbody className="admin-stagger">
                  {problems.map((p, i) => {
                    const solved = solvedSet.has(p.problem_id);
                    return (
                      <tr key={p.id}>
                        <td style={{ fontWeight: 600, color: "#64748B" }}>{i + 1}</td>
                        <td style={{ fontWeight: 600 }}>{p.problems?.title || `Problem #${p.problem_id}`}</td>
                        <td>
                          <span className={`admin-badge admin-badge-${{ easy: "green", medium: "yellow", hard: "red" }[p.problems?.difficulty] || "gray"}`}>
                            {p.problems?.difficulty || "—"}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: "#2563EB" }}>{p.points}</td>
                        <td>
                          {solved ? (
                            <span className="admin-badge admin-badge-green">Solved</span>
                          ) : mySubs.some(s => s.problem_id === p.problem_id) ? (
                            <span className="admin-badge admin-badge-yellow">Tried</span>
                          ) : (
                            <span style={{ color: "#64748B" }}>—</span>
                          )}
                        </td>
                        <td>
                          {isLive && !solved && (
                            <button className="admin-btn admin-btn-primary admin-btn-sm"
                              onClick={() => { setActiveProblem(p); setCode(""); setResult(null); }}>
                              Solve
                            </button>
                          )}
                          {isLive && solved && (
                            <button className="admin-btn admin-btn-ghost admin-btn-sm"
                              onClick={() => { setActiveProblem(p); setCode(""); setResult(null); }}>
                              Retry
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Standings */}
        {activeTab === "standings" && (
          <div className="admin-section">
            {standings.length === 0 ? (
              <div className="admin-empty" style={{ padding: 32 }}>
                <div style={{ fontSize: 14, color: "#64748B" }}>No submissions yet.</div>
              </div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 50 }}>Rank</th>
                    <th>User</th>
                    <th style={{ width: 80 }}>Points</th>
                    <th style={{ width: 80 }}>Solved</th>
                  </tr>
                </thead>
                <tbody className="admin-stagger">
                  {standings.map((s, i) => {
                    const isMe = s.userId === profile?.id;
                    return (
                      <tr key={s.userId} style={{ background: isMe ? "#DBEAFE" : undefined }}>
                        <td style={{ fontWeight: 700, color: i < 3 ? "#2563EB" : "#64748B" }}>
                          {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                        </td>
                        <td style={{ fontWeight: isMe ? 700 : 500, color: isMe ? "#2563EB" : "#fff" }}>
                          {s.username}{isMe ? " (You)" : ""}
                        </td>
                        <td style={{ fontWeight: 700, color: "#2563EB" }}>{s.points}</td>
                        <td>{s.solved}/{problems.length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </AnimatedCodeBackground>
  );
};

export default ContestArena;
