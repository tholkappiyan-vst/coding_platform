import { useState, useEffect } from "react";
import { tracksApi, coursesApi, trackProblemsApi } from "../../lib/courses-api";
import { problemsApi } from "../../lib/admin-api";
import CourseForm from "./CourseForm";
import "../../styles/admin.css";

const DIFF_BADGE = { beginner: "green", intermediate: "yellow", advanced: "red" };
const STATUS_BADGE = { published: "saffron", draft: "gray" };

const ICONS = ["📚", "🔧", "🐍", "🌐", "🏆", "🧠", "💻", "📊", "🎯", "🔬", "⚡", "🛠️"];
const COLORS = ["#16a34a", "#ca8a04", "#2563EB", "#dc2626", "#4169B2", "#2446B2", "#172F63", "#64748B"];

const blankTrack = () => ({
  title: "", description: "", icon: "📚", color: "#2563EB",
  difficulty: "beginner", status: "draft", ordering: 0,
});

const TrackManager = () => {
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingTrack, setEditingTrack] = useState(null); // null | "new" | track object
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(blankTrack());
  // course management
  const [expandedTrack, setExpandedTrack] = useState(null);
  const [courses, setCourses] = useState({});
  const [editingCourse, setEditingCourse] = useState(null); // null | { trackId, course? }
  // problem picker
  const [pickingProblems, setPickingProblems] = useState(null); // track object
  const [allProblems, setAllProblems] = useState([]);
  const [trackProblemIds, setTrackProblemIds] = useState([]);
  const [savingProblems, setSavingProblems] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setTracks(await tracksApi.list()); }
    catch (e) { setError(e.message); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const loadCourses = async (trackId) => {
    try {
      const c = await coursesApi.listByTrack(trackId);
      setCourses(prev => ({ ...prev, [trackId]: c }));
    } catch (e) { setError("Failed to load courses: " + e.message); }
  };

  const toggleExpand = (trackId) => {
    if (expandedTrack === trackId) { setExpandedTrack(null); return; }
    setExpandedTrack(trackId);
    if (!courses[trackId]) loadCourses(trackId);
  };

  const startEdit = (track) => {
    setEditingTrack(track || "new");
    setForm(track ? { ...track } : blankTrack());
    setError(null);
  };

  const cancelEdit = () => { setEditingTrack(null); setError(null); };

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target ? e.target.value : e }));

  const saveTrack = async () => {
    if (!form.title.trim()) { setError("Title is required"); return; }
    setSaving(true); setError(null);
    try {
      if (editingTrack === "new") {
        await tracksApi.create(form);
      } else {
        const { id, created_at, ...updates } = form;
        await tracksApi.update(editingTrack.id, updates);
      }
      setEditingTrack(null);
      load();
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const deleteTrack = async (track) => {
    if (!confirm(`Delete track "${track.title}"? All its courses will be deleted too.`)) return;
    try {
      await tracksApi.remove(track.id);
      if (expandedTrack === track.id) setExpandedTrack(null);
      load();
    } catch (e) { setError(e.message); }
  };

  const deleteCourse = async (course) => {
    if (!confirm(`Delete course "${course.title}"?`)) return;
    try {
      await coursesApi.remove(course.id);
      loadCourses(course.track_id);
    } catch (e) { setError(e.message); }
  };

  const openProblemPicker = async (track) => {
    setPickingProblems(track);
    setError(null);
    try {
      const [all, tp] = await Promise.all([problemsApi.list(), trackProblemsApi.listByTrack(track.id)]);
      setAllProblems(all);
      setTrackProblemIds(tp.map(p => p.problem_id));
    } catch (e) { setError(e.message); }
  };

  const toggleProblem = (pid) => {
    setTrackProblemIds(prev =>
      prev.includes(pid) ? prev.filter(id => id !== pid) : [...prev, pid]
    );
  };

  const saveTrackProblems = async () => {
    setSavingProblems(true); setError(null);
    try {
      await trackProblemsApi.setProblems(pickingProblems.id, trackProblemIds);
      setPickingProblems(null);
    } catch (e) { setError(e.message); }
    setSavingProblems(false);
  };

  // Problem picker view
  if (pickingProblems) {
    const selected = new Set(trackProblemIds);
    return (
      <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setPickingProblems(null)} style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>
            Problems for "{pickingProblems.title}"
          </h2>
          <span className="admin-badge admin-badge-saffron">{trackProblemIds.length} selected</span>
        </div>

        {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

        <div className="admin-alert admin-alert-info" style={{ marginBottom: 16 }}>
          Select which problems belong to this track. Students browsing "{pickingProblems.title}" will only see these problems.
        </div>

        {allProblems.length === 0 ? (
          <div className="admin-empty" style={{ padding: 32 }}>
            <div style={{ fontSize: 14, color: "#64748B" }}>No problems found. Create problems first.</div>
          </div>
        ) : (
          <div className="admin-section" style={{ marginBottom: 20 }}>
            <table className="admin-table">
              <thead><tr>
                <th style={{ width: 44 }}></th>
                <th style={{ width: 44 }}>#</th>
                <th>Title</th>
                <th style={{ width: 90 }}>Difficulty</th>
                <th style={{ width: 80 }}>Status</th>
              </tr></thead>
              <tbody>
                {allProblems.map(p => {
                  const sel = selected.has(p.id);
                  return (
                    <tr key={p.id} onClick={() => toggleProblem(p.id)}
                      style={{ cursor: "pointer", background: sel ? "#F0FDF4" : undefined }}>
                      <td>
                        <div style={{
                          width: 20, height: 20, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center",
                          border: sel ? "2px solid #16a34a" : "1px solid #E2E8F0",
                          background: sel ? "#BBF7D0" : "transparent", color: "#16a34a", fontSize: 12, fontWeight: 700,
                        }}>
                          {sel && "✓"}
                        </div>
                      </td>
                      <td style={{ color: "#64748B", fontWeight: 500 }}>{p.id}</td>
                      <td style={{ fontWeight: 600 }}>{p.title}</td>
                      <td><span className={`admin-badge admin-badge-${{ easy: "green", medium: "yellow", hard: "red" }[p.difficulty] || "gray"}`}>{p.difficulty}</span></td>
                      <td><span className={`admin-badge admin-badge-${p.status === "published" ? "saffron" : "gray"}`}>{p.status}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: "flex", gap: 12, paddingBottom: 40 }}>
          <button className="admin-btn admin-btn-primary" onClick={saveTrackProblems} disabled={savingProblems} style={{ padding: "10px 28px" }}>
            {savingProblems ? "Saving..." : `Save (${trackProblemIds.length} problems)`}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={() => setPickingProblems(null)}>Cancel</button>
        </div>
      </div>
    );
  }

  // Course form callbacks
  if (editingCourse) {
    return (
      <CourseForm
        trackId={editingCourse.trackId}
        course={editingCourse.course}
        onBack={() => setEditingCourse(null)}
        onSaved={() => {
          setEditingCourse(null);
          loadCourses(editingCourse.trackId);
        }}
      />
    );
  }

  // Track form modal
  if (editingTrack) {
    return (
      <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={cancelEdit} style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>
            {editingTrack === "new" ? "New Track" : "Edit Track"}
          </h2>
        </div>

        {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

        <div className="admin-section" style={{ marginBottom: 20 }}>
          <div className="admin-section-body">
            <div style={{ marginBottom: 14 }}>
              <label className="admin-label">Title <span style={{ color: "#dc2626" }}>*</span></label>
              <input className="admin-input" value={form.title} onChange={set("title")} placeholder="e.g. C & DSA Fundamentals" />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="admin-label">Description</label>
              <textarea className="admin-textarea" value={form.description || ""} onChange={set("description")}
                placeholder="What students will learn in this track" style={{ minHeight: 70 }} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 14 }}>
              <div>
                <label className="admin-label">Difficulty</label>
                <select className="admin-input" value={form.difficulty} onChange={set("difficulty")}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="admin-label">Status</label>
                <select className="admin-input" value={form.status} onChange={set("status")}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>
              <div>
                <label className="admin-label">Order</label>
                <input className="admin-input" type="number" value={form.ordering} onChange={e => setForm(f => ({ ...f, ordering: parseInt(e.target.value) || 0 }))} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div>
                <label className="admin-label">Icon</label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {ICONS.map(ic => (
                    <button key={ic} onClick={() => setForm(f => ({ ...f, icon: ic }))} style={{
                      width: 36, height: 36, borderRadius: 8, fontSize: 18, border: form.icon === ic ? "2px solid #2563EB" : "1px solid #E2E8F0",
                      background: form.icon === ic ? "#BFDBFE" : "transparent", cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      {ic}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="admin-label">Color</label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {COLORS.map(c => (
                    <button key={c} onClick={() => setForm(f => ({ ...f, color: c }))} style={{
                      width: 36, height: 36, borderRadius: 8, background: c + "30", border: form.color === c ? `2px solid ${c}` : "1px solid #E2E8F0",
                      cursor: "pointer",
                    }}>
                      {form.color === c && <div style={{ width: 12, height: 12, borderRadius: "50%", background: c, margin: "auto" }} />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          <button className="admin-btn admin-btn-primary" onClick={saveTrack} disabled={saving} style={{ padding: "10px 28px" }}>
            {saving ? "Saving..." : editingTrack === "new" ? "Create Track" : "Save Track"}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={cancelEdit}>Cancel</button>
        </div>
      </div>
    );
  }

  // Track list
  if (loading) {
    return (
      <div className="admin-section">
        <div className="admin-section-header"><span className="admin-section-title">Learning Tracks</span></div>
        <div className="admin-section-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[1, 2, 3].map(i => <div key={i} className="admin-skeleton" style={{ height: 60 }} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <span className="admin-section-title">Learning Tracks ({tracks.length})</span>
        <button className="admin-btn admin-btn-primary" onClick={() => startEdit(null)}>+ New Track</button>
      </div>

      {error && <div className="admin-alert admin-alert-error" style={{ margin: 16 }}>{error}</div>}

      {tracks.length === 0 ? (
        <div className="admin-empty">
          <div className="admin-empty-icon">📚</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#172F63", marginBottom: 4 }}>No tracks yet</div>
          <div style={{ fontSize: 13, color: "#64748B" }}>Create a learning track to organize courses.</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column" }}>
          {tracks.map(track => {
            const expanded = expandedTrack === track.id;
            const tc = courses[track.id] || [];
            return (
              <div key={track.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                {/* Track row */}
                <div style={{
                  display: "flex", alignItems: "center", gap: 12, padding: "14px 20px",
                  cursor: "pointer",
                }} onClick={() => toggleExpand(track.id)}>
                  <span style={{ fontSize: 22 }}>{track.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: "#172F63" }}>{track.title}</span>
                      <span className={`admin-badge admin-badge-${DIFF_BADGE[track.difficulty] || "gray"}`}>{track.difficulty}</span>
                      <span className={`admin-badge admin-badge-${STATUS_BADGE[track.status] || "gray"}`}>{track.status}</span>
                    </div>
                    <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>{track.description}</div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }} onClick={e => e.stopPropagation()}>
                    <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => openProblemPicker(track)}>Problems</button>
                    <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => startEdit(track)}>Edit</button>
                    <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => deleteTrack(track)}>Delete</button>
                  </div>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2"
                    style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }}>
                    <polyline points="6 9 12 15 18 9"/>
                  </svg>
                </div>

                {/* Courses sub-list */}
                {expanded && (
                  <div style={{ padding: "0 20px 14px 56px", animation: "adminFadeIn 0.2s ease-out" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "#64748B" }}>
                        Courses ({tc.length})
                      </span>
                      <button className="admin-btn admin-btn-ghost admin-btn-sm"
                        onClick={() => setEditingCourse({ trackId: track.id })}>
                        + Add Course
                      </button>
                    </div>

                    {tc.length === 0 ? (
                      <div style={{ fontSize: 13, color: "#94A3B8", padding: "8px 0" }}>
                        No courses yet. Add the first one.
                      </div>
                    ) : (
                      tc.map((course, i) => (
                        <div key={course.id} style={{
                          display: "flex", alignItems: "center", gap: 10, padding: "8px 0",
                          borderTop: i > 0 ? "1px solid #E2E8F0" : "none",
                        }}>
                          <span style={{ width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                            border: "1px solid #E2E8F0", color: "#94A3B8", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                            {i + 1}
                          </span>
                          <div style={{ flex: 1 }}>
                            <span style={{ fontSize: 13, fontWeight: 600, color: "#172F63" }}>{course.title}</span>
                            <span style={{ fontSize: 11, color: "#94A3B8", marginLeft: 8 }}>{course.duration_minutes} min</span>
                          </div>
                          <span className={`admin-badge admin-badge-${STATUS_BADGE[course.status] || "gray"}`} style={{ fontSize: 10 }}>{course.status}</span>
                          <button className="admin-btn admin-btn-ghost admin-btn-sm" style={{ padding: "2px 8px", fontSize: 12 }}
                            onClick={() => setEditingCourse({ trackId: track.id, course })}>
                            Edit
                          </button>
                          <button className="admin-btn admin-btn-danger admin-btn-sm" style={{ padding: "2px 8px", fontSize: 12 }}
                            onClick={() => deleteCourse(course)}>
                            Del
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TrackManager;
