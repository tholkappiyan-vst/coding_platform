import { useEffect, useState, useMemo } from "react";
import { fetchProblemList, getDailyProblem } from "../lib/sheets";
import { submissions as submissionsApi } from "../lib/api";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

const DIFFS = ["all", "easy", "medium", "hard"];
const STATUSES = ["all", "solved", "attempted", "unsolved"];

const ProblemList = ({ user, onLogout, onSelect, onAdmin, onProfile, hideHeader }) => {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [diffFilter, setDiffFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [solvedSet, setSolvedSet] = useState(new Set());
  const [attemptedSet, setAttemptedSet] = useState(new Set());

  useEffect(() => {
    Promise.all([fetchProblemList(), submissionsApi.mine().catch(() => [])])
      .then(([p, subs]) => {
        setProblems(p);
        const solved = new Set();
        const attempted = new Set();
        for (const s of subs) {
          attempted.add(s.problem_id);
          if (s.status === "accepted") solved.add(s.problem_id);
        }
        setSolvedSet(solved);
        setAttemptedSet(attempted);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let list = problems;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p => p.title.toLowerCase().includes(q) || String(p.id).includes(q));
    }
    if (diffFilter !== "all") list = list.filter(p => p.difficulty === diffFilter);
    if (statusFilter === "solved") list = list.filter(p => solvedSet.has(p.id));
    else if (statusFilter === "attempted") list = list.filter(p => attemptedSet.has(p.id) && !solvedSet.has(p.id));
    else if (statusFilter === "unsolved") list = list.filter(p => !attemptedSet.has(p.id));
    return list;
  }, [problems, search, diffFilter, statusFilter, solvedSet, attemptedSet]);

  const daily = useMemo(() => getDailyProblem(problems), [problems]);

  const counts = useMemo(() => ({
    total: problems.length,
    easy: problems.filter(p => p.difficulty === "easy").length,
    medium: problems.filter(p => p.difficulty === "medium").length,
    hard: problems.filter(p => p.difficulty === "hard").length,
    solved: solvedSet.size,
  }), [problems, solvedSet]);

  const statusIcon = (id) => {
    if (solvedSet.has(id)) return <span style={{ color: "#16a34a", fontSize: 16, fontWeight: 700 }}>✓</span>;
    if (attemptedSet.has(id)) return <span style={{ color: "#ca8a04", fontSize: 14 }}>○</span>;
    return <span style={{ color: "#64748B", fontSize: 14 }}>—</span>;
  };

  return (
    <AnimatedCodeBackground opacity={0.18}>
      <div className="admin-page" style={{ minHeight: "100vh" }}>
        {!hideHeader && (
          <div className="admin-header">
            <div>
              <h1>Problems</h1>
              <div style={{ fontSize: 13, color: "#64748B", marginTop: 2 }}>
                {loading ? "Loading..." : `${problems.length} problem${problems.length !== 1 ? "s" : ""} available`}
              </div>
            </div>
            <div className="admin-header-actions">
              {onProfile && (
                <button className="admin-btn admin-btn-ghost" onClick={onProfile}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    {user?.username}
                  </span>
                </button>
              )}
              {user && (
                <span className={`admin-badge ${user.role === "admin" ? "admin-badge-green" : "admin-badge-gray"}`}>
                  {user.role}
                </span>
              )}
              {onAdmin && <button className="admin-btn admin-btn-ghost" onClick={onAdmin}>Admin</button>}
              {onLogout && <button className="admin-btn admin-btn-danger" onClick={onLogout}>Logout</button>}
            </div>
          </div>
        )}

        {error && <div className="admin-alert admin-alert-error">{error}</div>}

        {loading ? (
          <div className="admin-section">
            <div className="admin-section-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[1, 2, 3, 4, 5].map(i => <div key={i} className="admin-skeleton" style={{ height: 48 }} />)}
            </div>
          </div>
        ) : (
          <>
            {/* Summary chips */}
            <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", animation: "adminFadeIn 0.3s ease-out" }}>
              <Chip label={`${counts.solved}/${counts.total} Solved`} color="#16a34a" />
              <Chip label={`${counts.easy} Easy`} color="#16a34a" />
              <Chip label={`${counts.medium} Medium`} color="#ca8a04" />
              <Chip label={`${counts.hard} Hard`} color="#dc2626" />
            </div>

            {/* Search + filters */}
            <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap", alignItems: "center", animation: "adminFadeIn 0.3s ease-out 0.05s both" }}>
              <div style={{ position: "relative", flex: "1 1 240px", maxWidth: 360 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }}>
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <input className="admin-input" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search problems..." style={{ paddingLeft: 34 }} />
              </div>

              <FilterGroup label="Difficulty" options={DIFFS} value={diffFilter} onChange={setDiffFilter}
                colors={{ all: null, easy: "#16a34a", medium: "#ca8a04", hard: "#dc2626" }} />

              <FilterGroup label="Status" options={STATUSES} value={statusFilter} onChange={setStatusFilter}
                colors={{ all: null, solved: "#16a34a", attempted: "#ca8a04", unsolved: "#64748B" }} />
            </div>

            {/* Table */}
            {filtered.length === 0 ? (
              <div className="admin-empty" style={{ padding: "40px 20px" }}>
                <div style={{ fontSize: 14, color: "#64748B" }}>
                  {problems.length === 0 ? "No problems available yet." : "No problems match your filters."}
                </div>
              </div>
            ) : (
              <div className="admin-section">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}></th>
                      <th style={{ width: 50 }}>#</th>
                      <th>Title</th>
                      <th style={{ width: 100 }}>Difficulty</th>
                    </tr>
                  </thead>
                  <tbody className="admin-stagger">
                    {daily && !search.trim() && diffFilter === "all" && statusFilter === "all" && (
                      <tr onClick={() => onSelect(daily.id)} style={{
                        cursor: "pointer", background: "#DBEAFE",
                        borderLeft: "3px solid #2563EB",
                      }}>
                        <td style={{ textAlign: "center" }}>{statusIcon(daily.id)}</td>
                        <td style={{ color: "#2563EB", fontWeight: 700 }}>{daily.id}</td>
                        <td style={{ fontWeight: 700 }}>
                          <span style={{ color: "#2563EB", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1, marginRight: 8,
                            padding: "2px 6px", borderRadius: 4, background: "#BFDBFE" }}>Daily</span>
                          {daily.title}
                        </td>
                        <td>
                          <span className={`admin-badge admin-badge-${{ easy: "green", medium: "yellow", hard: "red" }[daily.difficulty] || "gray"}`}>
                            {daily.difficulty.charAt(0).toUpperCase() + daily.difficulty.slice(1)}
                          </span>
                        </td>
                      </tr>
                    )}
                    {filtered.filter(p => !(daily && !search.trim() && diffFilter === "all" && statusFilter === "all" && p.id === daily.id)).map(p => {
                      const badge = p.difficulty === "easy" ? "green" : p.difficulty === "medium" ? "yellow" : "red";
                      return (
                        <tr key={p.id} onClick={() => onSelect(p.id)} style={{ cursor: "pointer" }}>
                          <td style={{ textAlign: "center" }}>{statusIcon(p.id)}</td>
                          <td style={{ color: "#64748B", fontWeight: 500 }}>{p.id}</td>
                          <td style={{ fontWeight: 600 }}>{p.title}</td>
                          <td>
                            <span className={`admin-badge admin-badge-${badge}`}>
                              {p.difficulty.charAt(0).toUpperCase() + p.difficulty.slice(1)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ fontSize: 12, color: "#64748B", marginTop: 12, textAlign: "center" }}>
              Showing {filtered.length} of {problems.length} problems
            </div>
          </>
        )}
      </div>
    </AnimatedCodeBackground>
  );
};

const Chip = ({ label, color }) => (
  <span style={{
    padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600,
    color, border: `1px solid ${color}30`, background: `${color}10`,
  }}>
    {label}
  </span>
);

const FilterGroup = ({ label, options, value, onChange, colors }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 2, background: "#E2E8F0", borderRadius: 8, padding: 2 }}>
    {options.map(opt => {
      const active = value === opt;
      const c = colors[opt];
      return (
        <button key={opt} onClick={() => onChange(opt)} style={{
          padding: "5px 12px", borderRadius: 6, border: "none", cursor: "pointer",
          fontSize: 12, fontWeight: active ? 600 : 500, textTransform: "capitalize",
          color: active ? (c || "#fff") : "#64748B",
          background: active ? (c ? c + "18" : "#E2E8F0") : "transparent",
          transition: "all 0.2s",
        }}>
          {opt}
        </button>
      );
    })}
  </div>
);

export default ProblemList;
