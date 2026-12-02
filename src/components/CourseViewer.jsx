import { useState, useEffect, useMemo, useRef } from "react";
import { coursesApi, modulesApi, lessonsApi, courseProblemsApi, progressApi } from "../lib/courses-api";
import { submissions as submissionsApi } from "../lib/api";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

function embedUrl(url, platform) {
  if (!url) return null;
  const p = platform || detectPlatform(url);
  if (p === "youtube") {
    const m = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return m ? `https://www.youtube.com/embed/${m[1]}` : url;
  }
  if (p === "vimeo") {
    const m = url.match(/vimeo\.com\/(\d+)/);
    return m ? `https://player.vimeo.com/video/${m[1]}` : url;
  }
  if (p === "drive") {
    const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    return m ? `https://drive.google.com/file/d/${m[1]}/preview` : url;
  }
  if (p === "loom") {
    const m = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
    return m ? `https://www.loom.com/embed/${m[1]}` : url;
  }
  return url;
}

function detectPlatform(url) {
  if (/youtube\.com|youtu\.be/.test(url)) return "youtube";
  if (/vimeo\.com/.test(url)) return "vimeo";
  if (/drive\.google\.com/.test(url)) return "drive";
  if (/loom\.com/.test(url)) return "loom";
  return "other";
}

function pdfEmbedUrl(url) {
  if (!url) return null;
  if (/drive\.google\.com/.test(url)) {
    const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    return m ? `https://drive.google.com/file/d/${m[1]}/preview` : url;
  }
  return url;
}

