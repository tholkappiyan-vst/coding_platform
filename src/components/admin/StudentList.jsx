import { useState, useEffect } from "react";
import { adminApi } from "../../lib/admin-api";
import "../../styles/admin.css";

const STATUS_BADGE = { pending: "yellow", approved: "green", rejected: "red", suspended: "gray" };

const StudentList = ({ status, secondaryStatus, actions = [], onAction }) => {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null);
  const [actingAll, setActingAll] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const primary = await adminApi.listStudents(status);
      let combined = primary;
      if (secondaryStatus) {
        const secondary = await adminApi.listStudents(secondaryStatus);
        combined = [...primary, ...secondary];
      }
      setStudents(combined);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [status]);

  const handleAction = async (action, studentId) => {
    setActing(studentId);
    try {
      if (action === "approve") await adminApi.approveStudent(studentId);
      else if (action === "reject") await adminApi.rejectStudent(studentId);
      else if (action === "suspend") await adminApi.suspendStudent(studentId);
      await load();
      onAction?.();
    } catch (e) { setError(e.message); }
    setActing(null);
  };

  const handleApproveAll = async () => {
    setActingAll(true);
    try {
      await Promise.all(students.map(s => adminApi.approveStudent(s.id)));
      await load();
      onAction?.();
    } catch (e) { setError(e.message); }
    setActingAll(false);
  };

  if (loading) {
    return (
      <div className="admin-section">
        <div className="admin-section-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[1,2,3].map(i => <div key={i} className="admin-skeleton" style={{ height: 44 }}/>)}
        </div>
      </div>
    );
  }

  if (error) return <div className="admin-alert admin-alert-error">{error}</div>;

  if (students.length === 0) {
    return (
      <div className="admin-empty">
        <div className="admin-empty-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4-4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
        </div>
        <div style={{ fontSize: 15, fontWeight: 600, color: "#172F63" }}>No students found</div>
      </div>
    );
  }

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <span className="admin-section-title">{status.charAt(0).toUpperCase() + status.slice(1)} Students ({students.length})</span>
        {actions.includes("approve") && students.length > 0 && (
          <button className="admin-btn admin-btn-success admin-btn-sm" disabled={actingAll} onClick={handleApproveAll}>
            {actingAll ? "Approving..." : `Accept All (${students.length})`}
          </button>
        )}
      </div>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Username</th>
            <th>Email</th>
            <th style={{ width: 100 }}>Status</th>
            <th style={{ width: 110 }}>Registered</th>
            {actions.length > 0 && <th style={{ width: 140 }}>Actions</th>}
          </tr>
        </thead>
        <tbody className="admin-stagger">
          {students.map((s) => (
            <tr key={s.id}>
              <td style={{ fontWeight: 600 }}>{s.username}</td>
              <td style={{ color: "#172F63" }}>{s.email}</td>
              <td>
                <span className={`admin-badge admin-badge-${STATUS_BADGE[s.approval_status] || "gray"}`}>
                  {s.approval_status}
                </span>
              </td>
              <td style={{ color: "#172F63", fontSize: 12 }}>{new Date(s.created_at).toLocaleDateString()}</td>
              {actions.length > 0 && (
                <td>
                  <div style={{ display: "flex", gap: 6 }}>
                    {actions.map((a) => (
                      <button key={a}
                        disabled={acting === s.id}
                        onClick={() => handleAction(a, s.id)}
                        className={`admin-btn admin-btn-sm ${a === "approve" ? "admin-btn-success" : a === "reject" ? "admin-btn-danger" : "admin-btn-ghost"}`}
                      >
                        {acting === s.id ? "..." : a.charAt(0).toUpperCase() + a.slice(1)}
                      </button>
                    ))}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default StudentList;
