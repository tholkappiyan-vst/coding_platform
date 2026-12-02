import { useState, useEffect } from "react";
import { coursesApi, modulesApi, lessonsApi, courseProblemsApi } from "../../lib/courses-api";
import { problemsApi } from "../../lib/admin-api";
import "../../styles/admin.css";

const ALL_LANGS = [
  { id: "java", label: "Java" },
  { id: "python", label: "Python" },
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
];

const blankCourse = (trackId) => ({
  track_id: trackId, title: "", description: "",
  duration_minutes: 30, ordering: 0, status: "draft",
});

const blankLesson = (moduleId) => ({
  module_id: moduleId, title: "", lesson_type: "text", content: "",
  video_url: "", video_platform: "", pdf_url: "", duration_minutes: 10, ordering: 0,
});

const PLATFORMS = ["", "youtube", "vimeo", "drive", "loom", "other"];

const CourseForm = ({ trackId, course, onBack, onSaved }) => {
  const [form, setForm] = useState(course ? { ...course } : blankCourse(trackId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [courseId, setCourseId] = useState(course?.id || null);

  // Modules + lessons
  const [modules, setModules] = useState([]);
  const [lessons, setLessons] = useState({}); // { moduleId: [lesson, ...] }
  const [expandedMod, setExpandedMod] = useState(null);
  const [editingLesson, setEditingLesson] = useState(null); // null | { moduleId, lesson? }
  const [lessonForm, setLessonForm] = useState(blankLesson(0));
  const [addingModule, setAddingModule] = useState(false);
  const [moduleTitle, setModuleTitle] = useState("");
  // Problem picker
  const [pickingProblems, setPickingProblems] = useState(false);
  const [allProblems, setAllProblems] = useState([]);
  const [courseProblems, setCourseProblems] = useState([]); // [{problem_id, allowed_languages}]
  const [savingProblems, setSavingProblems] = useState(false);

  const set = (f) => (e) => setForm(prev => ({ ...prev, [f]: e.target ? e.target.value : e }));
  const isEdit = !!course;

  useEffect(() => {
    if (courseId) loadModules();
  }, [courseId]);

  const loadModules = async () => {
    try {
      const mods = await modulesApi.listByCourse(courseId);
      setModules(mods);
    } catch (e) { setError("Failed to load modules: " + e.message); }
  };

  const loadCourseProblems = async () => {
    try {
      const cp = await courseProblemsApi.listByCourse(courseId);
      setCourseProblems(cp.map(p => ({ problem_id: p.problem_id, allowed_languages: p.allowed_languages || [] })));
    } catch {}
  };

  const openProblemPicker = async () => {
    setPickingProblems(true);
    setError(null);
    try {
      const [all, cp] = await Promise.all([problemsApi.list(), courseProblemsApi.listByCourse(courseId)]);
      setAllProblems(all);
      setCourseProblems(cp.map(p => ({ problem_id: p.problem_id, allowed_languages: p.allowed_languages || [] })));
    } catch (e) { setError(e.message); }
  };

  const toggleCourseProblem = (pid) => {
    setCourseProblems(prev => {
      const exists = prev.find(p => p.problem_id === pid);
      if (exists) return prev.filter(p => p.problem_id !== pid);
      return [...prev, { problem_id: pid, allowed_languages: [] }];
    });
  };

  const toggleLang = (pid, lang) => {
    setCourseProblems(prev => prev.map(p => {
      if (p.problem_id !== pid) return p;
      const has = p.allowed_languages.includes(lang);
      return { ...p, allowed_languages: has ? p.allowed_languages.filter(l => l !== lang) : [...p.allowed_languages, lang] };
    }));
  };

  const saveCourseProblems = async () => {
    setSavingProblems(true); setError(null);
    try {
      await courseProblemsApi.setProblems(courseId, courseProblems);
      setPickingProblems(false);
    } catch (e) { setError(e.message); }
    setSavingProblems(false);
  };

  const loadLessons = async (moduleId) => {
    try {
      const ls = await lessonsApi.listByModule(moduleId);
      setLessons(prev => ({ ...prev, [moduleId]: ls }));
    } catch (e) { setError("Failed to load lessons: " + e.message); }
  };

  const saveCourse = async () => {
    if (!form.title.trim()) { setError("Title is required"); return false; }
    setSaving(true); setError(null);
    try {
      if (courseId) {
        const { id, created_at, ...updates } = form;
        await coursesApi.update(courseId, updates);
      } else {
        const created = await coursesApi.create(form);
        setCourseId(created.id);
      }
      setSaving(false);
      return true;
    } catch (e) { setError(e.message); setSaving(false); return false; }
  };

  const saveAndClose = async () => {
    const ok = await saveCourse();
    if (ok) onSaved();
  };

  const addModule = async () => {
    if (!moduleTitle.trim()) return;
    try {
      await modulesApi.create({ course_id: courseId, title: moduleTitle, ordering: modules.length });
      setModuleTitle(""); setAddingModule(false);
      loadModules();
    } catch (e) { setError(e.message); }
  };

  const deleteModule = async (mod) => {
    if (!confirm(`Delete module "${mod.title}" and all its lessons?`)) return;
    try { await modulesApi.remove(mod.id); loadModules(); }
    catch (e) { setError(e.message); }
  };

  const toggleMod = (modId) => {
    if (expandedMod === modId) { setExpandedMod(null); return; }
    setExpandedMod(modId);
    if (!lessons[modId]) loadLessons(modId);
  };

  const startLessonEdit = (moduleId, lesson) => {
    setEditingLesson({ moduleId, lesson });
    setLessonForm(lesson ? { ...lesson } : blankLesson(moduleId));
    setError(null);
  };

  const saveLesson = async () => {
    if (!lessonForm.title.trim()) { setError("Lesson title required"); return; }
    setSaving(true); setError(null);
    try {
      if (editingLesson.lesson) {
        const { id, created_at, ...updates } = lessonForm;
        await lessonsApi.update(editingLesson.lesson.id, updates);
      } else {
        const modLessons = lessons[editingLesson.moduleId] || [];
        await lessonsApi.create({ ...lessonForm, ordering: modLessons.length });
      }
      setEditingLesson(null);
      loadLessons(editingLesson.moduleId);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const deleteLesson = async (lesson) => {
    if (!confirm(`Delete lesson "${lesson.title}"?`)) return;
    try { await lessonsApi.remove(lesson.id); loadLessons(lesson.module_id); }
    catch (e) { setError(e.message); }
  };

  const lSet = (f) => (e) => setLessonForm(prev => ({ ...prev, [f]: e.target ? e.target.value : e }));

  // Problem picker view
  if (pickingProblems) {
    const selectedIds = new Set(courseProblems.map(p => p.problem_id));
    return (
      <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setPickingProblems(false)} style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>
            Practice Problems for "{form.title}"
          </h2>
          <span className="admin-badge admin-badge-saffron">{courseProblems.length} selected</span>
        </div>

        {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

        <div className="admin-alert admin-alert-info" style={{ marginBottom: 16 }}>
          Select problems and restrict which languages students can use. Empty languages = all allowed.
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
                <th style={{ width: 240 }}>Allowed Languages</th>
              </tr></thead>
              <tbody>
                {allProblems.map(p => {
                  const sel = selectedIds.has(p.id);
                  const entry = courseProblems.find(cp => cp.problem_id === p.id);
                  return (
                    <tr key={p.id} style={{ background: sel ? "#F0FDF4" : undefined }}>
                      <td>
                        <div onClick={() => toggleCourseProblem(p.id)} style={{
                          width: 20, height: 20, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center",
                          border: sel ? "2px solid #16a34a" : "1px solid #E2E8F0",
                          background: sel ? "#BBF7D0" : "transparent", color: "#16a34a", fontSize: 12, fontWeight: 700, cursor: "pointer",
                        }}>
                          {sel && "✓"}
                        </div>
                      </td>
                      <td style={{ color: "#64748B", fontWeight: 500 }}>{p.id}</td>
                      <td style={{ fontWeight: 600 }}>{p.title}</td>
                      <td><span className={`admin-badge admin-badge-${{ easy: "green", medium: "yellow", hard: "red" }[p.difficulty] || "gray"}`}>{p.difficulty}</span></td>
                      <td>
                        {sel ? (
                          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                            {ALL_LANGS.map(l => {
                              const on = entry?.allowed_languages?.includes(l.id);
                              return (
                                <button key={l.id} onClick={() => toggleLang(p.id, l.id)} style={{
                                  padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: "pointer",
                                  border: on ? "1px solid #16a34a" : "1px solid #E2E8F0",
                                  background: on ? "#DCFCE7" : "transparent",
                                  color: on ? "#16a34a" : "#94A3B8",
                                }}>
                                  {l.label}
                                </button>
                              );
                            })}
                            {(!entry?.allowed_languages?.length) && (
                              <span style={{ fontSize: 10, color: "#64748B", alignSelf: "center", marginLeft: 4 }}>all</span>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, color: "#94A3B8" }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: "flex", gap: 12, paddingBottom: 40 }}>
          <button className="admin-btn admin-btn-primary" onClick={saveCourseProblems} disabled={savingProblems} style={{ padding: "10px 28px" }}>
            {savingProblems ? "Saving..." : `Save (${courseProblems.length} problems)`}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={() => setPickingProblems(false)}>Cancel</button>
        </div>
      </div>
    );
  }

  // Lesson form view
  if (editingLesson) {
    const lf = lessonForm;
    return (
      <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setEditingLesson(null)} style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>
            {editingLesson.lesson ? "Edit Lesson" : "New Lesson"}
          </h2>
        </div>

        {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

        <div className="admin-section" style={{ marginBottom: 20 }}>
          <div className="admin-section-header"><span className="admin-section-title">Lesson Details</span></div>
          <div className="admin-section-body">
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 14, marginBottom: 14 }}>
              <div>
                <label className="admin-label">Title <span style={{ color: "#dc2626" }}>*</span></label>
                <input className="admin-input" value={lf.title} onChange={lSet("title")} placeholder="e.g. What are Variables?" />
              </div>
              <div>
                <label className="admin-label">Type</label>
                <select className="admin-input" value={lf.lesson_type} onChange={lSet("lesson_type")}>
                  <option value="text">Text / Notes</option>
                  <option value="video">Video</option>
                  <option value="pdf">PDF</option>
                  <option value="mixed">Mixed (Video + Notes)</option>
                </select>
              </div>
              <div>
                <label className="admin-label">Duration (min)</label>
                <input className="admin-input" type="number" value={lf.duration_minutes}
                  onChange={e => setLessonForm(f => ({ ...f, duration_minutes: parseInt(e.target.value) || 0 }))} />
              </div>
            </div>

            {/* Video fields */}
            {(lf.lesson_type === "video" || lf.lesson_type === "mixed") && (
              <div style={{ padding: 14, borderRadius: 10, border: "1px solid #DBEAFE", background: "#EFF6FF", marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#2563EB", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                  Video
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 14 }}>
                  <div>
                    <label className="admin-label">Video URL</label>
                    <input className="admin-input" value={lf.video_url || ""} onChange={lSet("video_url")}
                      placeholder="https://youtube.com/watch?v=... or drive link" />
                  </div>
                  <div>
                    <label className="admin-label">Platform</label>
                    <select className="admin-input" value={lf.video_platform || ""} onChange={lSet("video_platform")}>
                      {PLATFORMS.map(p => <option key={p} value={p}>{p || "Auto-detect"}</option>)}
                    </select>
                  </div>
                </div>
                {lf.video_url && (
                  <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 6 }}>
                    Supports: YouTube, Vimeo, Google Drive, Loom, or any embeddable URL
                  </div>
                )}
              </div>
            )}

            {/* PDF field */}
            {(lf.lesson_type === "pdf" || lf.lesson_type === "mixed") && (
              <div style={{ padding: 14, borderRadius: 10, border: "1px solid #FEF3C7", background: "#FFFBEB", marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#ca8a04", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  PDF / Lecture Notes
                </div>
                <label className="admin-label">PDF URL</label>
                <input className="admin-input" value={lf.pdf_url || ""} onChange={lSet("pdf_url")}
                  placeholder="https://drive.google.com/file/d/... or direct PDF link" />
                <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 6 }}>
                  Google Drive, Supabase Storage, or any public PDF URL
                </div>
              </div>
            )}

            {/* Text content — for text or mixed */}
            {(lf.lesson_type === "text" || lf.lesson_type === "mixed") && (
              <div style={{ marginBottom: 14 }}>
                <label className="admin-label">Content (Markdown)</label>
                <textarea className="admin-textarea" value={lf.content || ""} onChange={lSet("content")}
                  placeholder="# Lesson content&#10;&#10;Write notes, explanations, code examples..."
                  style={{ minHeight: 250, fontFamily: "'JetBrains Mono', monospace", fontSize: 13, lineHeight: 1.7 }} />
              </div>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, paddingBottom: 40 }}>
          <button className="admin-btn admin-btn-primary" onClick={saveLesson} disabled={saving} style={{ padding: "10px 28px" }}>
            {saving ? "Saving..." : editingLesson.lesson ? "Save Lesson" : "Create Lesson"}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={() => setEditingLesson(null)}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ animation: "adminFadeIn 0.3s ease-out" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={onBack} style={{ padding: "6px 10px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>
          {isEdit ? "Edit Course" : "New Course"}
        </h2>
        {courseId && <span className="admin-badge admin-badge-gray">ID: {courseId}</span>}
      </div>

      {error && <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Course details */}
      <div className="admin-section" style={{ marginBottom: 20 }}>
        <div className="admin-section-header"><span className="admin-section-title">Course Details</span></div>
        <div className="admin-section-body">
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: 14, marginBottom: 14 }}>
            <div>
              <label className="admin-label">Title <span style={{ color: "#dc2626" }}>*</span></label>
              <input className="admin-input" value={form.title} onChange={set("title")} placeholder="e.g. Introduction to C" />
            </div>
            <div>
              <label className="admin-label">Duration (min)</label>
              <input className="admin-input" type="number" value={form.duration_minutes}
                onChange={e => setForm(f => ({ ...f, duration_minutes: parseInt(e.target.value) || 0 }))} />
            </div>
            <div>
              <label className="admin-label">Order</label>
              <input className="admin-input" type="number" value={form.ordering}
                onChange={e => setForm(f => ({ ...f, ordering: parseInt(e.target.value) || 0 }))} />
            </div>
            <div>
              <label className="admin-label">Status</label>
              <select className="admin-input" value={form.status} onChange={set("status")}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>
          <div>
            <label className="admin-label">Description</label>
            <input className="admin-input" value={form.description || ""} onChange={set("description")}
              placeholder="Brief summary shown in track list" />
          </div>
        </div>
      </div>

      {/* Save course first before modules */}
      {!courseId && (
        <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
          <button className="admin-btn admin-btn-primary" onClick={saveCourse} disabled={saving} style={{ padding: "10px 28px" }}>
            {saving ? "Saving..." : "Create Course"}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={onBack}>Cancel</button>
        </div>
      )}

      {/* Practice Problems (only after course saved) */}
      {courseId && (
        <div className="admin-section" style={{ marginBottom: 20 }}>
          <div className="admin-section-header">
            <span className="admin-section-title">Practice Problems</span>
            <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={openProblemPicker}>Manage Problems</button>
          </div>
          <div style={{ padding: "12px 20px", fontSize: 13, color: "#64748B" }}>
            Assign coding problems to this course with optional language restrictions.
          </div>
        </div>
      )}

      {/* Modules + Lessons (only after course saved) */}
      {courseId && (
        <div className="admin-section" style={{ marginBottom: 20 }}>
          <div className="admin-section-header">
            <span className="admin-section-title">Modules & Lessons</span>
            <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setAddingModule(true)}>+ Add Module</button>
          </div>

          {/* Add module inline */}
          {addingModule && (
            <div style={{ padding: "12px 20px", borderBottom: "1px solid #E2E8F0", display: "flex", gap: 10, alignItems: "center" }}>
              <input className="admin-input" value={moduleTitle} onChange={e => setModuleTitle(e.target.value)}
                placeholder="Module title..." style={{ flex: 1 }} autoFocus
                onKeyDown={e => e.key === "Enter" && addModule()} />
              <button className="admin-btn admin-btn-primary admin-btn-sm" onClick={addModule}>Add</button>
              <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => { setAddingModule(false); setModuleTitle(""); }}>Cancel</button>
            </div>
          )}

          {modules.length === 0 && !addingModule ? (
            <div className="admin-empty" style={{ padding: 24 }}>
              <div style={{ fontSize: 14, color: "#64748B" }}>No modules yet. Add a module to start building course content.</div>
            </div>
          ) : (
            modules.map((mod, mi) => {
              const expanded = expandedMod === mod.id;
              const modLessons = lessons[mod.id] || [];
              return (
                <div key={mod.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                  {/* Module row */}
                  <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 20px", cursor: "pointer" }}
                    onClick={() => toggleMod(mod.id)}>
                    <span style={{ width: 26, height: 26, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center",
                      background: "#DBEAFE", color: "#2563EB", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                      {mi + 1}
                    </span>
                    <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: "#172F63" }}>{mod.title}</span>
                    {expanded && lessons[mod.id] && (
                      <span style={{ fontSize: 11, color: "#94A3B8" }}>{modLessons.length} lesson{modLessons.length !== 1 ? "s" : ""}</span>
                    )}
                    <div style={{ display: "flex", gap: 4 }} onClick={e => e.stopPropagation()}>
                      <button className="admin-btn admin-btn-ghost admin-btn-sm" style={{ padding: "2px 8px", fontSize: 11 }}
                        onClick={async () => {
                          const name = prompt("Rename module:", mod.title);
                          if (name && name.trim() && name !== mod.title) {
                            try { await modulesApi.update(mod.id, { title: name.trim() }); loadModules(); }
                            catch (e) { setError(e.message); }
                          }
                        }}>Rename</button>
                      <button className="admin-btn admin-btn-danger admin-btn-sm" style={{ padding: "2px 8px", fontSize: 11 }}
                        onClick={() => deleteModule(mod)}>Del</button>
                    </div>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2"
                      style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  </div>

                  {/* Lessons */}
                  {expanded && (
                    <div style={{ padding: "0 20px 12px 56px", animation: "adminFadeIn 0.2s ease-out" }}>
                      {modLessons.map((lesson, li) => (
                        <div key={lesson.id} style={{
                          display: "flex", alignItems: "center", gap: 8, padding: "8px 0",
                          borderTop: li > 0 ? "1px solid #E2E8F0" : "none",
                        }}>
                          <TypeIcon type={lesson.lesson_type} />
                          <div style={{ flex: 1 }}>
                            <span style={{ fontSize: 13, fontWeight: 600, color: "#172F63" }}>{lesson.title}</span>
                            <span style={{ fontSize: 11, color: "#94A3B8", marginLeft: 8 }}>{lesson.duration_minutes}m</span>
                            {lesson.video_url && <span style={{ fontSize: 10, color: "#2563EB", marginLeft: 6 }}>🎬</span>}
                            {lesson.pdf_url && <span style={{ fontSize: 10, color: "#ca8a04", marginLeft: 4 }}>📄</span>}
                          </div>
                          <button className="admin-btn admin-btn-ghost admin-btn-sm" style={{ padding: "2px 8px", fontSize: 11 }}
                            onClick={() => startLessonEdit(mod.id, lesson)}>Edit</button>
                          <button className="admin-btn admin-btn-danger admin-btn-sm" style={{ padding: "2px 8px", fontSize: 11 }}
                            onClick={() => deleteLesson(lesson)}>Del</button>
                        </div>
                      ))}
                      <button className="admin-btn admin-btn-ghost admin-btn-sm" style={{ marginTop: 6, fontSize: 12 }}
                        onClick={() => startLessonEdit(mod.id, null)}>
                        + Add Lesson
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Actions */}
      {courseId && (
        <div style={{ display: "flex", gap: 12, paddingBottom: 40 }}>
          <button className="admin-btn admin-btn-primary" onClick={saveAndClose} disabled={saving} style={{ padding: "10px 28px" }}>
            {saving ? "Saving..." : "Save & Close"}
          </button>
          <button className="admin-btn admin-btn-success" onClick={saveCourse} disabled={saving} style={{ padding: "10px 24px" }}>
            {saving ? "Saving..." : "Save"}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={onBack}>Cancel</button>
        </div>
      )}
    </div>
  );
};

const TypeIcon = ({ type }) => {
  const icons = {
    video: { icon: "🎬", color: "#2563EB" },
    pdf: { icon: "📄", color: "#ca8a04" },
    mixed: { icon: "📦", color: "#4169B2" },
    text: { icon: "📝", color: "#64748B" },
  };
  const t = icons[type] || icons.text;
  return (
    <span style={{ width: 22, height: 22, borderRadius: 4, display: "inline-flex", alignItems: "center", justifyContent: "center",
      background: t.color + "15", fontSize: 12, flexShrink: 0 }}>{t.icon}</span>
  );
};

export default CourseForm;
