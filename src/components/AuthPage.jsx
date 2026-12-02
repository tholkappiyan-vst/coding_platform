import { useState } from "react";
import useAuth from "../hooks/useAuth";
import AnimatedCodeBackground from "./AnimatedCodeBackground";
import "../styles/admin.css";

const AuthPage = () => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "login") await login(username, password);
      else await register(username, email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatedCodeBackground opacity={0.15}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: "'Inter', sans-serif" }}>
        <div style={{ width: 420, padding: 36 }}>
          <div style={{ marginBottom: 32 }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 10, marginBottom: 24,
            }}>
              <div style={{
                width: 40, height: 40, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center",
                background: "linear-gradient(135deg, #2563EB, #4169B2)",
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5">
                  <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
                </svg>
              </div>
              <span style={{ fontSize: 22, fontWeight: 800, color: "#172F63", letterSpacing: -0.5 }}>sodak</span>
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: "#172F63", margin: "0 0 8px", letterSpacing: -0.5 }}>
              {mode === "login" ? "Welcome back" : "Create account"}
            </h1>
            <p style={{ fontSize: 15, color: "#64748B", margin: 0, lineHeight: 1.5 }}>
              {mode === "login" ? "Sign in to your coding platform" : "Start your coding journey today"}
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 18 }}>
              <label className="admin-label">Username</label>
              <input className="admin-input" value={username} onChange={(e) => setUsername(e.target.value)}
                placeholder="johndoe" required autoComplete="username" />
            </div>

            {mode === "register" && (
              <div style={{ marginBottom: 18 }}>
                <label className="admin-label">Email</label>
                <input className="admin-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com" required autoComplete="email" />
              </div>
            )}

            <div style={{ marginBottom: 28 }}>
              <label className="admin-label">Password</label>
              <input className="admin-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters" required minLength={6} autoComplete={mode === "login" ? "current-password" : "new-password"} />
            </div>

            {error && (
              <div className="admin-alert admin-alert-error" style={{ marginBottom: 16 }}>{error}</div>
            )}

            <button type="submit" disabled={loading} className="admin-btn admin-btn-primary"
              style={{ width: "100%", padding: "12px 0", fontSize: 15, fontWeight: 600, opacity: loading ? 0.7 : 1, cursor: loading ? "wait" : "pointer" }}>
              {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div style={{ marginTop: 24, fontSize: 14, color: "#64748B", textAlign: "center" }}>
            {mode === "login" ? (
              <>Don't have an account?{" "}<button onClick={() => { setMode("register"); setError(null); }} style={{ background: "none", border: "none", color: "#2563EB", cursor: "pointer", fontWeight: 600, fontSize: 14, fontFamily: "'Inter', sans-serif" }}>Sign up</button></>
            ) : (
              <>Already have an account?{" "}<button onClick={() => { setMode("login"); setError(null); }} style={{ background: "none", border: "none", color: "#2563EB", cursor: "pointer", fontWeight: 600, fontSize: 14, fontFamily: "'Inter', sans-serif" }}>Sign in</button></>
            )}
          </div>
        </div>
      </div>
    </AnimatedCodeBackground>
  );
};

export default AuthPage;
