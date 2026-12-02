import "./App.css";
import { useState } from "react";
import useAuth from "./hooks/useAuth";
import AuthPage from "./components/AuthPage";
import NavShell from "./components/NavShell";
import Dashboard from "./components/Dashboard";
import ProblemList from "./components/ProblemList";
import Landing from "./components/Landing";
import AdminDashboard from "./components/admin/AdminDashboard";
import ProfilePage from "./components/ProfilePage";
import Leaderboard from "./components/Leaderboard";
import Tracks from "./components/Tracks";
import CourseViewer from "./components/CourseViewer";
import Contests from "./components/Contests";
import ContestArena from "./components/ContestArena";
import AnimatedCodeBackground from "./components/AnimatedCodeBackground";
function PendingScreen({ profile, logout }) {
  const msgs = {
    pending:   { color: "#ca8a04", title: "Registration Pending", body: "Your account is awaiting admin approval. Please check back later." },
    rejected:  { color: "#dc2626", title: "Registration Rejected", body: "Your registration has been rejected. Contact an administrator for details." },
    suspended: { color: "#dc2626", title: "Account Suspended", body: "Your account has been suspended. Contact an administrator." },
  };
  const s = msgs[profile?.approval_status] || msgs.pending;

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif", background: "#EFF6FF" }}>
      <div style={{ width: 420, textAlign: "center", padding: 36, background: "#fff", borderRadius: 16, border: "1px solid #E2E8F0", boxShadow: "0 4px 24px #E2E8F0" }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, background: s.color + "15", color: s.color, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 700, marginBottom: 16 }}>
          {profile?.approval_status === "pending" ? "⏳" : "✕"}
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: "#172F63", margin: "0 0 8px", letterSpacing: -0.3 }}>{s.title}</h2>
        <p style={{ fontSize: 14, color: "#64748B", margin: "0 0 20px", lineHeight: 1.6 }}>{s.body}</p>
        <p style={{ fontSize: 13, color: "#64748B", marginBottom: 18 }}>Logged in as <strong style={{ color: "#172F63" }}>{profile?.username}</strong></p>
        <button onClick={logout}
          style={{ padding: "9px 22px", borderRadius: 10, border: "1px solid rgba(220,38,38,0.2)", background: "transparent", color: "#dc2626", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter', sans-serif" }}>
          Logout
        </button>
      </div>
    </div>
  );
}

function App() {
  const { user, profile, loading, logout } = useAuth();
  const [page, setPage] = useState("dashboard");
  const [problemId, setProblemId] = useState(null);
  const [courseId, setCourseId] = useState(null);
  const [contestId, setContestId] = useState(null);
  const [allowedLanguages, setAllowedLanguages] = useState(null);

  if (loading) {
    return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>Loading...</div>;
  }

  if (!user) return <AuthPage />;

  const isAdmin = profile?.role === "admin";
  const isApproved = profile?.approval_status === "approved";

  if (!isAdmin && !isApproved) {
    return <PendingScreen profile={profile} logout={logout} />;
  }

  const navigate = (p, id, opts) => {
    if (p === "editor" && id) {
      setProblemId(id);
      setAllowedLanguages(opts?.allowedLanguages || null);
      setPage("editor");
      return;
    }
    if (p !== "editor") { setProblemId(null); setAllowedLanguages(null); }
    if (p === "course" && id) { setCourseId(id); setPage("course"); return; }
    if (p === "contest-arena" && id) { setContestId(id); setPage("contest-arena"); return; }
    setCourseId(null);
    setContestId(null);
    setPage(p);
  };

  const openProblem = (id) => {
    setProblemId(id);
    setPage("editor");
  };

  const activePage = page;

  return (
    <NavShell activePage={activePage} onNavigate={navigate} profile={profile} onLogout={logout}>
      {activePage === "dashboard" && (
        <Dashboard profile={profile} onNavigate={navigate} />
      )}

      {activePage === "problems" && (
        <ProblemList
          user={profile || { username: user.email?.split("@")[0], role: "student" }}
          onLogout={null}
          onSelect={openProblem}
          onAdmin={null}
          onProfile={null}
          hideHeader
        />
      )}

      {activePage === "editor" && problemId && (
        <Landing problemId={problemId} onBack={() => navigate("problems")} allowedLanguages={allowedLanguages} />
      )}

      {activePage === "editor" && !problemId && (
        <Landing problemId={null} onBack={() => navigate("problems")} />
      )}

      {activePage === "admin" && isAdmin && (
        <AdminDashboard onBack={() => navigate("dashboard")} onLogout={logout} profile={profile} />
      )}

      {activePage === "leaderboard" && (
        <Leaderboard profile={profile} />
      )}

      {activePage === "tracks" && (
        <Tracks onNavigate={navigate} />
      )}

      {activePage === "course" && courseId && (
        <CourseViewer courseId={courseId} onBack={() => navigate("tracks")} onNavigate={navigate} />
      )}

      {activePage === "contests" && (
        <Contests profile={profile} onNavigate={navigate} />
      )}

      {activePage === "contest-arena" && contestId && (
        <ContestArena contestId={contestId} profile={profile} onBack={() => navigate("contests")} />
      )}

      {activePage === "profile" && (
        <ProfilePage profile={profile} onBack={() => navigate("dashboard")} />
      )}
    </NavShell>
  );
}

export default App;
