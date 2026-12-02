import { useState, useEffect, useMemo } from "react";
import { tracksApi, coursesApi, lessonsApi, trackProblemsApi, progressApi } from "../lib/courses-api";
import { submissions as submissionsApi } from "../lib/api";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

const Tracks = ({ onNavigate }) => {
  const [tracks, setTracks] = useState([]);
  const [courses, setCourses] = useState({});
  const [trackProblems, setTrackProblems] = useState({});
  const [lessonCounts, setLessonCounts] = useState({});
  const [completedLessons, setCompletedLessons] = useState(new Set());
  const [solvedSet, setSolvedSet] = useState(new Set());
  const [attemptedSet, setAttemptedSet] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [expandedTrack, setExpandedTrack] = useState(null);
  const [activeTab, setActiveTab] = useState({}); // { trackId: "courses" | "problems" }

  useEffect(() => {
    (async () => {
      try {
        const [t, lp, subs] = await Promise.all([
          tracksApi.list(),
          progressApi.myLessonProgress().catch(() => []),
          submissionsApi.mine().catch(() => []),
        ]);
        setTracks(t);
        setCompletedLessons(new Set(lp.filter(p => p.completed).map(p => p.lesson_id)));
        const solved = new Set(), attempted = new Set();
        for (const s of subs) {
          attempted.add(s.problem_id);
          if (s.status === "accepted") solved.add(s.problem_id);
        }
        setSolvedSet(solved);
        setAttemptedSet(attempted);
      } catch {}
      setLoading(false);
    })();
  }, []);

  const loadTrackData = async (trackId) => {
    if (!courses[trackId]) {
      try {
        const cs = await coursesApi.listByTrack(trackId);
        setCourses(prev => ({ ...prev, [trackId]: cs }));
        for (const c of cs) {
          const ls = await lessonsApi.listByCourse(c.id);
          setLessonCounts(prev => ({ ...prev, [c.id]: ls.length }));
        }
      } catch {}
    }
    if (!trackProblems[trackId]) {
      try {
        const tp = await trackProblemsApi.listByTrack(trackId);
        setTrackProblems(prev => ({ ...prev, [trackId]: tp }));
      } catch {}
    }
  };

  const toggleTrack = (trackId) => {
    if (expandedTrack === trackId) { setExpandedTrack(null); return; }
    setExpandedTrack(trackId);
    loadTrackData(trackId);
    if (!activeTab[trackId]) setActiveTab(prev => ({ ...prev, [trackId]: "courses" }));
  };

  const setTab = (trackId, tab) => setActiveTab(prev => ({ ...prev, [trackId]: tab }));

  const statusIcon = (pid) => {
    if (solvedSet.has(pid)) return <span style={{ color: "#16a34a", fontSize: 14, fontWeight: 700 }}>✓</span>;
    if (attemptedSet.has(pid)) return <span style={{ color: "#ca8a04", fontSize: 13 }}>○</span>;
    return <span style={{ color: "#64748B", fontSize: 13 }}>—</span>;
  };

  const DIFF_COLORS = { beginner: "#16a34a", intermediate: "#ca8a04", advanced: "#dc2626" };

  return (
    <AnimatedCodeBackground opacity={0.15}>
      <div className="admin-page">
        <div style={{ marginBottom: 24, animation: "adminSlideDown 0.5s ease-out" }}>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: "#172F63", margin: 0 }}>Learning Tracks</h1>
          <p style={{ fontSize: 14, color: "#64748B", marginTop: 4 }}>
            Learn and practice
          </p>
        </div>

        {loading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {[1, 2, 3].map(i => <div key={i} className="admin-skeleton" style={{ height: 100 }} />)}
          </div>
        ) : tracks.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon">📚</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: "#172F63" }}>No tracks available yet</div>
            <div style={{ fontSize: 14, color: "#64748B" }}>Check back soon!</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }} className="admin-stagger">
            {tracks.map(track => {
              const expanded = expandedTrack === track.id;
              const dc = DIFF_COLORS[track.difficulty] || "#2563EB";
              const tc = courses[track.id] || [];
              const tp = trackProblems[track.id] || [];
              const tab = activeTab[track.id] || "courses";
              const solvedInTrack = tp.filter(p => solvedSet.has(p.problem_id)).length;

              return (
                <div key={track.id} style={{
                  borderRadius: 12, border: `1px solid ${expanded ? track.color + "40" : "#E2E8F0"}`,
                  background: "#fff", overflow: "hidden", transition: "border-color 0.3s",
                }}>
                  {/* Track header */}
                  <button onClick={() => toggleTrack(track.id)} style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 16, padding: "18px 20px",
                    background: "#fff", border: "none", cursor: "pointer", textAlign: "left",
                  }}>
                    <span style={{ fontSize: 28 }}>{track.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span style={{ fontSize: 16, fontWeight: 700, color: "#172F63", textTransform: "uppercase" }}>{track.title}</span>
                        <span style={{ color: dc, border: `1px solid ${dc}40`, padding: "1px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600 }}>
                          {track.difficulty}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: "#64748B" }}>{track.description}</div>
                    </div>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2"
                      style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.3s", flexShrink: 0 }}>
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  </button>

                  {/* Expanded content */}
                  {expanded && (
                    <div style={{ borderTop: "1px solid #E2E8F0", animation: "adminFadeIn 0.3s ease-out" }}>
                      {/* Tabs: Courses | Practice */}
                      <div style={{ display: "flex", gap: 2, padding: "10px 20px 0", borderBottom: "1px solid #E2E8F0" }}>
                        {[
                          { key: "courses", label: "Courses", count: tc.length },
                          { key: "problems", label: "Practice", count: tp.length },
                        ].map(t => (
                          <button key={t.key} onClick={() => setTab(track.id, t.key)} style={{
                            padding: "8px 16px", borderRadius: "8px 8px 0 0", border: "none", cursor: "pointer",
                            fontSize: 13, fontWeight: tab === t.key ? 700 : 500,
                            color: tab === t.key ? track.color : "#64748B",
                            background: tab === t.key ? track.color + "12" : "transparent",
                            borderBottom: tab === t.key ? `2px solid ${track.color}` : "2px solid transparent",
                          }}>
                            {t.label} ({t.count})
                          </button>
                        ))}
                      </div>

                      {/* Courses tab */}
                      {tab === "courses" && (
                        <div>
                          {tc.length === 0 ? (
                            <div style={{ padding: 20, fontSize: 13, color: "#64748B", textAlign: "center" }}>
                              No courses in this track yet.
                            </div>
                          ) : tc.map((course, i) => {
                            const total = lessonCounts[course.id] || 0;
                            return (
                              <div key={course.id}
                                onClick={() => onNavigate("course", course.id)}
                                style={{
                                  display: "flex", alignItems: "center", gap: 12, padding: "12px 20px 12px 56px",
                                  borderTop: i > 0 ? "1px solid #E2E8F0" : "none",
                                  cursor: "pointer", transition: "background 0.2s",
                                }}
                                onMouseEnter={e => e.currentTarget.style.background = "#EFF6FF"}
                                onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
                                <div style={{
                                  width: 28, height: 28, borderRadius: "50%", flexShrink: 0,
                                  display: "flex", alignItems: "center", justifyContent: "center",
                                  border: "2px solid #64748B",
                                  color: "#64748B", fontSize: 12, fontWeight: 700,
                                }}>
                                  {i + 1}
                                </div>
                                <div style={{ flex: 1 }}>
                                  <div style={{ fontSize: 14, fontWeight: 600, color: "#172F63", textTransform: "uppercase" }}>{course.title}</div>
                                  <div style={{ fontSize: 12, color: "#64748B" }}>
                                    {course.duration_minutes} min · {total} lesson{total !== 1 ? "s" : ""}
                                  </div>
                                </div>
                                <span style={{ color: "#64748B", fontSize: 13 }}>→</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Practice problems tab */}
                      {tab === "problems" && (
                        <div>
                          {tp.length === 0 ? (
                            <div style={{ padding: 20, fontSize: 13, color: "#64748B", textAlign: "center" }}>
                              No practice problems assigned to this track yet.
                            </div>
                          ) : (
                            <>
                              {/* Progress chip */}
                              <div style={{ padding: "10px 20px 0", display: "flex", gap: 8 }}>
                                <span className="admin-badge admin-badge-green" style={{ fontSize: 12 }}>
                                  {solvedInTrack}/{tp.length} solved
                                </span>
                              </div>

                              {tp.map((tp_item, i) => {
                                const p = tp_item.problems;
                                if (!p) return null;
                                const badge = p.difficulty === "easy" ? "green" : p.difficulty === "medium" ? "yellow" : "red";
                                return (
                                  <div key={tp_item.id}
                                    onClick={() => onNavigate("editor", p.id)}
                                    style={{
                                      display: "flex", alignItems: "center", gap: 10, padding: "10px 20px 10px 56px",
                                      borderTop: i > 0 ? "1px solid #E2E8F0" : "none",
                                      cursor: "pointer", transition: "background 0.2s",
                                    }}
                                    onMouseEnter={e => e.currentTarget.style.background = "#EFF6FF"}
                                    onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
                                    <div style={{ width: 24, textAlign: "center" }}>{statusIcon(p.id)}</div>
                                    <span style={{ fontSize: 13, color: "#64748B", fontWeight: 500, width: 30 }}>#{p.id}</span>
                                    <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: "#172F63" }}>{p.title}</span>
                                    <span className={`admin-badge admin-badge-${badge}`} style={{ fontSize: 11 }}>
                                      {p.difficulty}
                                    </span>
                                  </div>
                                );
                              })}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AnimatedCodeBackground>
  );
};

export default Tracks;
