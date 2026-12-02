import { supabase } from "./supabase";
import { submitCode } from "./judge0";
import { generateInput, serializeStdin } from "./generator";

const LANG_MAP = { java: 62, python: 71, c: 50, cpp: 54 };

const CONCURRENCY = 3;

export const runTestGeneration = async (problem, count, onProgress) => {
  const { id: problemId, reference_solution, reference_language, parameter_schema } = problem;

  if (!reference_solution || !parameter_schema?.length) {
    throw new Error("Problem needs a reference solution and parameter schema");
  }

  const langId = LANG_MAP[reference_language];
  if (!langId) throw new Error(`Unsupported language: ${reference_language}`);

  const { data: job, error: jobErr } = await supabase
    .from("test_gen_jobs")
    .insert({ problem_id: problemId, requested_count: count, job_status: "running" })
    .select()
    .single();
  if (jobErr) throw jobErr;

  let generated = 0, successful = 0, failed = 0;

  const inputs = Array.from({ length: count }, (_, i) => {
    const { ordered } = generateInput(parameter_schema);
    return { seq: i + 1, stdin: serializeStdin(ordered) };
  });

  const processOne = async ({ seq, stdin }) => {
    try {
      const result = await submitCode(reference_solution, langId, stdin);
      generated++;

      if (result.status?.id === 3) {
        const output = (result.stdout || "").trim();
        await supabase.from("test_cases").insert({
          problem_id: problemId,
          generation_job_id: job.id,
          sequence_number: seq,
          input_data: stdin,
          expected_output: output,
          execution_status: "success",
          is_sample: seq <= 2,
        });
        successful++;
      } else {
        await supabase.from("test_cases").insert({
          problem_id: problemId,
          generation_job_id: job.id,
          sequence_number: seq,
          input_data: stdin,
          expected_output: null,
          execution_status: "failed",
          is_sample: false,
        });
        failed++;
      }
    } catch {
      generated++;
      failed++;
    }

    const progress = generated / count;
    await supabase.from("test_gen_jobs").update({
      generated_count: generated,
      successful_count: successful,
      failed_count: failed,
      progress,
    }).eq("id", job.id);

    onProgress?.({ generated, successful, failed, total: count, progress });
  };

  for (let i = 0; i < inputs.length; i += CONCURRENCY) {
    const chunk = inputs.slice(i, i + CONCURRENCY);
    await Promise.all(chunk.map(processOne));
  }

  const finalStatus = failed === count ? "failed" : "completed";
  await supabase.from("test_gen_jobs").update({
    job_status: finalStatus,
    completed_at: new Date().toISOString(),
    generated_count: generated,
    successful_count: successful,
    failed_count: failed,
    progress: 1,
    error_summary: failed > 0 ? `${failed}/${count} test cases failed` : null,
  }).eq("id", job.id);

  return { jobId: job.id, generated, successful, failed };
};
