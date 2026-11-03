"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { siteConfig } from "@/data/site";

interface CodingData {
  codeforces?: {
    handle: string;
    rating?: number;
    maxRating?: number;
    rank?: string;
    maxRank?: string;
    contests?: number;
    distinctAcceptedProblems?: number;
  };
  activity?: Record<string, number>;
  activitySources?: Record<string, { leetcode?: number; codeforces?: number }>;
  leetcodeUpdatedAt?: string;
  updatedAt?: string;
}

function formatUpdated(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export function ProblemSolving() {
  const [data, setData] = useState<CodingData>({});
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/coding-profiles")
      .then(async (response) => {
        if (!response.ok) throw new Error("Profile data unavailable");
        return response.json() as Promise<CodingData>;
      })
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setUnavailable(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activityDays = useMemo(() => {
    const values = data.activity ?? {};
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const days: Array<{ date: string; count: number }> = [];
    const start = new Date(today);
    start.setDate(start.getDate() - 371);
    while (start <= today) {
      const date = start.toISOString().slice(0, 10);
      days.push({ date, count: values[date] ?? 0 });
      start.setDate(start.getDate() + 1);
    }
    return days;
  }, [data.activity]);

  const cf = data.codeforces;
  const leetcodeSolved = 545;
  const leetcodeEasy = 185;
  const leetcodeMedium = 313;
  const leetcodeHard = 47;
  const codeChefSolved = 131;
  const verifiedPlatformSolves = (cf?.distinctAcceptedProblems ?? 103) + leetcodeSolved + codeChefSolved;
  const updated = formatUpdated(data.updatedAt);

  return (
    <section id="dsa" className="border-t border-sky/30 bg-canvas py-16 transition-colors dark:border-slate-800 dark:bg-dark-bg md:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-end gap-5 border-b border-sky/25 pb-6 dark:border-slate-800 md:grid-cols-[1fr_auto]">
          <div>
            <SectionLabel number="04">Coding profiles</SectionLabel>
            <h2 className="mt-2 font-sans text-4xl font-semibold text-ink dark:text-dark-text sm:text-5xl">DSA &amp; problem solving</h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-ink/65 dark:text-dark-muted">A record of contest practice and problems solved across public profiles.</p>
        </div>

        {loading && (
          <div className="mt-8 rounded-2xl border border-sky/25 p-6 text-sm text-ink/65 dark:border-slate-800 dark:text-dark-muted" role="status">Updating coding profile statistics…</div>
        )}

        {!loading && !unavailable && (
          <div className="mt-8">
            <div className="grid gap-px overflow-hidden rounded-2xl border border-sky/25 bg-sky/25 dark:border-slate-800 dark:bg-slate-800 sm:grid-cols-2 lg:grid-cols-4">
              <div className="bg-white/90 p-5 dark:bg-[#111C2E] sm:p-6">
                <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-ink/55 dark:text-dark-muted">Combined platform solves</p>
                <p className="mt-2 font-sans text-5xl font-semibold text-ink dark:text-dark-text">{verifiedPlatformSolves}+</p>
                <p className="mt-1 text-xs text-ink/60 dark:text-dark-muted">Not deduplicated across platforms</p>
              </div>
              <div className="bg-white/90 p-5 dark:bg-[#111C2E] sm:p-6">
                <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-ink/55 dark:text-dark-muted">CodeChef problems</p>
                <p className="mt-2 font-sans text-5xl font-semibold text-ink dark:text-dark-text">{codeChefSolved}</p>
                <p className="mt-1 text-xs text-ink/60 dark:text-dark-muted">Public profile total</p>
              </div>
              <div className="bg-white/90 p-5 dark:bg-[#111C2E] sm:p-6">
                <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-ink/55 dark:text-dark-muted">Codeforces rating</p>
                <p className="mt-2 font-sans text-5xl font-semibold text-ink dark:text-dark-text">{cf?.rating ?? "—"}</p>
                <p className="mt-1 text-xs text-ink/60 dark:text-dark-muted">Max {cf?.maxRating ?? "—"} · {cf?.rank ?? "rank unavailable"}</p>
              </div>
              <div className="bg-white/90 p-5 dark:bg-[#111C2E] sm:p-6">
                <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-ink/55 dark:text-dark-muted">Codeforces contests</p>
                <p className="mt-2 font-sans text-5xl font-semibold text-ink dark:text-dark-text">{cf?.contests ?? "—"}</p>
                <p className="mt-1 text-xs text-ink/60 dark:text-dark-muted">Rated entries recorded</p>
              </div>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
              <div className="rounded-2xl border border-sky/25 bg-white/75 p-5 dark:border-slate-800 dark:bg-[#111C2E] sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-ink/55 dark:text-dark-muted">LeetCode + Codeforces</p>
                    <h3 className="mt-1 font-sans text-2xl font-semibold text-ink dark:text-dark-text">Submission activity</h3>
                  </div>
                  <span className="text-xs text-ink/55 dark:text-dark-muted">Last 371 days · Hover for platform details</span>
                </div>
                <div className="mt-5 grid max-w-full grid-cols-[repeat(53,minmax(0,1fr))] grid-rows-7 gap-[2px]" aria-label="Combined LeetCode submission and Codeforces accepted activity over the last 371 days" role="img">
                  {activityDays.map((day) => (
                    <span
                      key={day.date}
                      title={`${day.date}: ${data.activitySources?.[day.date]?.leetcode ? `LeetCode ${data.activitySources[day.date].leetcode} submissions` : "LeetCode inactive"}; ${data.activitySources?.[day.date]?.codeforces ? `Codeforces ${data.activitySources[day.date].codeforces} accepted` : "Codeforces inactive"}`}
                      aria-label={`${day.date}: ${data.activitySources?.[day.date]?.leetcode ? `LeetCode ${data.activitySources[day.date].leetcode} submissions` : "LeetCode inactive"}; ${data.activitySources?.[day.date]?.codeforces ? `Codeforces ${data.activitySources[day.date].codeforces} accepted submissions` : "Codeforces inactive"}`}
                      className={`aspect-square min-w-0 rounded-[2px] ${day.count === 0 ? "bg-sky/20 dark:bg-slate-800" : day.count < 2 ? "bg-sky-300/70 dark:bg-blue-900/80" : day.count < 4 ? "bg-sky-500/75 dark:bg-blue-700" : "bg-brand dark:bg-blue-400"}`}
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-sky/25 bg-white/75 p-5 dark:border-slate-800 dark:bg-[#111C2E] sm:p-6">
                <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-ink/55 dark:text-dark-muted">Profile details</p>
                <div className="mt-4 space-y-4 text-sm">
                  <div className="flex items-baseline justify-between gap-4 border-b border-sky/20 pb-3 dark:border-slate-800"><span className="text-ink/60 dark:text-dark-muted">Distinct accepted</span><strong className="font-sans text-ink dark:text-dark-text">{cf?.distinctAcceptedProblems ?? "—"}</strong></div>
                  <div className="flex items-baseline justify-between gap-4 border-b border-sky/20 pb-3 dark:border-slate-800"><span className="text-ink/60 dark:text-dark-muted">Maximum rank</span><strong className="font-sans text-ink dark:text-dark-text">{cf?.maxRank ?? "—"}</strong></div>
                  <div className="flex items-baseline justify-between gap-4"><span className="text-ink/60 dark:text-dark-muted">Maximum rating</span><strong className="font-sans text-ink dark:text-dark-text">{cf?.maxRating ?? "—"}</strong></div>
                </div>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <a href="https://leetcode.com/u/Shivangini_108/" target="_blank" rel="noopener noreferrer" className="group relative rounded-xl border border-sky/25 px-4 py-4 transition hover:border-brand/60 dark:border-slate-800 dark:hover:border-blue-500"><span className="block text-xs text-ink/55 dark:text-dark-muted">LeetCode · @Shivangini_108</span><span className="mt-2 font-sans text-xl font-semibold text-ink dark:text-dark-text">{leetcodeSolved} solved · Rating 1,530</span><span className="mt-1 block font-sans text-[10px] text-ink/55 dark:text-dark-muted">Easy {leetcodeEasy} · Med. {leetcodeMedium} · Hard {leetcodeHard}</span><ArrowUpRight className="absolute right-4 top-4 h-4 w-4 text-ink/50 dark:text-dark-muted" /></a>
              <a href="https://codeforces.com/profile/black_widow_108" target="_blank" rel="noopener noreferrer" className="group rounded-xl border border-sky/25 px-4 py-4 transition hover:border-brand/60 dark:border-slate-800 dark:hover:border-blue-500"><span className="block text-xs text-ink/55 dark:text-dark-muted">Codeforces · @black_widow_108</span><span className="mt-2 flex items-center justify-between font-sans text-xl font-semibold text-ink dark:text-dark-text">View contest profile <ArrowUpRight className="h-4 w-4" /></span></a>
              <a href="https://www.codechef.com/users/shivangini77" target="_blank" rel="noopener noreferrer" className="group rounded-xl border border-sky/25 px-4 py-4 transition hover:border-brand/60 dark:border-slate-800 dark:hover:border-blue-500"><span className="block text-xs text-ink/55 dark:text-dark-muted">CodeChef · @shivangini77</span><span className="mt-2 flex items-center justify-between font-sans text-xl font-semibold text-ink dark:text-dark-text">131 problems · View profile <ArrowUpRight className="h-4 w-4" /></span></a>
            </div>
            <p className="mt-5 font-sans text-[10px] text-ink/45 dark:text-dark-muted">LeetCode snapshot: {formatUpdated(data.leetcodeUpdatedAt) ?? "verified profile data"} · Codeforces: {updated ? `live data updated ${updated}` : "official API"}</p>
          </div>
        )}

        {!loading && unavailable && (
          <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-sky/25 bg-sky/25 dark:border-slate-800 dark:bg-slate-800 sm:grid-cols-3">
            <div className="bg-white/90 p-5 dark:bg-[#111C2E]"><p className="text-xs text-ink/55 dark:text-dark-muted">Codeforces</p><a href="https://codeforces.com/profile/black_widow_108" className="mt-2 inline-flex items-center gap-1 font-sans text-xl text-ink dark:text-dark-text">View profile <ArrowUpRight className="h-4 w-4" /></a></div>
            <div className="bg-white/90 p-5 dark:bg-[#111C2E]"><p className="text-xs text-ink/55 dark:text-dark-muted">CodeChef</p><a href="https://www.codechef.com/users/shivangini77" className="mt-2 inline-flex items-center gap-1 font-sans text-xl text-ink dark:text-dark-text">131 problems solved <ArrowUpRight className="h-4 w-4" /></a></div>
            <div className="bg-white/90 p-5 dark:bg-[#111C2E]"><p className="text-xs text-ink/55 dark:text-dark-muted">LeetCode</p><a href={siteConfig.socials.leetcode ?? "https://leetcode.com/u/Shivangini_108/"} className="mt-2 inline-flex items-center gap-1 font-sans text-xl text-ink dark:text-dark-text">View profile <ArrowUpRight className="h-4 w-4" /></a></div>
          </div>
        )}
      </div>
    </section>
  );
}

