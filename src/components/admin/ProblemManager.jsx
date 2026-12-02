import { useState, useEffect } from "react";
import { problemsApi } from "../../lib/admin-api";
import "../../styles/admin.css";

const DIFF = { easy: "green", medium: "yellow", hard: "red" };
const STATUS = { draft: "gray", published: "saffron" };

const ProblemManager = ({ onEdit, onCreate }) => {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    try { setProblems(await problemsApi.list()); }
    catch (e) { setError(e.message); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id, title) => {
    if (!confirm(`Delete "${title}"? This removes all its test cases.`)) return;
    try { await problemsApi.remove(id); load(); }
    catch (e) { setError(e.message); }
  };

  if (loading) {
    return (
      <div className="admin-section">
        <div className="admin-section-header">
          <span className="admin-section-title">Problems</span>
        </div>
        <div className="admin-section-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[1,2,3].map(i => <div key={i} className="admin-skeleton" style={{ height: 48 }}/>)}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <span className="admin-section-title">Problems ({problems.length})</span>
        <button className="admin-btn admin-btn-primary" onClick={onCreate}>+ New Problem</button>
      </div>

      {error && <div className="admin-alert admin-alert-error" style={{ margin: 16 }}>{error}</div>}

      {problems.length === 0 ? (
        <div className="admin-empty">
          <div className="admin-empty-icon">{"</>"}</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#172F63", marginBottom: 4 }}>No problems yet</div>
          <div style={{ fontSize: 13, color: "#172F63" }}>Create one manually or import from Excel.</div>
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 44 }}>#</th>
              <th>Title</th>
              <th style={{ width: 100 }}>Difficulty</th>
              <th style={{ width: 90 }}>Status</th>
              <th style={{ width: 140 }}>Actions</th>
            </tr>
          </thead>
          <tbody className="admin-stagger">
            {problems.map((p) => (
              <tr key={p.id}>
                <td style={{ color: "#172F63", fontWeight: 500 }}>{p.id}</td>
                <td style={{ fontWeight: 600 }}>{p.title}</td>
                <td>
                  <span className={`admin-badge admin-badge-${DIFF[p.difficulty] || "gray"}`}>{p.difficulty}</span>
                </td>
                <td>
                  <span className={`admin-badge admin-badge-${STATUS[p.status] || "gray"}`}>{p.status}</span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => onEdit(p.id)}>Edit</button>
                    <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => handleDelete(p.id, p.title)}>Delete</button>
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

export default ProblemManager;
