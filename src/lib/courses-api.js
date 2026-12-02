import { supabase } from "./supabase";

export const tracksApi = {
  async list() {
    const { data, error } = await supabase.from("tracks").select("*").order("ordering");
    if (error) throw error;
    return data;
  },

  async get(id) {
    const { data, error } = await supabase.from("tracks").select("*").eq("id", id).single();
    if (error) throw error;
    return data;
  },

  async create(track) {
    const { data, error } = await supabase.from("tracks").insert(track).select().single();
    if (error) throw error;
    return data;
  },

  async update(id, updates) {
    const { data, error } = await supabase.from("tracks").update(updates).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase.from("tracks").delete().eq("id", id);
    if (error) throw error;
  },
};

export const trackProblemsApi = {
  async listByTrack(trackId) {
    const { data, error } = await supabase
      .from("track_problems")
      .select("*, problems(id, title, difficulty, status)")
      .eq("track_id", trackId)
      .order("ordering");
    if (error) throw error;
    return data;
  },

  async setProblems(trackId, problemIds) {
    await supabase.from("track_problems").delete().eq("track_id", trackId);
    if (!problemIds.length) return;
    const rows = problemIds.map((pid, i) => ({ track_id: trackId, problem_id: pid, ordering: i }));
    const { error } = await supabase.from("track_problems").insert(rows);
    if (error) throw error;
  },
};

export const courseProblemsApi = {
  async listByCourse(courseId) {
    const { data, error } = await supabase
      .from("course_problems")
      .select("*, problems(id, title, difficulty, status)")
      .eq("course_id", courseId)
      .order("ordering");
    if (error) throw error;
    return data;
  },

  async setProblems(courseId, entries) {
    await supabase.from("course_problems").delete().eq("course_id", courseId);
    if (!entries.length) return;
    const rows = entries.map((e, i) => ({
      course_id: courseId, problem_id: e.problem_id,
      allowed_languages: e.allowed_languages || [], ordering: i,
    }));
    const { error } = await supabase.from("course_problems").insert(rows);
    if (error) throw error;
  },
};

export const coursesApi = {
  async listByTrack(trackId) {
    const { data, error } = await supabase.from("courses").select("*").eq("track_id", trackId).order("ordering");
    if (error) throw error;
    return data;
  },

  async get(id) {
    const { data, error } = await supabase.from("courses").select("*").eq("id", id).single();
    if (error) throw error;
    return data;
  },

  async create(course) {
    const { data, error } = await supabase.from("courses").insert(course).select().single();
    if (error) throw error;
    return data;
  },

  async update(id, updates) {
    const { data, error } = await supabase.from("courses").update(updates).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase.from("courses").delete().eq("id", id);
    if (error) throw error;
  },
};

export const modulesApi = {
  async listByCourse(courseId) {
    const { data, error } = await supabase.from("modules").select("*").eq("course_id", courseId).order("ordering");
    if (error) throw error;
    return data;
  },

  async create(mod) {
    const { data, error } = await supabase.from("modules").insert(mod).select().single();
    if (error) throw error;
    return data;
  },

  async update(id, updates) {
    const { data, error } = await supabase.from("modules").update(updates).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase.from("modules").delete().eq("id", id);
    if (error) throw error;
  },
};

export const lessonsApi = {
  async listByModule(moduleId) {
    const { data, error } = await supabase.from("lessons").select("*").eq("module_id", moduleId).order("ordering");
    if (error) throw error;
    return data;
  },

  async listByCourse(courseId) {
    const { data: mods, error: me } = await supabase.from("modules").select("id").eq("course_id", courseId);
    if (me) throw me;
    if (!mods.length) return [];
    const ids = mods.map(m => m.id);
    const { data, error } = await supabase.from("lessons").select("*").in("module_id", ids).order("ordering");
    if (error) throw error;
    return data;
  },

  async get(id) {
    const { data, error } = await supabase.from("lessons").select("*").eq("id", id).single();
    if (error) throw error;
    return data;
  },

  async create(lesson) {
    const { data, error } = await supabase.from("lessons").insert(lesson).select().single();
    if (error) throw error;
    return data;
  },

  async update(id, updates) {
    const { data, error } = await supabase.from("lessons").update(updates).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase.from("lessons").delete().eq("id", id);
    if (error) throw error;
  },
};

export const progressApi = {
  async myProgress() {
    const { data, error } = await supabase.from("course_progress").select("*");
    if (error) throw error;
    return data;
  },

  async update(courseId, updates) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");
    const { data: existing } = await supabase
      .from("course_progress").select("id").eq("user_id", user.id).eq("course_id", courseId).maybeSingle();
    if (existing) {
      const { error } = await supabase.from("course_progress")
        .update({ ...updates, updated_at: new Date().toISOString() }).eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("course_progress")
        .insert({ user_id: user.id, course_id: courseId, ...updates });
      if (error) throw error;
    }
  },

  async myLessonProgress() {
    const { data, error } = await supabase.from("lesson_progress").select("*");
    if (error) throw error;
    return data;
  },

  async completeLesson(lessonId) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");
    const { data: existing } = await supabase
      .from("lesson_progress").select("id").eq("user_id", user.id).eq("lesson_id", lessonId).maybeSingle();
    const now = new Date().toISOString();
    if (existing) {
      const { error } = await supabase.from("lesson_progress")
        .update({ completed: true, completed_at: now, updated_at: now }).eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("lesson_progress")
        .insert({ user_id: user.id, lesson_id: lessonId, completed: true, completed_at: now });
      if (error) throw error;
    }
  },

  async trackTime(lessonId, seconds) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: existing } = await supabase
      .from("lesson_progress").select("id, time_spent_sec").eq("user_id", user.id).eq("lesson_id", lessonId).maybeSingle();
    const now = new Date().toISOString();
    if (existing) {
      const { error } = await supabase.from("lesson_progress")
        .update({ time_spent_sec: (existing.time_spent_sec || 0) + seconds, updated_at: now }).eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("lesson_progress")
        .insert({ user_id: user.id, lesson_id: lessonId, time_spent_sec: seconds });
      if (error) throw error;
    }
  },
};
