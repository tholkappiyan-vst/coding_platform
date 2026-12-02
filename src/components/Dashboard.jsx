import { useState, useEffect, useMemo } from "react";
import { submissions as submissionsApi } from "../lib/api";
import { fetchProblemList, getDailyProblem } from "../lib/sheets";
import { supabase } from "../lib/supabase";
import { computeStats, getRatingColor, computeRatingHistory, RATING_BANDS } from "../lib/stats";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

const StatCard = ({ label, value, color, sub }) => (
  <div style={{
    padding: 20, borderRadius: 14, border: "1px solid #E2E8F0",
    background: "#fff", display: "flex", flexDirection: "column", gap: 2,
    animation: "adminFadeInScale 0.4s ease-out both",
    transition: "all 0.2s ease",
  }}>
    <div style={{ fontSize: 11, fontWeight: 600, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.8px" }}>{label}</div>
    <div style={{ fontSize: 28, fontWeight: 800, color, letterSpacing: -1, lineHeight: 1.2 }}>{value}</div>
    {sub && <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>{sub}</div>}
  </div>
);

const Dashboard = ({ profile, onNavigate }) => {
  const [subs, setSubs] = useState([]);
  const [problems, setProblems] = useState([]);
  const [topUsers, setTopUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      submissionsApi.all(),
      fetchProblemList(),
      supabase.from("profiles").select("id, username").eq("approval_status", "approved"),
      supabase.from("submissions").select("user_id, problem_id, status, created_at").order("created_at"),
    ])
      .then(([mySubs, probs, { data: profiles }, { data: allSubs }]) => {
        setSubs(mySubs);
        setProblems(probs);
        const byUser = {};
        for (const s of (allSubs || [])) {
          if (!byUser[s.user_id]) byUser[s.user_id] = [];
          byUser[s.user_id].push(s);
        }
        const ranked = (profiles || []).map(p => {
          const us = byUser[p.id] || [];
          const solved = new Set();
          for (const s of us) { if (s.status === "accepted") solved.add(s.problem_id); }
          const rh = computeRatingHistory(us, probs);
          const rating = rh.length > 0 ? rh[rh.length - 1].rating : 0;
          return { id: p.id, username: p.username, solved: solved.size, rating, isMe: p.id === profile?.id };
        }).sort((a, b) => b.rating - a.rating || b.solved - a.solved).slice(0, 5);
        setTopUsers(ranked);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [profile?.id]);

  const stats = useMemo(() => computeStats(subs, problems), [subs, problems]);
  const daily = useMemo(() => getDailyProblem(problems), [problems]);
  const solvedIds = useMemo(() => {
    const s = new Set();
    for (const sub of subs) { if (sub.status === "accepted") s.add(sub.problem_id); }
    return s;
  }, [subs]);

  const recentSubs = useMemo(() => {
    const problemMap = Object.fromEntries(problems.map(p => [p.id, p]));
    return subs.slice(0, 5).map(s => ({ ...s, problem: problemMap[s.problem_id] }));
  }, [subs, problems]);

  const diffBreakdown = useMemo(() => {
    const solved = new Set();
    for (const s of subs) { if (s.status === "accepted") solved.add(s.problem_id); }
    const counts = { easy: 0, medium: 0, hard: 0 };
    const totals = { easy: 0, medium: 0, hard: 0 };
    for (const p of problems) {
      const d = p.difficulty || "easy";
      if (totals[d] !== undefined) totals[d]++;
      if (solved.has(p.id) && counts[d] !== undefined) counts[d]++;
    }
    return { counts, totals };
  }, [subs, problems]);

  const ratingColor = getRatingColor(stats.currentRating);

  if (loading) {
    return (
      <AnimatedCodeBackground opacity={0.12}>
        <div className="admin-page">
          <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: "40px 0" }}>
            <div className="admin-skeleton" style={{ height: 40, width: 300 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
              {[1, 2, 3, 4].map(i => <div key={i} className="admin-skeleton" style={{ height: 90 }} />)}
            </div>
            <div className="admin-skeleton" style={{ height: 200 }} />
          </div>
        </div>
      </AnimatedCodeBackground>
    );
  }

  return (
    <AnimatedCodeBackground opacity={0.12}>
      <div className="admin-page">
        <div style={{ marginBottom: 28, animation: "adminSlideDown 0.4s ease-out" }}>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: "#172F63", margin: 0, letterSpacing: -0.5 }}>
            Welcome back{profile?.username ? `, ${profile.username}` : ""}
          </h1>
          <p style={{ fontSize: 14, color: "#64748B", marginTop: 6 }}>
            Keep building. Keep shipping.
          </p>
        </div>

        {daily && (
          <div onClick={() => onNavigate("editor", daily.id)} style={{
            display: "flex", alignItems: "center", gap: 16, padding: "16px 20px", borderRadius: 14, marginBottom: 24,
            border: "1px solid #DBEAFE", background: "#EFF6FF",
            cursor: "pointer", animation: "adminSlideDown 0.4s ease-out 0.05s both",
            transition: "border-color 0.2s, background 0.2s",
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = "#93C5FD"; e.currentTarget.style.background = "#DBEAFE"; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = "#DBEAFE"; e.currentTarget.style.background = "#EFF6FF"; }}
          >
            <div style={{ width: 40, height: 40, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
              background: "#DBEAFE", flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#2563EB", textTransform: "uppercase", letterSpacing: 1, marginBottom: 2 }}>
                Daily Challenge
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#172F63" }}>{daily.title}</div>
            </div>
            <span className={`admin-badge admin-badge-${{ easy: "green", medium: "yellow", hard: "red" }[daily.difficulty] || "gray"}`}>
              {daily.difficulty}
            </span>
            {solvedIds.has(daily.id) ? (
              <span className="admin-badge admin-badge-green">Solved</span>
            ) : (
              <span style={{ color: "#2563EB", fontSize: 13, fontWeight: 600 }}>Solve →</span>
            )}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 28 }}>
          <StatCard label="Solved" value={stats.solved} color="#16a34a" />
          <StatCard label="Streak" value={`${stats.streak}d`} color="#2563EB" sub={stats.streak > 0 ? "active" : "start today"} />
          <StatCard label="Accept Rate" value={`${stats.acceptRate}%`} color="#ca8a04" />
          <StatCard label="Rating" value={stats.currentRating} color={ratingColor} sub={`peak ${stats.maxRating}`} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 28 }}>
          <div style={{ padding: 22, borderRadius: 14, border: "1px solid #E2E8F0", background: "#fff", animation: "adminSlideUp 0.4s ease-out both" }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#172F63", marginBottom: 18, letterSpacing: -0.02 }}>Progress</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {["easy", "medium", "hard"].map(d => {
                const solved = diffBreakdown.counts[d];
                const total = diffBreakdown.totals[d];
                const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
                const colors = { easy: "#16a34a", medium: "#ca8a04", hard: "#dc2626" };
                return (
                  <div key={d}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: colors[d], textTransform: "capitalize" }}>{d}</span>
                      <span style={{ fontSize: 12, color: "#64748B", fontWeight: 500 }}>{solved}/{total}</span>
                    </div>
                    <div style={{ height: 5, borderRadius: 3, background: "#E2E8F0", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, borderRadius: 3, background: colors[d], transition: "width 0.6s ease", opacity: 0.85 }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <button onClick={() => onNavigate("problems")} style={{
              marginTop: 4, padding: "8px 16px", borderRadius: 8, border: "1px solid #BFDBFE",
              background: "transparent", color: "#2563EB", fontSize: 13, fontWeight: 600, cursor: "pointer",
              fontFamily: "'Inter', sans-serif", transition: "all 0.15s",
            }}>
              Solve Problems →
            </button>
          </div>

          <div style={{ padding: 22, borderRadius: 14, border: "1px solid #E2E8F0", background: "#fff", animation: "adminSlideUp 0.4s ease-out 0.08s both" }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#172F63", marginBottom: 18, letterSpacing: -0.02 }}>Rating</h3>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 18 }}>
              <span style={{ fontSize: 48, fontWeight: 800, color: ratingColor, lineHeight: 1, letterSpacing: -2 }}>{stats.currentRating}</span>
              <span style={{ fontSize: 13, color: "#64748B" }}>/ {stats.maxRating} peak</span>
            </div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 18 }}>
              {RATING_BANDS.slice(0, 5).map(b => {
                const active = stats.currentRating >= b.min && stats.currentRating < b.max;
                return (
                  <span key={b.min} style={{
                    display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11,
                    padding: "3px 8px", borderRadius: 6, fontWeight: 500,
                    color: active ? "#fff" : "#64748B",
                    background: active ? b.color + "25" : "transparent",
                    border: active ? `1px solid ${b.color}40` : "1px solid transparent",
                  }}>
                    <span style={{ width: 6, height: 6, borderRadius: 2, background: b.color, opacity: active ? 1 : 0.3 }} />
                    {b.label}
                  </span>
                );
              })}
            </div>
            <button onClick={() => onNavigate("profile")} style={{
              padding: "8px 16px", borderRadius: 8, border: "1px solid #E2E8F0",
              background: "transparent", color: "#64748B", fontSize: 13, fontWeight: 500, cursor: "pointer",
              fontFamily: "'Inter', sans-serif", transition: "all 0.15s",
            }}>
              View Profile →
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 28 }}>
          <div style={{ borderRadius: 14, border: "1px solid #E2E8F0", background: "#fff", overflow: "hidden", animation: "adminSlideUp 0.4s ease-out 0.16s both" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 20px", borderBottom: "1px solid #E2E8F0" }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: "#172F63", margin: 0 }}>Recent Submissions</h3>
              <button onClick={() => onNavigate("profile")} style={{
                border: "none", background: "transparent", color: "#2563EB", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter', sans-serif",
              }}>
                View All →
              </button>
            </div>
            {recentSubs.length === 0 ? (
              <div style={{ padding: "36px 20px", textAlign: "center" }}>
                <div style={{ fontSize: 13, color: "#64748B", marginBottom: 10 }}>No submissions yet</div>
                <button onClick={() => onNavigate("problems")} className="admin-btn admin-btn-primary admin-btn-sm">
                  Start Solving
                </button>
              </div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr><th>Problem</th><th>Status</th><th>Lang</th><th>Time</th></tr>
                </thead>
                <tbody className="admin-stagger">
                  {recentSubs.map(s => {
                    const badge = s.status === "accepted" ? "green" : s.status === "wrong_answer" ? "red" : "yellow";
                    return (
                      <tr key={s.id}>
                        <td style={{ fontWeight: 600 }}>{s.problem?.title || `#${s.problem_id}`}</td>
                        <td><span className={`admin-badge admin-badge-${badge}`}>{s.status.replace(/_/g, " ")}</span></td>
                        <td style={{ textTransform: "capitalize", color: "#64748B" }}>{s.language}</td>
                        <td style={{ color: "#64748B", fontSize: 12 }}>{timeAgo(s.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ borderRadius: 14, border: "1px solid #E2E8F0", background: "#fff", overflow: "hidden", animation: "adminSlideUp 0.4s ease-out 0.2s both" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 20px", borderBottom: "1px solid #E2E8F0" }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: "#172F63", margin: 0 }}>Top Coders</h3>
              <button onClick={() => onNavigate("leaderboard")} style={{
                border: "none", background: "transparent", color: "#2563EB", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter', sans-serif",
              }}>
                Full Board →
              </button>
            </div>
            {topUsers.length === 0 ? (
              <div style={{ padding: "36px 20px", textAlign: "center", fontSize: 13, color: "#64748B" }}>No rankings yet</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "6px 0" }}>
                {topUsers.map((u, i) => {
                  const rColor = getRatingColor(u.rating);
                  return (
                    <div key={u.id} style={{
                      display: "flex", alignItems: "center", gap: 12, padding: "9px 20px",
                      background: u.isMe ? "#EFF6FF" : "transparent",
                      transition: "background 0.15s",
                    }}>
                      <span style={{ width: 20, fontSize: 12, fontWeight: 700, color: i < 3 ? "#2563EB" : "#64748B", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                        {i + 1}
                      </span>
                      <div style={{
                        width: 26, height: 26, borderRadius: 7, flexShrink: 0,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: rColor + "18", color: rColor, fontSize: 11, fontWeight: 700,
                      }}>
                        {(u.username || "?")[0].toUpperCase()}
                      </div>
                      <span style={{ flex: 1, fontSize: 13, fontWeight: u.isMe ? 700 : 500, color: u.isMe ? "#2563EB" : "#172F63" }}>
                        {u.username}{u.isMe ? " (You)" : ""}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: rColor, fontVariantNumeric: "tabular-nums" }}>{u.rating}</span>
                      <span style={{ fontSize: 11, color: "#64748B", width: 56, textAlign: "right" }}>{u.solved} solved</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AnimatedCodeBackground>
  );
};

function timeAgo(dateStr) {
  if (!dateStr) return "—";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

export default Dashboard;
