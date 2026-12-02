export const RATING_BANDS = [
  { min: 0, max: 400, color: "#808080", label: "Gray" },
  { min: 400, max: 800, color: "#804000", label: "Brown" },
  { min: 800, max: 1200, color: "#008000", label: "Green" },
  { min: 1200, max: 1600, color: "#00C0C0", label: "Cyan" },
  { min: 1600, max: 2000, color: "#0000FF", label: "Blue" },
  { min: 2000, max: 2400, color: "#C0C000", label: "Yellow" },
  { min: 2400, max: 2800, color: "#FF8000", label: "Orange" },
  { min: 2800, max: 3200, color: "#FF0000", label: "Red" },
];

export function getRatingColor(rating) {
  for (const b of RATING_BANDS) {
    if (rating < b.max) return b.color;
  }
  return "#FF0000";
}

export function computeStreak(subs) {
  if (!subs.length) return 0;
  const days = new Set(subs.map(s => s.created_at?.slice(0, 10)));
  const sorted = [...days].sort().reverse();
  const today = new Date().toISOString().slice(0, 10);
  if (sorted[0] !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (sorted[0] !== yesterday) return 0;
  }
  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]);
    const curr = new Date(sorted[i]);
    if ((prev - curr) / 86400000 === 1) streak++;
    else break;
  }
  return streak;
}

export function computeRatingHistory(subs, problems) {
  const problemMap = Object.fromEntries(problems.map(p => [p.id, p]));
  const DIFF_POINTS = { easy: 30, medium: 60, hard: 100 };
  const sorted = [...subs].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const history = [];
  let rating = 0;
  const solved = new Set();

  for (const s of sorted) {
    if (s.status === "accepted" && !solved.has(s.problem_id)) {
      solved.add(s.problem_id);
      const diff = problemMap[s.problem_id]?.difficulty || "easy";
      rating += DIFF_POINTS[diff] || 30;
    } else if (["wrong_answer", "runtime_error", "compile_error"].includes(s.status)) {
      rating = Math.max(0, rating - 5);
    }
    history.push({ date: s.created_at, rating });
  }
  return history;
}

export function computeStats(subs, problems) {
  const accepted = new Set();
  const attempted = new Set();
  let acceptedSubs = 0;

  for (const s of subs) {
    attempted.add(s.problem_id);
    if (s.status === "accepted") {
      accepted.add(s.problem_id);
      acceptedSubs++;
    }
  }

  const streak = computeStreak(subs);
  const ratingHistory = computeRatingHistory(subs, problems);
  const currentRating = ratingHistory.length > 0 ? ratingHistory[ratingHistory.length - 1].rating : 0;
  const maxRating = ratingHistory.length > 0 ? Math.max(...ratingHistory.map(h => h.rating)) : 0;

  return {
    solved: accepted.size,
    attempted: attempted.size,
    totalProblems: problems.length,
    totalSubs: subs.length,
    acceptedSubs,
    acceptRate: subs.length > 0 ? Math.round((acceptedSubs / subs.length) * 100) : 0,
    streak,
    ratingHistory,
    currentRating,
    maxRating,
  };
}
