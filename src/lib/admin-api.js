import { supabase } from "./supabase";

async function requireAdmin() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") throw new Error("Admin access required");
  return user.id;
}

export const problemsApi = {
  async list() {
    const { data, error } = await supabase.from("problems").select("id, title, difficulty, company, status, created_at").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },

  async get(id) {
    const { data, error } = await supabase.from("problems").select("*").eq("id", id).single();
    if (error) throw error;
    return data;
  },

  async create(problem) {
    const adminId = await requireAdmin();
    const { data, error } = await supabase.from("problems").insert({ ...problem, created_by: adminId }).select().single();
    if (error) throw error;
    return data;
  },

  async update(id, updates) {
    const { data, error } = await supabase.from("problems").update({ ...updates, updated_at: new Date().toISOString() }).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase.from("problems").delete().eq("id", id);
    if (error) throw error;
  },

  async publish(id) {
    return this.update(id, { status: "published" });
  },
};

export const adminApi = {
  async listStudents(status = null) {
    const adminId = await requireAdmin();
    const { data, error } = await supabase.rpc("list_students", { filter_status: status });
    if (error) throw error;
    return data;
  },

  async approveStudent(studentId) {
    const adminId = await requireAdmin();
    const { error } = await supabase.rpc("approve_student", { student_id: studentId, admin_id: adminId });
    if (error) throw error;
  },

  async rejectStudent(studentId) {
    const adminId = await requireAdmin();
    const { error } = await supabase.rpc("reject_student", { student_id: studentId, admin_id: adminId });
    if (error) throw error;
  },

  async suspendStudent(studentId) {
    const adminId = await requireAdmin();
    const { error } = await supabase.rpc("suspend_student", { student_id: studentId, admin_id: adminId });
    if (error) throw error;
  },
};
