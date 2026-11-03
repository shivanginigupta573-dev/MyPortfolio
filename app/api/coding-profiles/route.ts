import { NextResponse } from "next/server";
import leetcodeSnapshot from "@/data/leetcodeActivity.json";

export const revalidate = 3600;

interface CodeforcesSubmission {
  creationTimeSeconds: number;
  verdict?: string;
  problem: { contestId?: number; index?: string };
}

export async function GET() {
  try {
    const [infoResponse, ratingResponse, statusResponse] = await Promise.all([
      fetch("https://codeforces.com/api/user.info?handles=black_widow_108", { next: { revalidate: 3600 } }),
      fetch("https://codeforces.com/api/user.rating?handle=black_widow_108", { next: { revalidate: 3600 } }),
      fetch("https://codeforces.com/api/user.status?handle=black_widow_108&from=1&count=10000", { next: { revalidate: 3600 } }),
    ]);

    if (!infoResponse.ok || !ratingResponse.ok || !statusResponse.ok) {
      throw new Error("Codeforces API request failed");
    }

    const [infoJson, ratingJson, statusJson] = await Promise.all([
      infoResponse.json(), ratingResponse.json(), statusResponse.json(),
    ]);

    if (infoJson.status !== "OK" || ratingJson.status !== "OK" || statusJson.status !== "OK") {
      throw new Error("Codeforces API returned an unavailable result");
    }

    const accepted = new Map<string, number>();
    const distinctProblems = new Set<string>();
    const now = Date.now() / 1000;

    (statusJson.result as CodeforcesSubmission[]).forEach((submission) => {
      if (submission.verdict !== "OK") return;
      const problemId = `${submission.problem.contestId ?? "other"}-${submission.problem.index ?? "unknown"}`;
      distinctProblems.add(problemId);

      if (submission.creationTimeSeconds >= now - 365 * 24 * 60 * 60) {
        const date = new Date(submission.creationTimeSeconds * 1000).toISOString().slice(0, 10);
        accepted.set(date, (accepted.get(date) ?? 0) + 1);
      }
    });

    const info = infoJson.result[0];
    const combinedActivity: Record<string, number> = {};
    const activitySources: Record<string, { leetcode?: number; codeforces?: number }> = {};

    Object.entries(leetcodeSnapshot.activity).forEach(([date, count]) => {
      combinedActivity[date] = (combinedActivity[date] ?? 0) + count;
      activitySources[date] = { ...(activitySources[date] ?? {}), leetcode: count };
    });

    accepted.forEach((count, date) => {
      combinedActivity[date] = (combinedActivity[date] ?? 0) + count;
      activitySources[date] = { ...(activitySources[date] ?? {}), codeforces: count };
    });

    return NextResponse.json(
      {
        codeforces: {
          handle: info.handle,
          rating: info.rating,
          maxRating: info.maxRating,
          rank: info.rank,
          maxRank: info.maxRank,
          contests: ratingJson.result.length,
          distinctAcceptedProblems: distinctProblems.size,
        },
        activity: combinedActivity,
        activitySources,
        leetcodeUpdatedAt: leetcodeSnapshot.updatedAt,
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    );
  } catch {
    const activitySources = Object.fromEntries(
      Object.entries(leetcodeSnapshot.activity).map(([date, count]) => [date, { leetcode: count }])
    );
    return NextResponse.json(
      {
        codeforcesUnavailable: true,
        activity: leetcodeSnapshot.activity,
        activitySources,
        leetcodeUpdatedAt: leetcodeSnapshot.updatedAt,
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } }
    );
  }
}
