import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { fetchProblemList } from "../lib/sheets";
import { getRatingColor, computeRatingHistory } from "../lib/stats";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

const Leaderboard = ({ profile }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [{ data: profiles }, { data: subs }, problems] = await Promise.all([
          supabase.from("profiles").select("id, username, created_at").eq("approval_status", "approved"),
          supabase.from("submissions").select("user_id, problem_id, status, created_at").order("created_at"),
          fetchProblemList(),
        ]);

        const byUser = {};
        for (const s of (subs || [])) {
          if (!byUser[s.user_id]) byUser[s.user_id] = [];
          byUser[s.user_id].push(s);
        }

        const ranked = (profiles || []).map(p => {
          const userSubs = byUser[p.id] || [];
          const solved = new Set();
          const attempted = new Set();
          let totalSubs = userSubs.length;

          for (const s of userSubs) {
            attempted.add(s.problem_id);
            if (s.status === "accepted") solved.add(s.problem_id);
          }

          const ratingHistory = computeRatingHistory(userSubs, problems);
          const rating = ratingHistory.length > 0 ? ratingHistory[ratingHistory.length - 1].rating : 0;

          const days = new Set(userSubs.map(s => s.created_at?.slice(0, 10)));
          const sortedDays = [...days].sort().reverse();
          const today = new Date().toISOString().slice(0, 10);
          let streak = 0;
          if (sortedDays[0] === today || sortedDays[0] === new Date(Date.now() - 86400000).toISOString().slice(0, 10)) {
            streak = 1;
            for (let i = 1; i < sortedDays.length; i++) {
              if ((new Date(sortedDays[i - 1]) - new Date(sortedDays[i])) / 86400000 === 1) streak++;
              else break;
            }
          }

          return {
            id: p.id,
            username: p.username,
            solved: solved.size,
            attempted: attempted.size,
            totalSubs,
            rating,
            streak,
            isMe: p.id === profile?.id,
          };
        });

        ranked.sort((a, b) => b.rating - a.rating || b.solved - a.solved);
        setUsers(ranked);
      } catch {}
      setLoading(false);
    })();
  }, [profile?.id]);

  const myRank = useMemo(() => {
    const idx = users.findIndex(u => u.isMe);
    return idx >= 0 ? idx + 1 : null;
  }, [users]);

  return (
    <AnimatedCodeBackground opacity={0.15}>
      <div className="admin-page">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, animation: "adminSlideDown 0.5s ease-out" }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700, color: "#172F63", margin: 0 }}>Leaderboard</h1>
            <p style={{ fontSize: 13, color: "#64748B", marginTop: 4 }}>
              {loading ? "Loading..." : `${users.length} coders ranked`}
            </p>
          </div>
          {myRank && (
            <div style={{
              padding: "10px 20px", borderRadius: 12, border: "1px solid #93C5FD",
              background: "#DBEAFE", display: "flex", alignItems: "center", gap: 12,
            }}>
              <span style={{ fontSize: 13, color: "#64748B" }}>Your Rank</span>
              <span style={{ fontSize: 28, fontWeight: 800, color: "#2563EB" }}>#{myRank}</span>
            </div>
          )}
        </div>

        {loading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="admin-skeleton" style={{ height: 52 }} />)}
          </div>
        ) : users.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon">🏆</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: "#172F63" }}>No rankings yet</div>
            <div style={{ fontSize: 14, color: "#64748B" }}>Be the first to solve a problem!</div>
          </div>
        ) : (
          <>
            {/* Top 3 podium */}
            {users.length >= 3 && (
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 24,
                animation: "adminFadeInScale 0.5s ease-out both",
              }}>
                {[1, 0, 2].map(idx => {
                  const u = users[idx];
                  if (!u) return null;
                  const rank = idx + 1;
                  const medals = ["🥇", "🥈", "🥉"];
                  const heights = [140, 160, 120];
                  const rColor = getRatingColor(u.rating);
                  return (
                    <div key={u.id} style={{
                      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end",
                      minHeight: heights[idx], padding: "16px 12px", borderRadius: 12,
                      border: `1px solid ${u.isMe ? "#60A5FA" : "#E2E8F0"}`,
                      background: u.isMe ? "#DBEAFE" : "#fff",
                    }}>
                      <span style={{ fontSize: 32 }}>{medals[idx]}</span>
                      <div style={{
                        width: 40, height: 40, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                        background: rColor + "25", color: rColor, fontSize: 16, fontWeight: 700, marginTop: 8,
                      }}>
                        {(u.username || "?")[0].toUpperCase()}
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: u.isMe ? "#2563EB" : "#172F63", marginTop: 6, textAlign: "center" }}>
                        {u.username}{u.isMe ? " (You)" : ""}
                      </div>
                      <div style={{ fontSize: 20, fontWeight: 800, color: rColor, marginTop: 2 }}>{u.rating}</div>
                      <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>{u.solved} solved</div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Full list */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }} className="admin-stagger">
              {users.map((u, i) => {
                const rank = i + 1;
                const rColor = getRatingColor(u.rating);
                return (
                  <div key={u.id} style={{
                    display: "flex", alignItems: "center", gap: 16, padding: "14px 20px",
                    borderRadius: 12, border: `1px solid ${u.isMe ? "#60A5FA" : "#E2E8F0"}`,
                    background: u.isMe ? "#DBEAFE" : "#fff",
                  }}>
                    <span style={{ width: 32, fontSize: 14, fontWeight: 700, color: rank <= 3 ? "#2563EB" : "#64748B", textAlign: "center" }}>
                      {rank}
                    </span>
                    <div style={{
                      width: 36, height: 36, borderRadius: "50%", flexShrink: 0,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: rColor + "20", color: rColor, fontSize: 14, fontWeight: 700,
                    }}>
                      {(u.username || "?")[0].toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: u.isMe ? 700 : 600, color: u.isMe ? "#2563EB" : "#172F63" }}>
                        {u.username}{u.isMe ? " (You)" : ""}
                      </div>
                      <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>{u.solved} solved · {u.totalSubs} submissions</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 18, fontWeight: 800, color: rColor }}>{u.rating}</div>
                      {u.streak > 0 && <div style={{ fontSize: 11, color: "#2563EB", fontWeight: 600, marginTop: 2 }}>🔥 {u.streak}d</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </AnimatedCodeBackground>
  );
};

export default Leaderboard;
