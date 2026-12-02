import { useState, useEffect, useMemo, useRef } from "react";
import { submissions as submissionsApi, profileApi } from "../lib/api";
import { fetchProblemList } from "../lib/sheets";
import useAuth from "../hooks/useAuth";
import { computeStats, getRatingColor, RATING_BANDS } from "../lib/stats";
import { IT_DOMAINS, COLLEGES } from "../constants/profileOptions";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

function RatingGraph({ history }) {
  const [hover, setHover] = useState(null);

  if (history.length === 0) {
    return <div style={{ fontSize: 14, color: "#64748B", padding: "20px 0" }}>No submissions yet. Solve problems to build your rating.</div>;
  }

  const W = 800, H = 280, PAD_L = 50, PAD_R = 20, PAD_T = 20, PAD_B = 40;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;
  const maxRating = Math.max(400, ...history.map(h => h.rating));
  const yMax = Math.ceil(maxRating / 400) * 400;

  const xScale = (i) => PAD_L + (i / Math.max(1, history.length - 1)) * chartW;
  const yScale = (r) => PAD_T + chartH - (r / yMax) * chartH;

  const linePath = history.map((h, i) => `${i === 0 ? "M" : "L"}${xScale(i).toFixed(1)},${yScale(h.rating).toFixed(1)}`).join(" ");
  const areaPath = linePath + ` L${xScale(history.length - 1).toFixed(1)},${yScale(0).toFixed(1)} L${xScale(0).toFixed(1)},${yScale(0).toFixed(1)} Z`;

  const currentRating = history[history.length - 1]?.rating || 0;
  const currentColor = getRatingColor(currentRating);

  const yTicks = [];
  for (let r = 0; r <= yMax; r += 400) yTicks.push(r);

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const mx = ((e.clientX - rect.left) / rect.width) * W;
          const idx = Math.round(((mx - PAD_L) / chartW) * (history.length - 1));
          if (idx >= 0 && idx < history.length) setHover(idx);
          else setHover(null);
        }}
      >
        {RATING_BANDS.filter(b => b.min < yMax).map(b => {
          const y1 = yScale(Math.min(b.max, yMax));
          const y2 = yScale(b.min);
          return <rect key={b.min} x={PAD_L} y={y1} width={chartW} height={y2 - y1} fill={b.color} opacity={0.06} />;
        })}

        {yTicks.map(r => (
          <g key={r}>
            <line x1={PAD_L} y1={yScale(r)} x2={W - PAD_R} y2={yScale(r)} stroke="#E2E8F0" strokeWidth="1" />
            <text x={PAD_L - 8} y={yScale(r) + 4} fill="#64748B" fontSize="11" textAnchor="end">{r}</text>
          </g>
        ))}

        <defs>
          <linearGradient id="ratingGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={currentColor} stopOpacity="0.3" />
            <stop offset="100%" stopColor={currentColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#ratingGrad)" />
        <path d={linePath} fill="none" stroke={currentColor} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />

        {history.map((h, i) => (
          <circle key={i} cx={xScale(i)} cy={yScale(h.rating)} r={hover === i ? 5 : 2.5}
            fill={getRatingColor(h.rating)} stroke={hover === i ? "#fff" : "none"} strokeWidth="2"
            style={{ transition: "r 0.15s" }} />
        ))}

        {[0, Math.floor(history.length / 2), history.length - 1].filter((v, i, a) => a.indexOf(v) === i).map(i => (
          <text key={i} x={xScale(i)} y={H - 8} fill="#64748B" fontSize="11" textAnchor="middle">
            {new Date(history[i].date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </text>
        ))}

        {hover !== null && history[hover] && (
          <g>
            <line x1={xScale(hover)} y1={PAD_T} x2={xScale(hover)} y2={PAD_T + chartH} stroke="#E2E8F0" strokeWidth="1" strokeDasharray="4,4" />
            <rect x={xScale(hover) - 55} y={yScale(history[hover].rating) - 38} width={110} height={32} rx={6} fill="rgba(0,0,0,0.9)" stroke="#E2E8F0" strokeWidth="1" />
            <text x={xScale(hover)} y={yScale(history[hover].rating) - 20} fill="#fff" fontSize="12" fontWeight="600" textAnchor="middle">
              Rating: {history[hover].rating}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

function SearchableDropdown({ value, onChange, options, placeholder }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = query
    ? options.filter(o => o.toLowerCase().includes(query.toLowerCase())).slice(0, 50)
    : options.slice(0, 50);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <input className="admin-input" value={open ? query : (value || "")}
        placeholder={placeholder}
        onFocus={() => { setOpen(true); setQuery(value || ""); }}
        onChange={e => { setQuery(e.target.value); if (!open) setOpen(true); }} />
      {open && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0, zIndex: 50, marginTop: 4,
          maxHeight: 220, overflowY: "auto", borderRadius: 8,
          border: "1px solid #E2E8F0", background: "#fff",
          backdropFilter: "blur(12px)", boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
        }}>
          {filtered.length === 0 ? (
            <div style={{ padding: "10px 14px", fontSize: 13, color: "#64748B" }}>
              No matches — type to use custom value
            </div>
          ) : filtered.map(o => (
            <div key={o} onClick={() => { onChange(o); setOpen(false); setQuery(""); }}
              style={{
                padding: "8px 14px", fontSize: 13, cursor: "pointer", color: o === value ? "#2563EB" : "#172F63",
                background: o === value ? "#DBEAFE" : "transparent",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "#E2E8F0"}
              onMouseLeave={e => e.currentTarget.style.background = o === value ? "#DBEAFE" : "transparent"}>
              {o}
            </div>
          ))}
          {query && !options.some(o => o.toLowerCase() === query.toLowerCase()) && (
            <div onClick={() => { onChange(query); setOpen(false); setQuery(""); }}
              style={{ padding: "8px 14px", fontSize: 13, cursor: "pointer", color: "#16a34a", borderTop: "1px solid #E2E8F0" }}
              onMouseEnter={e => e.currentTarget.style.background = "#F0FDF4"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              Use "{query}"
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MultiSelectDropdown({ value, onChange, options, placeholder }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = useMemo(() => (value || "").split(",").map(s => s.trim()).filter(Boolean), [value]);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggle = (item) => {
    const next = selected.includes(item) ? selected.filter(s => s !== item) : [...selected, item];
    onChange(next.join(", "));
  };

  const filtered = query
    ? options.filter(o => o.toLowerCase().includes(query.toLowerCase()) && !selected.includes(o)).slice(0, 40)
    : options.filter(o => !selected.includes(o)).slice(0, 40);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {/* Selected chips */}
      {selected.length > 0 && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 6 }}>
          {selected.map(s => (
            <span key={s} onClick={() => toggle(s)} style={{
              display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 4,
              fontSize: 11, fontWeight: 600, cursor: "pointer",
              background: "#DBEAFE", color: "#2563EB", border: "1px solid #93C5FD",
            }}>
              {s}
              <span style={{ fontSize: 13, lineHeight: 1, marginLeft: 2 }}>&times;</span>
            </span>
          ))}
        </div>
      )}
      <input className="admin-input" value={query} placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={e => { setQuery(e.target.value); if (!open) setOpen(true); }} />
      {open && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0, zIndex: 50, marginTop: 4,
          maxHeight: 220, overflowY: "auto", borderRadius: 8,
          border: "1px solid #E2E8F0", background: "#fff",
          backdropFilter: "blur(12px)", boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
        }}>
          {filtered.length === 0 && !query ? (
            <div style={{ padding: "10px 14px", fontSize: 13, color: "#64748B" }}>All options selected</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "10px 14px", fontSize: 13, color: "#64748B" }}>No matches</div>
          ) : filtered.map(o => (
            <div key={o} onClick={() => { toggle(o); setQuery(""); }}
              style={{ padding: "8px 14px", fontSize: 13, cursor: "pointer", color: "#172F63" }}
              onMouseEnter={e => e.currentTarget.style.background = "#E2E8F0"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              {o}
            </div>
          ))}
          {query && !options.some(o => o.toLowerCase() === query.toLowerCase()) && (
            <div onClick={() => { toggle(query); setQuery(""); }}
              style={{ padding: "8px 14px", fontSize: 13, cursor: "pointer", color: "#16a34a", borderTop: "1px solid #E2E8F0" }}
              onMouseEnter={e => e.currentTarget.style.background = "#F0FDF4"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              Add "{query}"
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const ProfilePage = ({ profile: initialProfile, onBack }) => {
  const { user } = useAuth();
  const [subs, setSubs] = useState([]);
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);
  const [form, setForm] = useState({});
  const [profile, setProfile] = useState(initialProfile);

  useEffect(() => { setProfile(initialProfile); }, [initialProfile]);

  useEffect(() => {
    Promise.all([submissionsApi.all(), fetchProblemList()])
      .then(([s, p]) => { setSubs(s); setProblems(p); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => computeStats(subs, problems), [subs, problems]);
  const problemMap = useMemo(() => Object.fromEntries(problems.map(p => [p.id, p])), [problems]);

  const startEdit = () => {
    setForm({
      full_name: profile?.full_name || "",
      dob: profile?.dob || "",
      college_name: profile?.college_name || "",
      state: profile?.state || "",
      nation: profile?.nation || "India",
      github_url: profile?.github_url || "",
      linkedin_url: profile?.linkedin_url || "",
      expected_graduation: profile?.expected_graduation || "",
      area_of_interest: profile?.area_of_interest || "",
    });
    setEditing(true);
    setSaveMsg(null);
  };

  const saveProfile = async () => {
    setSaving(true); setSaveMsg(null);
    try {
      await profileApi.update(form);
      setProfile(prev => ({ ...prev, ...form }));
      setEditing(false);
      setSaveMsg("Profile saved!");
      setTimeout(() => setSaveMsg(null), 3000);
    } catch (e) { setSaveMsg("Error: " + e.message); }
    setSaving(false);
  };

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));

  const initials = (profile?.full_name || profile?.username || "?")
    .split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);

  return (
    <AnimatedCodeBackground opacity={0.18}>
      <div className="admin-page" style={{ minHeight: "100vh" }}>
        {/* Profile Card */}
        <div style={{
          display: "flex", gap: 24, padding: 28, marginBottom: 24, borderRadius: 16,
          border: "1px solid #E2E8F0", background: "#fff", animation: "adminSlideDown 0.5s ease-out",
        }}>
          {/* Avatar */}
          <div style={{
            width: 88, height: 88, borderRadius: "50%", flexShrink: 0,
            background: "linear-gradient(135deg, #2563EB 0%, #4169B2 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 32, fontWeight: 700, color: "#fff", letterSpacing: 1,
          }}>
            {initials}
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
              <h1 style={{ fontSize: 24, fontWeight: 700, color: "#172F63", margin: 0 }}>
                {profile?.full_name || profile?.username || "Student"}
              </h1>
              <span className={`admin-badge ${profile?.role === "admin" ? "admin-badge-saffron" : "admin-badge-green"}`}>
                {profile?.role}
              </span>
              {stats.streak > 0 && (
                <span style={{
                  padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700,
                  background: "#DBEAFE", color: "#2563EB", border: "1px solid #93C5FD",
                }}>
                  {stats.streak} day streak
                </span>
              )}
            </div>

            <div style={{ fontSize: 13, color: "#64748B", marginBottom: 2 }}>
              @{profile?.username}
              {profile?.college_name && <> &middot; {profile.college_name}</>}
              {profile?.expected_graduation && <> &middot; Class of {profile.expected_graduation}</>}
            </div>

            <div style={{ fontSize: 13, color: "#64748B" }}>
              {profile?.email}
              {profile?.state && <> &middot; {profile.state}</>}
              {profile?.nation && profile.nation !== "India" && <>, {profile.nation}</>}
              {profile?.nation === "India" && profile?.state && <>, India</>}
              {!profile?.state && profile?.nation && <> &middot; {profile.nation}</>}
              {" "}&middot; Joined {profile?.created_at ? new Date(profile.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "—"}
            </div>

            {profile?.area_of_interest && (
              <div style={{ fontSize: 12, color: "#64748B", marginTop: 6 }}>
                Interests: {profile.area_of_interest}
              </div>
            )}

            {/* Social links */}
            <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
              {profile?.github_url && (
                <a href={profile.github_url} target="_blank" rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 6,
                    border: "1px solid #E2E8F0", fontSize: 12, color: "#64748B", textDecoration: "none",
                    background: "#EFF6FF", transition: "background 0.2s" }}
                  onMouseEnter={e => e.currentTarget.style.background = "#E2E8F0"}
                  onMouseLeave={e => e.currentTarget.style.background = "#EFF6FF"}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
                  GitHub
                </a>
              )}
              {profile?.linkedin_url && (
                <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 6,
                    border: "1px solid #E2E8F0", fontSize: 12, color: "#64748B", textDecoration: "none",
                    background: "#EFF6FF", transition: "background 0.2s" }}
                  onMouseEnter={e => e.currentTarget.style.background = "#E2E8F0"}
                  onMouseLeave={e => e.currentTarget.style.background = "#EFF6FF"}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                  LinkedIn
                </a>
              )}
            </div>
          </div>

          {/* Edit / Back buttons */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignSelf: "flex-start" }}>
            {onBack && <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={onBack}>← Back</button>}
            {!editing && <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={startEdit}>Edit Profile</button>}
          </div>
        </div>

        {/* Save message */}
        {saveMsg && (
          <div className={`admin-alert ${saveMsg.startsWith("Error") ? "admin-alert-error" : "admin-alert-success"}`}
            style={{ marginBottom: 16, animation: "adminFadeIn 0.3s ease-out" }}>
            {saveMsg}
          </div>
        )}

        {/* Edit form */}
        {editing && (
          <div className="admin-section" style={{ marginBottom: 24, animation: "adminFadeIn 0.3s ease-out" }}>
            <div className="admin-section-header">
              <span className="admin-section-title">Edit Profile</span>
            </div>
            <div className="admin-section-body">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                {/* Full Name — full width */}
                <div style={{ gridColumn: "1 / -1" }}>
                  <label className="admin-label">Full Name</label>
                  <input className="admin-input" value={form.full_name || ""} onChange={set("full_name")} placeholder="John Doe" />
                </div>

                {/* Email — read only */}
                <div>
                  <label className="admin-label">Email</label>
                  <input className="admin-input" value={profile?.email || ""} disabled style={{ opacity: 0.5, cursor: "not-allowed" }} />
                </div>

                {/* DOB */}
                <div>
                  <label className="admin-label">Date of Birth</label>
                  <input className="admin-input" type="date" value={form.dob || ""} onChange={set("dob")} />
                </div>

                {/* College — searchable dropdown, full width */}
                <div style={{ gridColumn: "1 / -1" }}>
                  <label className="admin-label">College / University</label>
                  <SearchableDropdown value={form.college_name} onChange={v => setForm(f => ({ ...f, college_name: v }))}
                    options={COLLEGES} placeholder="Search or type college name..." />
                </div>

                {/* State */}
                <div>
                  <label className="admin-label">State</label>
                  <input className="admin-input" value={form.state || ""} onChange={set("state")} placeholder="Tamil Nadu" />
                </div>

                {/* Country */}
                <div>
                  <label className="admin-label">Country</label>
                  <input className="admin-input" value={form.nation || ""} onChange={set("nation")} placeholder="India" />
                </div>

                {/* Expected Graduation */}
                <div>
                  <label className="admin-label">Expected Graduation</label>
                  <input className="admin-input" value={form.expected_graduation || ""} onChange={set("expected_graduation")} placeholder="2027" />
                </div>

                {/* GitHub */}
                <div>
                  <label className="admin-label">GitHub</label>
                  <input className="admin-input" type="url" value={form.github_url || ""} onChange={set("github_url")} placeholder="https://github.com/username" />
                </div>

                {/* LinkedIn */}
                <div>
                  <label className="admin-label">LinkedIn</label>
                  <input className="admin-input" type="url" value={form.linkedin_url || ""} onChange={set("linkedin_url")} placeholder="https://linkedin.com/in/username" />
                </div>

                {/* Area of Interest — multi-select dropdown, full width */}
                <div style={{ gridColumn: "1 / -1" }}>
                  <label className="admin-label">Area of Interest</label>
                  <MultiSelectDropdown value={form.area_of_interest} onChange={v => setForm(f => ({ ...f, area_of_interest: v }))}
                    options={IT_DOMAINS} placeholder="Search domains..." />
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
                <button className="admin-btn admin-btn-primary" onClick={saveProfile} disabled={saving}
                  style={{ padding: "10px 28px" }}>
                  {saving ? "Saving..." : "Save Profile"}
                </button>
                <button className="admin-btn admin-btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "24px 0" }}>
            {[1, 2, 3].map(i => <div key={i} className="admin-skeleton" style={{ height: 80 }} />)}
          </div>
        ) : (
          <>
            {/* Stats row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16, marginBottom: 28 }}>
              {[
                { label: "Problems Solved", value: stats.solved, color: "#16a34a" },
                { label: "Attempted", value: stats.attempted, color: "#2563EB" },
                { label: "Submissions", value: stats.totalSubs, color: "#2563EB" },
                { label: "Accept Rate", value: stats.acceptRate + "%", color: "#ca8a04" },
                { label: "Rating", value: stats.currentRating, color: getRatingColor(stats.currentRating) },
              ].map((s) => (
                <div key={s.label} style={{ textAlign: "center", padding: 20, borderRadius: 12, border: "1px solid #E2E8F0", background: "#fff", animation: "adminFadeInScale 0.5s ease-out both" }}>
                  <div style={{ fontSize: 36, fontWeight: 700, color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: 13, color: "#172F63", marginTop: 4 }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* Rating Graph */}
            <div style={{ marginBottom: 28, padding: 20, borderRadius: 12, border: "1px solid #E2E8F0", background: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#172F63" }}>Rating</div>
                <div style={{ display: "flex", gap: 20, fontSize: 14 }}>
                  <span style={{ color: "#64748B" }}>Current: <strong style={{ color: getRatingColor(stats.currentRating), fontWeight: 700 }}>{stats.currentRating}</strong></span>
                  <span style={{ color: "#64748B" }}>Highest: <strong style={{ color: getRatingColor(stats.maxRating), fontWeight: 700 }}>{stats.maxRating}</strong></span>
                </div>
              </div>
              <RatingGraph history={stats.ratingHistory} />
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", justifyContent: "center" }}>
                {RATING_BANDS.map(b => (
                  <span key={b.min} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, color: "#64748B" }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: b.color, opacity: 0.7 }} />
                    {b.label} ({b.min}–{b.max})
                  </span>
                ))}
              </div>
            </div>

            {/* Submissions */}
            <div style={{ borderRadius: 12, border: "1px solid #E2E8F0", background: "#fff", overflow: "hidden" }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#172F63", padding: "16px 20px", borderBottom: "1px solid #E2E8F0" }}>Submission History</div>
              {subs.length === 0 ? (
                <div className="admin-empty">
                  <div className="admin-empty-icon">{"</>"}</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: "#172F63" }}>No submissions yet</div>
                  <div style={{ fontSize: 15, color: "#172F63" }}>Start solving problems to see your history here.</div>
                </div>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Problem</th>
                      <th>Status</th>
                      <th>Language</th>
                      <th>Runtime</th>
                      <th>Memory</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody className="admin-stagger">
                    {subs.map(s => {
                      const badge = s.status === "accepted" ? "green" : s.status === "wrong_answer" ? "red" : "yellow";
                      return (
                        <tr key={s.id}>
                          <td style={{ fontWeight: 600 }}>{problemMap[s.problem_id]?.title || `#${s.problem_id}`}</td>
                          <td><span className={`admin-badge admin-badge-${badge}`}>{s.status.replace("_", " ")}</span></td>
                          <td style={{ textTransform: "capitalize" }}>{s.language}</td>
                          <td>{s.runtime || "—"}</td>
                          <td>{s.memory || "—"}</td>
                          <td style={{ color: "#64748B", fontSize: 13 }}>{new Date(s.created_at).toLocaleDateString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </AnimatedCodeBackground>
  );
};

export default ProfilePage;
