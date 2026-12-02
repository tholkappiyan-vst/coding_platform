import { supabase } from "./supabase";

const EPOCH = new Date("2024-01-01").getTime();
const DAY_MS = 86400000;

export function getDailyProblem(problems) {
  if (!problems.length) return null;
  const dayIndex = Math.floor((Date.now() - EPOCH) / DAY_MS);
  return problems[dayIndex % problems.length];
}

export async function fetchProblemList() {
  const { data, error } = await supabase
    .from("problems")
    .select("id, title, difficulty")
    .order("id");
  if (error) throw error;
  return data;
}

export async function fetchProblems() {
  const { data, error } = await supabase
    .from("problems")
    .select("id, title, difficulty, description, constraints, input_format, output_format")
    .order("id");
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    title: r.title,
    difficulty: r.difficulty || "easy",
    description: r.description || "",
    constraints: r.constraints ? r.constraints.split("\n").filter(Boolean) : [],
    inputFormat: r.input_format || "",
    outputFormat: r.output_format || "",
    examples: [],
    starterCode: {},
  }));
}

export async function fetchTestCases(problemId) {
  const { data, error } = await supabase
    .from("test_cases")
    .select("id, sequence_number, input_data, expected_output, is_sample")
    .eq("problem_id", problemId)
    .eq("is_sample", true)
    .order("sequence_number");
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    input: r.input_data || "",
    expectedOutput: r.expected_output || "",
    hidden: false,
  }));
}