const CourseViewer = ({ courseId, onBack, onNavigate }) => {
  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [lessons, setLessons] = useState({});
  const [completedLessons, setCompletedLessons] = useState(new Set());
  const [courseProblems, setCourseProblems] = useState([]);
  const [solvedSet, setSolvedSet] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [activeLesson, setActiveLesson] = useState(null);
  const [expandedMod, setExpandedMod] = useState(null);
  const [activeTab, setActiveTab] = useState("lessons");
  const [completing, setCompleting] = useState(false);
  const startRef = useRef(Date.now());

  useEffect(() => {
    if (!courseId) return;
    (async () => {
      try {
        const [c, mods, lp, cp, subs] = await Promise.all([
          coursesApi.get(courseId),
          modulesApi.listByCourse(courseId),
          progressApi.myLessonProgress().catch(() => []),
          courseProblemsApi.listByCourse(courseId).catch(() => []),
          submissionsApi.mine().catch(() => []),
        ]);
        setCourse(c);
        setModules(mods);
        setCompletedLessons(new Set(lp.filter(p => p.completed).map(p => p.lesson_id)));
        setCourseProblems(cp);
        setSolvedSet(new Set(subs.filter(s => s.status === "accepted").map(s => s.problem_id)));
        for (const mod of mods) {
          const ls = await lessonsApi.listByModule(mod.id);
          setLessons(prev => ({ ...prev, [mod.id]: ls }));
        }
        if (mods.length > 0) setExpandedMod(mods[0].id);
      } catch {}
      setLoading(false);
    })();
  }, [courseId]);

  // Track time on active lesson every 30s
  useEffect(() => {
    if (!activeLesson) return;
    startRef.current = Date.now();
    const id = setInterval(() => {
      const secs = Math.floor((Date.now() - startRef.current) / 1000);
      if (secs >= 30) {
        progressApi.trackTime(activeLesson.id, secs).catch(() => {});
        startRef.current = Date.now();
      }
    }, 30000);
    return () => {
      const secs = Math.floor((Date.now() - startRef.current) / 1000);
      if (secs >= 5) progressApi.trackTime(activeLesson.id, secs).catch(() => {});
      clearInterval(id);
    };
  }, [activeLesson?.id]);

  const totalLessons = useMemo(() =>
    Object.values(lessons).reduce((s, ls) => s + ls.length, 0), [lessons]);
  const completedCount = useMemo(() => {
    let c = 0;
    for (const ls of Object.values(lessons))
      for (const l of ls) if (completedLessons.has(l.id)) c++;
    return c;
  }, [lessons, completedLessons]);
  const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  const markComplete = async () => {
    if (!activeLesson) return;
    setCompleting(true);
    try {
      await progressApi.completeLesson(activeLesson.id);
      setCompletedLessons(prev => new Set(prev).add(activeLesson.id));
      // Auto advance to next lesson
      const nextLesson = findNext(activeLesson);
      if (nextLesson) setActiveLesson(nextLesson);
    } catch {}
    setCompleting(false);
  };

  const findNext = (current) => {
    const allLessons = [];
    for (const mod of modules) {
      for (const l of (lessons[mod.id] || [])) allLessons.push(l);
    }
    const idx = allLessons.findIndex(l => l.id === current.id);
    return idx >= 0 && idx < allLessons.length - 1 ? allLessons[idx + 1] : null;
  };

  if (loading) {
    return (
      <AnimatedCodeBackground opacity={0.12}>
        <div className="admin-page">
          <div className="admin-skeleton" style={{ height: 32, width: 200, marginBottom: 16 }} />
          <div className="admin-skeleton" style={{ height: 400 }} />
        </div>
      </AnimatedCodeBackground>
    );
  }

  if (!course) {
    return (
      <AnimatedCodeBackground opacity={0.12}>
        <div className="admin-page">
          <div className="admin-alert admin-alert-error">Course not found.</div>
          <button className="admin-btn admin-btn-ghost" onClick={onBack} style={{ marginTop: 12 }}>← Back</button>
        </div>
      </AnimatedCodeBackground>
    );
  }

  // Active lesson view
  if (activeLesson) {
    const done = completedLessons.has(activeLesson.id);
    const vidUrl = embedUrl(activeLesson.video_url, activeLesson.video_platform);
    const pdfUrl = pdfEmbedUrl(activeLesson.pdf_url);
    const hasVideo = (activeLesson.lesson_type === "video" || activeLesson.lesson_type === "mixed") && vidUrl;
    const hasPdf = (activeLesson.lesson_type === "pdf" || activeLesson.lesson_type === "mixed") && pdfUrl;
    const hasText = (activeLesson.lesson_type === "text" || activeLesson.lesson_type === "mixed") && activeLesson.content;

    return (
      <AnimatedCodeBackground opacity={0.1}>
        <div className="admin-page" style={{ maxWidth: 900, margin: "0 auto" }}>
          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setActiveLesson(null)} style={{ padding: "6px 10px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: "#94A3B8", textTransform: "uppercase" }}>{course.title}</div>
              <h1 style={{ fontSize: 20, fontWeight: 700, color: "#172F63", margin: 0 }}>{activeLesson.title}</h1>
            </div>
            {done ? (
              <span className="admin-badge admin-badge-green" style={{ fontSize: 12, padding: "5px 12px" }}>Completed ✓</span>
            ) : (
              <button className="admin-btn admin-btn-success" onClick={markComplete} disabled={completing}>
                {completing ? "Saving..." : "Mark Complete"}
              </button>
            )}
          </div>

          {/* Video player */}
          {hasVideo && (
            <div style={{ position: "relative", width: "100%", paddingTop: "56.25%", borderRadius: 12, overflow: "hidden",
              marginBottom: 20, border: "1px solid #E2E8F0" }}>
              <iframe src={vidUrl} style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", border: "none" }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen />
            </div>
          )}

          {/* PDF viewer */}
          {hasPdf && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: "#ca8a04", display: "flex", alignItems: "center", gap: 6 }}>
                  📄 Lecture Notes
                </span>
                <a href={activeLesson.pdf_url} target="_blank" rel="noopener noreferrer"
                  style={{ fontSize: 12, color: "#2563EB", textDecoration: "none" }}>
                  Open in new tab ↗
                </a>
              </div>
              <div style={{ width: "100%", height: 600, borderRadius: 12, overflow: "hidden",
                border: "1px solid #E2E8F0" }}>
                <iframe src={pdfUrl} style={{ width: "100%", height: "100%", border: "none" }} />
              </div>
            </div>
          )}

          {/* Text content */}
          {hasText && (
            <div style={{ padding: "24px 28px", borderRadius: 12, border: "1px solid #E2E8F0", marginBottom: 20 }}>
              <div style={{ fontSize: 15, color: "#172F63", lineHeight: 1.9 }}>
                {renderContent(activeLesson.content)}
              </div>
            </div>
          )}

          {/* Bottom actions */}
          {!done && (
            <div style={{ display: "flex", justifyContent: "center", paddingBottom: 40 }}>
              <button className="admin-btn admin-btn-primary" onClick={markComplete} disabled={completing}
                style={{ padding: "12px 32px", fontSize: 15 }}>
                {completing ? "Saving..." : "Mark as Complete →"}
              </button>
            </div>
          )}
          {done && findNext(activeLesson) && (
            <div style={{ display: "flex", justifyContent: "center", paddingBottom: 40 }}>
              <button className="admin-btn admin-btn-primary" onClick={() => setActiveLesson(findNext(activeLesson))}
                style={{ padding: "12px 32px", fontSize: 15 }}>
                Next Lesson →
              </button>
            </div>
          )}
        </div>
      </AnimatedCodeBackground>
    );
  }

  // Course overview — module list
  return (
    <AnimatedCodeBackground opacity={0.12}>
      <div className="admin-page" style={{ maxWidth: 800, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={onBack} style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "#172F63", margin: 0, textTransform: "uppercase" }}>{course.title}</h1>
            {course.description && <div style={{ fontSize: 13, color: "#64748B", marginTop: 2 }}>{course.description}</div>}
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "16px 0 16px", padding: "14px 20px",
          borderRadius: 10, border: "1px solid #E2E8F0", background: "#fff" }}>
          <div style={{ flex: 1, height: 6, borderRadius: 3, background: "#E2E8F0", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${progressPct}%`, borderRadius: 3,
              background: progressPct === 100 ? "#16a34a" : "#2563EB", transition: "width 0.5s" }} />
          </div>
          <span style={{ fontSize: 13, fontWeight: 600, color: progressPct === 100 ? "#16a34a" : "#2563EB" }}>
            {completedCount}/{totalLessons} lessons ({progressPct}%)
          </span>
        </div>

        {/* Tabs: Lessons | Practice */}
        {courseProblems.length > 0 && (
          <div style={{ display: "flex", gap: 2, marginBottom: 16, borderBottom: "1px solid #E2E8F0" }}>
            {[
              { key: "lessons", label: "Lessons", count: totalLessons },
              { key: "practice", label: "Practice", count: courseProblems.length },
            ].map(t => (
              <button key={t.key} onClick={() => setActiveTab(t.key)} style={{
                padding: "8px 16px", borderRadius: "8px 8px 0 0", border: "none", cursor: "pointer",
                fontSize: 13, fontWeight: activeTab === t.key ? 700 : 500,
                color: activeTab === t.key ? "#2563EB" : "#64748B",
                background: activeTab === t.key ? "#DBEAFE" : "transparent",
                borderBottom: activeTab === t.key ? "2px solid #2563EB" : "2px solid transparent",
              }}>
                {t.label} ({t.count})
              </button>
            ))}
          </div>
        )}

        {/* Practice problems tab */}
        {activeTab === "practice" && courseProblems.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <span style={{
                padding: "3px 10px", borderRadius: 12, fontSize: 12, fontWeight: 600,
                color: "#16a34a", border: "1px solid #86EFAC", background: "#DCFCE7",
              }}>
                {courseProblems.filter(cp => solvedSet.has(cp.problem_id)).length}/{courseProblems.length} solved
              </span>
            </div>
            {courseProblems.map((cp, i) => {
              const p = cp.problems;
              if (!p) return null;
              const solved = solvedSet.has(p.id);
              const langs = cp.allowed_languages || [];
              const LANG_LABELS = { java: "Java", python: "Python", c: "C", cpp: "C++" };
              return (
                <div key={cp.id}
                  onClick={() => onNavigate && onNavigate("editor", p.id, { allowedLanguages: langs.length ? langs : null })}
                  style={{
                    display: "flex", alignItems: "center", gap: 10, padding: "12px 16px",
                    borderRadius: 10, border: "1px solid #E2E8F0",
                    cursor: "pointer", transition: "background 0.2s",
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = "#EFF6FF"}
                  onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
                  <div style={{
                    width: 24, height: 24, borderRadius: "50%", flexShrink: 0,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    border: `2px solid ${solved ? "#16a34a" : "#E2E8F0"}`,
                    background: solved ? "#DCFCE7" : "#fff",
                    color: solved ? "#16a34a" : "#64748B",
                    fontSize: 10, fontWeight: 700,
                  }}>
                    {solved ? "✓" : i + 1}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: solved ? "#64748B" : "#fff" }}>{p.title}</div>
                    {langs.length > 0 && (
                      <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                        {langs.map(l => (
                          <span key={l} style={{
                            padding: "1px 6px", borderRadius: 3, fontSize: 10, fontWeight: 600,
                            border: "1px solid #93C5FD", color: "#2563EB", background: "#DBEAFE",
                          }}>{LANG_LABELS[l] || l}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className={`admin-badge admin-badge-${{ easy: "green", medium: "yellow", hard: "red" }[p.difficulty] || "gray"}`} style={{ fontSize: 11 }}>
                    {p.difficulty}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Modules */}
        {(activeTab === "lessons" || courseProblems.length === 0) && (modules.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon">📚</div>
            <div style={{ fontSize: 14, color: "#64748B" }}>No content available yet.</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {modules.map((mod, mi) => {
              const expanded = expandedMod === mod.id;
              const modLessons = lessons[mod.id] || [];
              const modDone = modLessons.filter(l => completedLessons.has(l.id)).length;
              const modTotal = modLessons.length;
              return (
                <div key={mod.id} style={{
                  borderRadius: 10, border: "1px solid #E2E8F0", background: "#fff", overflow: "hidden",
                }}>
                  <button onClick={() => setExpandedMod(expanded ? null : mod.id)} style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "14px 18px",
                    background: "#fff", border: "none", cursor: "pointer", textAlign: "left",
                  }}>
                    <span style={{ width: 28, height: 28, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center",
                      background: modDone === modTotal && modTotal > 0 ? "#DCFCE7" : "#DBEAFE",
                      color: modDone === modTotal && modTotal > 0 ? "#16a34a" : "#2563EB",
                      fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                      {modDone === modTotal && modTotal > 0 ? "✓" : mi + 1}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: "#172F63" }}>{mod.title}</div>
                      <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 2 }}>
                        {modDone}/{modTotal} lessons
                      </div>
                    </div>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2"
                      style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  </button>

                  {expanded && (
                    <div style={{ borderTop: "1px solid #E2E8F0", animation: "adminFadeIn 0.2s ease-out" }}>
                      {modLessons.length === 0 ? (
                        <div style={{ padding: "16px 20px", fontSize: 13, color: "#64748B", textAlign: "center" }}>
                          No lessons yet.
                        </div>
                      ) : modLessons.map((lesson, li) => {
                        const done = completedLessons.has(lesson.id);
                        return (
                          <div key={lesson.id} onClick={() => setActiveLesson(lesson)} style={{
                            display: "flex", alignItems: "center", gap: 10, padding: "10px 20px 10px 48px",
                            borderTop: li > 0 ? "1px solid #E2E8F0" : "none",
                            cursor: "pointer", transition: "background 0.2s",
                          }}
                            onMouseEnter={e => e.currentTarget.style.background = "#EFF6FF"}
                            onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
                            <div style={{
                              width: 24, height: 24, borderRadius: "50%", flexShrink: 0,
                              display: "flex", alignItems: "center", justifyContent: "center",
                              border: `2px solid ${done ? "#16a34a" : "#E2E8F0"}`,
                              background: done ? "#DCFCE7" : "#fff",
                              color: done ? "#16a34a" : "#64748B",
                              fontSize: 10, fontWeight: 700,
                            }}>
                              {done ? "✓" : li + 1}
                            </div>
                            <LessonTypeIcon type={lesson.lesson_type} />
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 14, fontWeight: 600, color: done ? "#64748B" : "#fff" }}>
                                {lesson.title}
                              </div>
                            </div>
                            <span style={{ fontSize: 11, color: "#94A3B8" }}>{lesson.duration_minutes}m</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </AnimatedCodeBackground>
  );
};

const LessonTypeIcon = ({ type }) => {
  const map = { video: "🎬", pdf: "📄", mixed: "📦", text: "📝" };
  return <span style={{ fontSize: 14 }}>{map[type] || map.text}</span>;
};

function renderContent(content) {
  if (!content) return null;
  const lines = content.split("\n");
  const els = [];
  let inCode = false, codeBlock = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("```")) {
      if (inCode) {
        els.push(
          <pre key={`c${i}`} style={{ padding: 14, borderRadius: 8, margin: "10px 0",
            background: "#E2E8F0", border: "1px solid #E2E8F0",
            fontSize: 13, fontFamily: "'JetBrains Mono', monospace", color: "#64748B",
            overflow: "auto", lineHeight: 1.6 }}>
            {codeBlock.join("\n")}
          </pre>
        );
        codeBlock = []; inCode = false;
      } else { inCode = true; }
      continue;
    }
    if (inCode) { codeBlock.push(line); continue; }
    if (line.startsWith("# ")) els.push(<h1 key={i} style={{ fontSize: 22, fontWeight: 700, color: "#172F63", margin: "16px 0 8px" }}>{line.slice(2)}</h1>);
    else if (line.startsWith("## ")) els.push(<h2 key={i} style={{ fontSize: 18, fontWeight: 700, color: "#172F63", margin: "14px 0 6px" }}>{line.slice(3)}</h2>);
    else if (line.startsWith("### ")) els.push(<h3 key={i} style={{ fontSize: 16, fontWeight: 600, color: "#172F63", margin: "12px 0 4px" }}>{line.slice(4)}</h3>);
    else if (line.startsWith("- ")) els.push(<div key={i} style={{ display: "flex", gap: 8, paddingLeft: 8, marginBottom: 2 }}><span style={{ color: "#2563EB" }}>•</span><span>{line.slice(2)}</span></div>);
    else if (line.trim() === "") els.push(<div key={i} style={{ height: 6 }} />);
    else els.push(<p key={i} style={{ margin: "3px 0" }}>{line}</p>);
  }
  return els;
}

export default CourseViewer;
