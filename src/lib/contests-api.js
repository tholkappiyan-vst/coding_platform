import { supabase } from "./supabase";

export const contestsApi = {
  async list() {
    const { data, error } = await supabase.from("contests").select("*").order("start_time", { ascending: false });
    if (error) throw error;
    return data;
  },

  async get(id) {
    const { data, error } = await supabase.from("contests").select("*").eq("id", id).single();
    if (error) throw error;
    return data;
  },

  async create(contest) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("contests").insert({ ...contest, created_by: user.id }).select().single();
    if (error) throw error;
    return data;
  },

  async update(id, updates) {
    const { data, error } = await supabase.from("contests").update(updates).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase.from("contests").delete().eq("id", id);
    if (error) throw error;
  },

  async getProblems(contestId) {
    const { data, error } = await supabase
      .from("contest_problems")
      .select("*, problems(id, title, difficulty)")
      .eq("contest_id", contestId)
      .order("ordering");
    if (error) throw error;
    return data;
  },

  async setProblems(contestId, problems) {
    await supabase.from("contest_problems").delete().eq("contest_id", contestId);
    if (problems.length === 0) return;
    const rows = problems.map((p, i) => ({
      contest_id: contestId, problem_id: p.problem_id, ordering: i, points: p.points || 100,
    }));
    const { error } = await supabase.from("contest_problems").insert(rows);
    if (error) throw error;
  },

  async register(contestId) {
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("contest_registrations").insert({ contest_id: contestId, user_id: user.id });
    if (error) throw error;
  },

  async unregister(contestId) {
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("contest_registrations").delete()
      .eq("contest_id", contestId).eq("user_id", user.id);
    if (error) throw error;
  },

  async myRegistrations() {
    const { data, error } = await supabase.from("contest_registrations").select("contest_id");
    if (error) throw error;
    return new Set(data.map(r => r.contest_id));
  },

  async getRegistrations(contestId) {
    const { data, error } = await supabase.from("contest_registrations")
      .select("*, profiles(id, username)").eq("contest_id", contestId);
    if (error) throw error;
    return data;
  },

  async submitSolution(contestId, problemId, submission) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("contest_submissions").insert({
      contest_id: contestId, user_id: user.id, problem_id: problemId, ...submission,
    }).select().single();
    if (error) throw error;
    return data;
  },

  async getStandings(contestId) {
    const { data, error } = await supabase.from("contest_submissions")
      .select("user_id, problem_id, points_earned, status, submitted_at")
      .eq("contest_id", contestId);
    if (error) throw error;
    return data;
  },

  async myContestSubs(contestId) {
    const { data, error } = await supabase.from("contest_submissions")
      .select("*").eq("contest_id", contestId).order("submitted_at", { ascending: false });
    if (error) throw error;
    return data;
  },
};
