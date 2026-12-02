import { useState, useRef, useEffect } from "react";

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg> },
  { key: "problems", label: "Problems", icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg> },
  { key: "leaderboard", label: "Leaderboard", icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 9H4.5a2.5 2.5 0 010-5C7 4 6 9 6 9zm12 0h1.5a2.5 2.5 0 000-5C17 4 18 9 18 9zm-3 11v-3m-6 3v-3m9-4a6 6 0 01-12 0V5h12v8z"/></svg> },
  { key: "tracks", label: "Learn", icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg> },
  { key: "contests", label: "Contests", icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg> },
];

const NavShell = ({ activePage, onNavigate, profile, onLogout, children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const isAdmin = profile?.role === "admin";

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const isFullscreen = activePage === "editor" || activePage === "contest-arena";
  if (isFullscreen) return children;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header style={{
        height: 56, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 28px", background: "#fff", borderBottom: "1px solid #E2E8F0",
        position: "sticky", top: 0, zIndex: 50,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <div onClick={() => onNavigate("dashboard")} style={{
            display: "flex", alignItems: "center", gap: 8, cursor: "pointer",
          }}>
            <div style={{
              width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
              background: "linear-gradient(135deg, #2563EB, #4169B2)",
            }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5">
                <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
              </svg>
            </div>
            <span style={{
              fontSize: 18, fontWeight: 800, letterSpacing: -0.5, color: "#172F63",
            }}>
              sodak
            </span>
          </div>

          <nav style={{ display: "flex", gap: 2 }}>
            {NAV_ITEMS.map(item => {
              const active = activePage === item.key;
              return (
                <button key={item.key} onClick={() => onNavigate(item.key)} style={{
                  display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8,
                  border: "none", cursor: "pointer", fontSize: 13, fontWeight: active ? 600 : 500,
                  color: active ? "#2563EB" : "#64748B",
                  background: active ? "#DBEAFE" : "transparent",
                  transition: "all 0.15s ease",
                  fontFamily: "'Inter', sans-serif", letterSpacing: "-0.01em",
                }}
                onMouseEnter={e => { if (!active) e.currentTarget.style.color = "#172F63"; }}
                onMouseLeave={e => { if (!active) e.currentTarget.style.color = "#64748B"; }}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
            {isAdmin && (
              <button onClick={() => onNavigate("admin")} style={{
                display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8,
                border: "none", cursor: "pointer", fontSize: 13, fontFamily: "'Inter', sans-serif",
                fontWeight: activePage === "admin" ? 600 : 500, letterSpacing: "-0.01em",
                color: activePage === "admin" ? "#2563EB" : "#64748B",
                background: activePage === "admin" ? "#DBEAFE" : "transparent",
                transition: "all 0.15s ease",
              }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
                Admin
              </button>
            )}
          </nav>
        </div>

        <div ref={menuRef} style={{ position: "relative" }}>
          <button onClick={() => setMenuOpen(!menuOpen)} style={{
            display: "flex", alignItems: "center", gap: 8, padding: "5px 12px 5px 5px",
            borderRadius: 10, border: "1px solid #E2E8F0", background: "#EFF6FF",
            cursor: "pointer", color: "#172F63", fontSize: 13, fontWeight: 500,
            transition: "all 0.15s ease", fontFamily: "'Inter', sans-serif",
          }}>
            <div style={{
              width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
              background: "linear-gradient(135deg, #2563EB, #4169B2)", fontSize: 12, fontWeight: 700, color: "#fff",
            }}>
              {(profile?.username || "U")[0].toUpperCase()}
            </div>
            {profile?.username || "User"}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ opacity: 0.5, transform: menuOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}><polyline points="6 9 12 15 18 9"/></svg>
          </button>

          {menuOpen && (
            <div style={{
              position: "absolute", top: "calc(100% + 6px)", right: 0, minWidth: 200,
              background: "#fff", backdropFilter: "blur(16px)",
              border: "1px solid #E2E8F0", borderRadius: 12,
              padding: 6, boxShadow: "0 12px 40px rgba(0,0,0,0.1)",
              animation: "adminFadeIn 0.15s ease-out",
            }}>
              <div style={{ padding: "10px 14px", fontSize: 11, color: "#64748B", borderBottom: "1px solid #E2E8F0", marginBottom: 4, letterSpacing: "0.3px", textTransform: "uppercase" }}>
                {profile?.email || "—"}
              </div>
              <button onClick={() => { setMenuOpen(false); onNavigate("profile"); }} style={{
                width: "100%", padding: "9px 14px", border: "none", borderRadius: 8, background: "transparent",
                color: "#172F63", fontSize: 13, textAlign: "left", cursor: "pointer", fontFamily: "'Inter', sans-serif",
                transition: "background 0.15s",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "#E2E8F0"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                Profile
              </button>
              <button onClick={() => { setMenuOpen(false); onLogout(); }} style={{
                width: "100%", padding: "9px 14px", border: "none", borderRadius: 8, background: "transparent",
                color: "#dc2626", fontSize: 13, textAlign: "left", cursor: "pointer", fontFamily: "'Inter', sans-serif",
                transition: "background 0.15s",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "#FEF2F2"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                Logout
              </button>
            </div>
          )}
        </div>
      </header>

      <main style={{ flex: 1 }}>
        {children}
      </main>
    </div>
  );
};

export default NavShell;
