import { useState, useEffect, useMemo } from "react";
import { contestsApi } from "../lib/contests-api";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

const STATUS_STYLE = {
  upcoming: { color: "#ca8a04", label: "Upcoming" },
  live:     { color: "#16a34a", label: "Live" },
  ended:    { color: "#64748B", label: "Ended" },
};

function contestStatus(c) {
  const now = Date.now();
  if (now < new Date(c.start_time).getTime()) return "upcoming";
  if (now < new Date(c.end_time).getTime()) return "live";
  return "ended";
}

function timeLeft(end) {
  const diff = new Date(end).getTime() - Date.now();
  if (diff <= 0) return "Ended";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function timeUntil(start) {
  const diff = new Date(start).getTime() - Date.now();
  if (diff <= 0) return "Starting...";
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

const Contests = ({ profile, onNavigate }) => {
  const [contests, setContests] = useState([]);
  const [registered, setRegistered] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const [cs, regs] = await Promise.all([contestsApi.list(), contestsApi.myRegistrations()]);
        setContests(cs);
        setRegistered(regs);
      } catch {}
      setLoading(false);
    })();
  }, []);

  // tick every second for live countdowns
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const toggleRegister = async (contestId) => {
    setActing(contestId);
    try {
      if (registered.has(contestId)) {
        await contestsApi.unregister(contestId);
        setRegistered(prev => { const s = new Set(prev); s.delete(contestId); return s; });
      } else {
        await contestsApi.register(contestId);
        setRegistered(prev => new Set(prev).add(contestId));
      }
    } catch {}
    setActing(null);
  };

  const { live, upcoming, ended } = useMemo(() => {
    const groups = { live: [], upcoming: [], ended: [] };
    for (const c of contests) groups[contestStatus(c)].push(c);
    return groups;
  }, [contests]);

  if (loading) {
    return (
      <AnimatedCodeBackground opacity={0.15}>
        <div className="admin-page">
          <div className="admin-skeleton" style={{ height: 32, width: 200, marginBottom: 16 }} />
          {[1, 2, 3].map(i => <div key={i} className="admin-skeleton" style={{ height: 100, marginBottom: 12 }} />)}
        </div>
      </AnimatedCodeBackground>
    );
  }

  const renderContest = (c) => {
    const st = contestStatus(c);
    const s = STATUS_STYLE[st];
    const isReg = registered.has(c.id);
    return (
      <div key={c.id} style={{
        padding: "20px 24px", borderRadius: 12,
        border: `1px solid ${st === "live" ? "#86EFAC" : "#E2E8F0"}`,
        background: st === "live" ? "#F0FDF4" : "#fff",
        animation: "adminFadeIn 0.3s ease-out",
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <span style={{ fontSize: 18, fontWeight: 700, color: "#172F63", textTransform: "uppercase" }}>{c.title}</span>
              <span style={{
                display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 10px",
                borderRadius: 12, fontSize: 12, fontWeight: 600,
                color: s.color, border: `1px solid ${s.color}40`, background: s.color + "10",
              }}>
                {st === "live" && <span style={{ width: 6, height: 6, borderRadius: "50%", background: s.color, animation: "adminPulse 1.5s ease infinite" }} />}
                {s.label}
              </span>
            </div>
            {c.description && <div style={{ fontSize: 13, color: "#64748B", marginBottom: 8 }}>{c.description}</div>}
            <div style={{ display: "flex", gap: 20, fontSize: 13, color: "#64748B" }}>
              <span>📅 {new Date(c.start_time).toLocaleDateString()} {new Date(c.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              <span>⏱ {c.duration_minutes} min</span>
              {st === "live" && <span style={{ color: "#16a34a", fontWeight: 600 }}>⏳ {timeLeft(c.end_time)} left</span>}
              {st === "upcoming" && <span style={{ color: "#ca8a04", fontWeight: 600 }}>Starts in {timeUntil(c.start_time)}</span>}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
            {st === "live" && isReg && (
              <button className="admin-btn admin-btn-success" onClick={() => onNavigate("contest-arena", c.id)}
                style={{ padding: "8px 20px", fontWeight: 700 }}>
                Enter Contest →
              </button>
            )}
            {st === "live" && !isReg && (
              <button className="admin-btn admin-btn-primary" onClick={() => toggleRegister(c.id)}
                disabled={acting === c.id} style={{ padding: "8px 20px" }}>
                {acting === c.id ? "..." : "Register & Enter"}
              </button>
            )}
            {st === "upcoming" && (
              <button
                className={`admin-btn ${isReg ? "admin-btn-ghost" : "admin-btn-primary"}`}
                onClick={() => toggleRegister(c.id)} disabled={acting === c.id}
                style={{ padding: "8px 20px" }}>
                {acting === c.id ? "..." : isReg ? "Unregister" : "Register"}
              </button>
            )}
            {st === "ended" && (
              <button className="admin-btn admin-btn-ghost" onClick={() => onNavigate("contest-arena", c.id)}
                style={{ padding: "8px 16px" }}>
                View Results
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <AnimatedCodeBackground opacity={0.15}>
      <div className="admin-page">
        <div style={{ marginBottom: 24, animation: "adminSlideDown 0.5s ease-out" }}>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: "#172F63", margin: 0 }}>Contests</h1>
          <p style={{ fontSize: 14, color: "#64748B", marginTop: 4 }}>
            Compete in timed coding challenges
          </p>
        </div>

        {contests.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon">🏆</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: "#172F63" }}>No contests scheduled</div>
            <div style={{ fontSize: 14, color: "#64748B" }}>Check back soon!</div>
          </div>
        ) : (
          <>
            {live.length > 0 && (
              <div style={{ marginBottom: 28 }}>
                <h2 style={{ fontSize: 16, fontWeight: 700, color: "#16a34a", marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", animation: "adminPulse 1.5s ease infinite" }} />
                  Live Now
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {live.map(renderContest)}
                </div>
              </div>
            )}
            {upcoming.length > 0 && (
              <div style={{ marginBottom: 28 }}>
                <h2 style={{ fontSize: 16, fontWeight: 700, color: "#ca8a04", marginBottom: 12 }}>Upcoming</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {upcoming.map(renderContest)}
                </div>
              </div>
            )}
            {ended.length > 0 && (
              <div style={{ marginBottom: 28 }}>
                <h2 style={{ fontSize: 16, fontWeight: 700, color: "#64748B", marginBottom: 12 }}>Past Contests</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {ended.map(renderContest)}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AnimatedCodeBackground>
  );
};

export default Contests;
