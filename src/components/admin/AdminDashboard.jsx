import { useState, useEffect } from "react";
import { adminApi, problemsApi } from "../../lib/admin-api";
import StudentList from "./StudentList";
import ProblemManager from "./ProblemManager";
import ProblemForm from "./ProblemForm";
import SheetImporter from "./SheetImporter";
import TrackManager from "./TrackManager";
import ContestManager from "./ContestManager";
import AnimatedCodeBackground from "../AnimatedCodeBackground";
import "../../styles/admin.css";

const TABS = [
  { key: "overview", label: "Overview", icon: "grid" },
  { key: "problems", label: "Problems", icon: "code" },
  { key: "courses", label: "Courses", icon: "book" },
  { key: "contests", label: "Contests", icon: "trophy" },
  { key: "import", label: "Import", icon: "upload" },
  { key: "pending", label: "Pending", icon: "clock" },
  { key: "approved", label: "Approved", icon: "check" },
  { key: "rejected", label: "Rejected", icon: "x" },
];

const TAB_ICONS = {
  grid: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  code: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
  book: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>,
  trophy: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9H4.5a2.5 2.5 0 010-5C7 4 6 9 6 9zm12 0h1.5a2.5 2.5 0 000-5C17 4 18 9 18 9zm-3 11v-3m-6 3v-3m9-4a6 6 0 01-12 0V5h12v8z"/></svg>,
  upload: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
  clock: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  check: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>,
  x: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
};

const STAT_COLORS = {
  pending:   { bg: "linear-gradient(135deg, #BFDBFE, #DBEAFE)", color: "#2563EB", border: "#BFDBFE" },
  approved:  { bg: "linear-gradient(135deg, #BBF7D0, #DCFCE7)", color: "#16a34a", border: "#86EFAC" },
  rejected:  { bg: "linear-gradient(135deg, #FECACA, #FEE2E2)", color: "#dc2626", border: "#FCA5A5" },
  suspended: { bg: "linear-gradient(135deg, #E2E8F0, #F1F5F9)", color: "#64748B", border: "#CBD5E1" },
};

const AdminDashboard = ({ onBack, onLogout, profile }) => {
  const [tab, setTab] = useState("overview");
  const [counts, setCounts] = useState({ problems: 0, pending: 0, approved: 0, rejected: 0, suspended: 0 });
  const [loading, setLoading] = useState(true);
  const [editingProblemId, setEditingProblemId] = useState(null);
  const [creatingProblem, setCreatingProblem] = useState(false);

  const loadCounts = async () => {
    setLoading(true);
    try {
      const [all, probs] = await Promise.all([adminApi.listStudents(null), problemsApi.list()]);
      const c = { problems: probs.length, pending: 0, approved: 0, rejected: 0, suspended: 0 };
      all.forEach((s) => { if (c[s.approval_status] !== undefined) c[s.approval_status]++; });
      setCounts(c);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { loadCounts(); }, []);

  return (
    <AnimatedCodeBackground opacity={0.4}>
    <div className="admin-page" style={{ paddingTop: 72 }}>
      {/* Fixed header only */}
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 20, background: "#fff", borderBottom: "1px solid #E2E8F0", padding: "0 32px" }}>
        <div className="admin-header" style={{ marginBottom: 0, paddingBottom: 14 }}>
          <div>
            <h1>Sodak Admin</h1>
            <div style={{ fontSize: 13, color: "#64748B", marginTop: 2 }}>Manage problems, students & imports</div>
          </div>
          <div className="admin-header-actions">
            {profile && <span className="admin-username">{profile.username}</span>}
            {onLogout && <button className="admin-btn admin-btn-danger" onClick={onLogout}>Logout</button>}
          </div>
        </div>
      </div>

      {/* Tabs - scrollable */}
      <div className="admin-tabs">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`admin-tab ${tab === t.key ? "admin-tab-active" : ""}`}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {TAB_ICONS[t.icon]}
              {t.label}
            </span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div key={tab} style={{ animation: "adminFadeIn 0.35s ease-out" }}>
        {tab === "overview" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16, padding: "24px 0" }}>
            {["problems", ...Object.keys(STAT_COLORS)].map((key) => (
              <div key={key} style={{ textAlign: "center" }}>
                <div style={{ fontSize: 42, fontWeight: 700, color: "#172F63" }}>
                  {loading ? "—" : counts[key]}
                </div>
                <div style={{ fontSize: 16, color: "#172F63", marginTop: 6 }}>{key.charAt(0).toUpperCase() + key.slice(1)}</div>
              </div>
            ))}
          </div>
        )}

        {tab === "pending" && <StudentList status="pending" actions={["approve", "reject"]} onAction={loadCounts} />}
        {tab === "approved" && <StudentList status="approved" actions={["suspend"]} onAction={loadCounts} />}
        {tab === "rejected" && <StudentList status="rejected" secondaryStatus="suspended" actions={[]} onAction={loadCounts} />}
        {tab === "courses" && <TrackManager />}
        {tab === "contests" && <ContestManager />}
        {tab === "import" && <SheetImporter onDone={() => setTab("problems")} />}

        {tab === "problems" && !creatingProblem && !editingProblemId && (
          <ProblemManager onEdit={(id) => setEditingProblemId(id)} onCreate={() => setCreatingProblem(true)} />
        )}
        {tab === "problems" && (creatingProblem || editingProblemId) && (
          <ProblemForm
            problemId={editingProblemId}
            onBack={() => { setEditingProblemId(null); setCreatingProblem(false); }}
            onSaved={() => { setEditingProblemId(null); setCreatingProblem(false); }}
          />
        )}
      </div>
    </div>
    </AnimatedCodeBackground>
  );
};

export default AdminDashboard;
