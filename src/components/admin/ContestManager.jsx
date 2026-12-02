import { useState, useEffect } from "react";
import { contestsApi } from "../../lib/contests-api";
import { problemsApi } from "../../lib/admin-api";
import "../../styles/admin.css";

const STATUS_BADGE = { draft: "gray", published: "saffron", active: "green", ended: "red" };

const fmtDate = (d) => d ? new Date(d).toLocaleString() : "—";
const toLocal = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
  return dt.toISOString().slice(0, 16);
};

const blankContest = () => ({
  title: "", description: "", start_time: "", end_time: "",
  duration_minutes: 120, status: "draft",
});

const ContestManager = () => {
  const [contests, setContests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankContest());
  const [saving, setSaving] = useState(false);
  // problem picker state
  const [allProblems, setAllProblems] = useState([]);
  const [contestProblems, setContestProblems] = useState([]);
  const [pickingProblems, setPickingProblems] = useState(null);

  const load = async () => {
    setLoading(true);
    try { setContests(await contestsApi.list()); }
    catch (e) { setError(e.message); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const startEdit = (c) => {
    setEditing(c || "new");
    setForm(c ? { ...c, start_time: toLocal(c.start_time), end_time: toLocal(c.end_time) } : blankContest());
  };

  const set = (f) => (e) => setForm(prev => ({ ...prev, [f]: e.target.value }));

  const saveContest = async () => {
    if (!form.title.trim()) { setError("Title required"); return; }
    if (!form.start_time || !form.end_time) { setError("Start and end times required"); return; }
    setSaving(true); setError(null);
    try {
      const payload = {
        ...form,
        start_time: new Date(form.start_time).toISOString(),
        end_time: new Date(form.end_time).toISOString(),
        duration_minutes: parseInt(form.duration_minutes) || 120,
      };
      if (editing === "new") {
        await contestsApi.create(payload);
      } else {
        const { id, created_at, created_by, ...updates } = payload;
        await contestsApi.update(editing.id, updates);
      }
      setEditing(null); load();
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const deleteContest = async (c) => {
    if (!confirm(`Delete contest "${c.title}"?`)) return;
    try { await contestsApi.remove(c.id); load(); }
    catch (e) { setError(e.message); }
  };

  const openProblemPicker = async (contest) => {
    setPickingProblems(contest);
    try {
      const [all, cp] = await Promise.all([problemsApi.list(), contestsApi.getProblems(contest.id)]);
      setAllProblems(all);
      setContestProblems(cp.map(p => ({ problem_id: p.problem_id, title: p.problems?.title || `#${p.problem_id}`, points: p.points })));
    } catch (e) { setError(e.message); }
  };

  const toggleProblem = (p) => {
    setContestProblems(prev => {
      const exists = prev.find(cp => cp.problem_id === p.id);
      if (exists) return prev.filter(cp => cp.problem_id !== p.id);
      return [...prev, { problem_id: p.id, title: p.title, points: 100 }];
    });
  };

  const setPoints = (problemId, pts) => {
    setContestProblems(prev => prev.map(cp => cp.problem_id === problemId ? { ...cp, points: parseInt(pts) || 0 } : cp));
  };

  const saveProblems = async () => {
    setSaving(true); setError(null);
    try {
      await contestsApi.setProblems(pickingProblems.id, contestProblems);
      setPickingProblems(null);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  // Problem picker view
  if (pickingProblems) {
    const selected = new Set(contestProblems.map(cp => cp.problem_id));
    return (
      <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setPickingProblems(null)} style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>
            Problems for "{pickingProblems.title}"
          </h2>
        </div>

        {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

        {/* Selected problems with points + ordering */}
        {contestProblems.length > 0 && (
          <div className="admin-section" style={{ marginBottom: 20 }}>
            <div className="admin-section-header">
              <span className="admin-section-title">Selected ({contestProblems.length})</span>
            </div>
            <div className="admin-section-body" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {contestProblems.map((cp, i) => (
                <div key={cp.problem_id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0" }}>
                  <span style={{ width: 24, fontSize: 13, fontWeight: 700, color: "#94A3B8" }}>{i + 1}</span>
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: "#172F63" }}>{cp.title}</span>
                  <label style={{ fontSize: 12, color: "#64748B" }}>pts:</label>
                  <input className="admin-input" type="number" value={cp.points}
                    onChange={e => setPoints(cp.problem_id, e.target.value)}
                    style={{ width: 70, padding: "4px 8px", fontSize: 13 }} />
                  <button className="admin-btn admin-btn-danger admin-btn-sm" style={{ padding: "2px 8px", fontSize: 11 }}
                    onClick={() => toggleProblem({ id: cp.problem_id })}>Remove</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* All problems to pick from */}
        <div className="admin-section" style={{ marginBottom: 20 }}>
          <div className="admin-section-header"><span className="admin-section-title">All Problems</span></div>
          {allProblems.length === 0 ? (
            <div className="admin-empty" style={{ padding: 20 }}>
              <div style={{ fontSize: 14, color: "#64748B" }}>No problems found. Create problems first.</div>
            </div>
          ) : (
            <table className="admin-table">
              <thead><tr><th style={{ width: 44 }}></th><th>Title</th><th style={{ width: 90 }}>Difficulty</th><th style={{ width: 80 }}>Status</th></tr></thead>
              <tbody>
                {allProblems.map(p => {
                  const sel = selected.has(p.id);
                  return (
                    <tr key={p.id} onClick={() => toggleProblem(p)} style={{ cursor: "pointer", background: sel ? "#F0FDF4" : undefined }}>
                      <td>
                        <div style={{
                          width: 20, height: 20, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center",
                          border: sel ? "2px solid #16a34a" : "1px solid #E2E8F0",
                          background: sel ? "#BBF7D0" : "transparent", color: "#16a34a", fontSize: 12, fontWeight: 700,
                        }}>
                          {sel && "✓"}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{p.title}</td>
                      <td><span className={`admin-badge admin-badge-${{ easy: "green", medium: "yellow", hard: "red" }[p.difficulty] || "gray"}`}>{p.difficulty}</span></td>
                      <td><span className={`admin-badge admin-badge-${p.status === "published" ? "saffron" : "gray"}`}>{p.status}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div style={{ display: "flex", gap: 12, paddingBottom: 40 }}>
          <button className="admin-btn admin-btn-primary" onClick={saveProblems} disabled={saving} style={{ padding: "10px 28px" }}>
            {saving ? "Saving..." : "Save Problem Set"}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={() => setPickingProblems(null)}>Cancel</button>
        </div>
      </div>
    );
  }

  // Contest form
  if (editing) {
    return (
      <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setEditing(null)} style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>
            {editing === "new" ? "New Contest" : "Edit Contest"}
          </h2>
        </div>

        {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

        <div className="admin-section" style={{ marginBottom: 20 }}>
          <div className="admin-section-body">
            <div style={{ marginBottom: 14 }}>
              <label className="admin-label">Title <span style={{ color: "#dc2626" }}>*</span></label>
              <input className="admin-input" value={form.title} onChange={set("title")} placeholder="Weekly Contest #1" />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label className="admin-label">Description</label>
              <textarea className="admin-textarea" value={form.description || ""} onChange={set("description")}
                placeholder="Contest rules and details" style={{ minHeight: 70 }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 14, marginBottom: 14 }}>
              <div>
                <label className="admin-label">Start Time <span style={{ color: "#dc2626" }}>*</span></label>
                <input className="admin-input" type="datetime-local" value={form.start_time} onChange={set("start_time")} />
              </div>
              <div>
                <label className="admin-label">End Time <span style={{ color: "#dc2626" }}>*</span></label>
                <input className="admin-input" type="datetime-local" value={form.end_time} onChange={set("end_time")} />
              </div>
              <div>
                <label className="admin-label">Duration (min)</label>
                <input className="admin-input" type="number" value={form.duration_minutes} onChange={set("duration_minutes")} />
              </div>
              <div>
                <label className="admin-label">Status</label>
                <select className="admin-input" value={form.status} onChange={set("status")}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="active">Active</option>
                  <option value="ended">Ended</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, paddingBottom: 40 }}>
          <button className="admin-btn admin-btn-primary" onClick={saveContest} disabled={saving} style={{ padding: "10px 28px" }}>
            {saving ? "Saving..." : editing === "new" ? "Create Contest" : "Save Contest"}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
        </div>
      </div>
    );
  }

  // Contest list
  if (loading) {
    return (
      <div className="admin-section">
        <div className="admin-section-header"><span className="admin-section-title">Contests</span></div>
        <div className="admin-section-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[1, 2, 3].map(i => <div key={i} className="admin-skeleton" style={{ height: 48 }} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <span className="admin-section-title">Contests ({contests.length})</span>
        <button className="admin-btn admin-btn-primary" onClick={() => startEdit(null)}>+ New Contest</button>
      </div>

      {error && <div className="admin-alert admin-alert-error" style={{ margin: 16 }}>{error}</div>}

      {contests.length === 0 ? (
        <div className="admin-empty">
          <div className="admin-empty-icon">🏆</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#172F63", marginBottom: 4 }}>No contests yet</div>
          <div style={{ fontSize: 13, color: "#64748B" }}>Create a contest and assign problems to it.</div>
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 44 }}>#</th>
              <th>Title</th>
              <th style={{ width: 160 }}>Start</th>
              <th style={{ width: 160 }}>End</th>
              <th style={{ width: 80 }}>Duration</th>
              <th style={{ width: 80 }}>Status</th>
              <th style={{ width: 200 }}>Actions</th>
            </tr>
          </thead>
          <tbody className="admin-stagger">
            {contests.map(c => (
              <tr key={c.id}>
                <td style={{ color: "#172F63", fontWeight: 500 }}>{c.id}</td>
                <td style={{ fontWeight: 600 }}>{c.title}</td>
                <td style={{ fontSize: 12, color: "#64748B" }}>{fmtDate(c.start_time)}</td>
                <td style={{ fontSize: 12, color: "#64748B" }}>{fmtDate(c.end_time)}</td>
                <td>{c.duration_minutes}m</td>
                <td><span className={`admin-badge admin-badge-${STATUS_BADGE[c.status] || "gray"}`}>{c.status}</span></td>
                <td>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => startEdit(c)}>Edit</button>
                    <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => openProblemPicker(c)}>Problems</button>
                    <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => deleteContest(c)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default ContestManager;
