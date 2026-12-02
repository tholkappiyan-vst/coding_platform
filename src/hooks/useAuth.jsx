import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userId) => {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        fetchProfile(session.user.id);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
        fetchProfile(session.user.id);
      } else {
        setUser(null);
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  const login = useCallback(async (username, password) => {
    const { data: prof, error: lookupErr } = await supabase
      .from("profiles")
      .select("email")
      .eq("username", username)
      .single();
    if (lookupErr || !prof) throw new Error("Username not found");

    const { data, error } = await supabase.auth.signInWithPassword({ email: prof.email, password });
    if (error) throw error;
    return data.user;
  }, []);

  const register = useCallback(async (username, email, password) => {
    // Sign up with Supabase Auth
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username } },
    });
    if (error) throw error;

    // Create profile via RPC (bypasses RLS)
    const userId = data.user?.id;
    if (userId) {
      const { error: profErr } = await supabase.rpc("create_profile", {
        user_id: userId,
        user_name: username,
        user_email: email,
      });
      if (profErr) throw new Error("Account created but profile failed: " + profErr.message);
    }

    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export default function useAuth() {
  return useContext(AuthContext);
}
