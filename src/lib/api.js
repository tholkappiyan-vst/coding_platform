import { supabase } from "./supabase";

export const profileApi = {
  async update(fields) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");
    const { error } = await supabase.from("profiles").update(fields).eq("id", user.id);
    if (error) throw error;
  },
};

export const submissions = {
  async save(data) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");
    const { error } = await supabase.from("submissions").insert({
      user_id: user.id,
      problem_id: data.problem_id,
      language: data.language,
      code: data.code,
      status: data.status,
      passed: data.passed || 0,
      total: data.total || 0,
      runtime: data.runtime,
      memory: data.memory,
    });
    if (error) throw error;
  },

  async forProblem(problemId) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");
    const { data, error } = await supabase
      .from("submissions")
      .select("*")
      .eq("problem_id", problemId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw error;
    return data;
  },

  async mine() {
    const { data, error } = await supabase
      .from("submissions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return data;
  },

  async all() {
    const { data, error } = await supabase
      .from("submissions")
      .select("id, problem_id, language, status, passed, total, runtime, memory, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
};
