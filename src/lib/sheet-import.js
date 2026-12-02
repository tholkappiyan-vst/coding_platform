import * as XLSX from "xlsx";
import { supabase } from "./supabase";

const PROBLEMS_COLS = ["title", "difficulty", "company", "description", "constraints", "input_format", "output_format"];
const TESTCASES_COLS = ["problem_title", "input", "expected_output", "is_sample"];

export function generateTemplate() {
  const wb = XLSX.utils.book_new();

  const pRows = [
    PROBLEMS_COLS,
    [
      "Two Sum", "easy", "Google",
      "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.\n\nYou may assume that each input would have exactly one solution, and you may not use the same element twice.",
      "2 <= nums.length <= 10000\n-10^9 <= nums[i] <= 10^9\nOnly one valid answer exists.",
      "Line 1: n (size of array)\nLine 2: n space-separated integers\nLine 3: target integer",
      "Two space-separated indices (0-indexed)",
    ],
    [
      "Reverse String", "easy", "Amazon",
      "Write a function that reverses a string. The input string is given as a single line.",
      "1 <= s.length <= 100000\ns consists of printable ASCII characters.",
      "Line 1: the string s",
      "The reversed string on a single line",
    ],
  ];
  const pSheet = XLSX.utils.aoa_to_sheet(pRows);
  pSheet["!cols"] = [{ wch: 20 }, { wch: 10 }, { wch: 15 }, { wch: 60 }, { wch: 40 }, { wch: 40 }, { wch: 35 }];
  XLSX.utils.book_append_sheet(wb, pSheet, "Problems");

  const tRows = [
    TESTCASES_COLS,
    ["Two Sum", "4\n2 7 11 15\n9", "0 1", "yes"],
    ["Two Sum", "3\n3 2 4\n6", "1 2", "yes"],
    ["Two Sum", "5\n1 5 3 8 2\n10", "1 3", "no"],
    ["Two Sum", "4\n0 4 3 0\n0", "0 3", "no"],
    ["Two Sum", "2\n-1 1\n0", "0 1", "no"],
    ["Reverse String", "hello", "olleh", "yes"],
    ["Reverse String", "world", "dlrow", "yes"],
    ["Reverse String", "a", "a", "no"],
    ["Reverse String", "abcdef", "fedcba", "no"],
  ];
  const tSheet = XLSX.utils.aoa_to_sheet(tRows);
  tSheet["!cols"] = [{ wch: 20 }, { wch: 35 }, { wch: 25 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, tSheet, "TestCases");

  XLSX.writeFile(wb, "problem_template.xlsx");
}

export function parseWorkbook(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: "array" });

        const pSheet = wb.Sheets["Problems"];
        if (!pSheet) throw new Error('Sheet "Problems" not found. Sheet names must be exactly "Problems" and "TestCases".');
        const problems = XLSX.utils.sheet_to_json(pSheet, { defval: "" });
        if (problems.length === 0) throw new Error("Problems sheet is empty.");

        const missing = PROBLEMS_COLS.filter((c) => !(c in problems[0]));
        if (missing.length) throw new Error(`Problems sheet missing columns: ${missing.join(", ")}`);

        const tSheet = wb.Sheets["TestCases"];
        const testCases = tSheet ? XLSX.utils.sheet_to_json(tSheet, { defval: "" }) : [];
        if (tSheet && testCases.length > 0) {
          const tMissing = TESTCASES_COLS.filter((c) => !(c in testCases[0]));
          if (tMissing.length) throw new Error(`TestCases sheet missing columns: ${tMissing.join(", ")}`);
        }

        for (const p of problems) {
          if (!p.title?.trim()) throw new Error("Every problem must have a title.");
          p.difficulty = (p.difficulty || "easy").toLowerCase();
          if (!["easy", "medium", "hard"].includes(p.difficulty)) throw new Error(`Invalid difficulty "${p.difficulty}" for "${p.title}".`);
        }

        const grouped = {};
        for (const tc of testCases) {
          const key = (tc.problem_title || "").trim();
          if (!key) continue;
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push({
            input: String(tc.input || ""),
            expected_output: String(tc.expected_output || ""),
            is_sample: ["yes", "true", "1"].includes(String(tc.is_sample).toLowerCase().trim()),
          });
        }

        const result = problems.map((p) => ({
          title: p.title.trim(),
          difficulty: p.difficulty,
          company: (p.company || "").trim(),
          description: (p.description || "").trim(),
          constraints: (p.constraints || "").trim(),
          input_format: (p.input_format || "").trim(),
          output_format: (p.output_format || "").trim(),
          testCases: grouped[p.title.trim()] || [],
        }));

        resolve(result);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsArrayBuffer(file);
  });
}

export async function importToDb(problems, onProgress) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  let done = 0;
  const results = [];

  for (const p of problems) {
    try {
      const { data: existing } = await supabase
        .from("problems")
        .select("id")
        .eq("title", p.title)
        .maybeSingle();

      let problemId;

      if (existing) {
        const { error } = await supabase.from("problems").update({
          difficulty: p.difficulty,
          company: p.company || null,
          description: p.description,
          constraints: p.constraints,
          input_format: p.input_format,
          output_format: p.output_format,
          updated_at: new Date().toISOString(),
        }).eq("id", existing.id);
        if (error) throw error;
        problemId = existing.id;
        results.push({ title: p.title, status: "updated", id: problemId });
      } else {
        const { data: created, error } = await supabase.from("problems").insert({
          title: p.title,
          difficulty: p.difficulty,
          company: p.company || null,
          description: p.description,
          constraints: p.constraints,
          input_format: p.input_format,
          output_format: p.output_format,
          status: "draft",
          created_by: user.id,
        }).select("id").single();
        if (error) throw error;
        problemId = created.id;
        results.push({ title: p.title, status: "created", id: problemId });
      }

      if (p.testCases.length > 0) {
        const rows = p.testCases.map((tc, i) => ({
          problem_id: problemId,
          sequence_number: i + 1,
          input_data: tc.input,
          expected_output: tc.expected_output,
          is_sample: tc.is_sample,
          execution_status: "success",
        }));
        const { error: tcErr } = await supabase.from("test_cases").insert(rows);
        if (tcErr) throw tcErr;
        results[results.length - 1].testCases = rows.length;
      }
    } catch (err) {
      results.push({ title: p.title, status: "error", error: err.message });
    }

    done++;
    onProgress?.({ done, total: problems.length });
  }

  return results;
}
