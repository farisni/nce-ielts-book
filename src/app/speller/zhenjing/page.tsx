"use client"

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ZHENJING_UNITS } from "@/lib/speller/zhenjing";
import { getAllCourseStats, type CourseSummary } from "@/lib/speller/stats";
import { accuracyOf } from "@/lib/speller/attempt-types";
import { accuracyTextClass, validAppearances } from "@/lib/speller/accuracy";
import { cn } from "@/lib/utils";

/**
 * Speller · 雅思词汇真经单词听写
 * 课程 → Unit 选择页：22 个 Unit 卡片，点击进入单词听写
 * 卡片底部一行听写摘要：已练 / 首答正确率 / 待复习（来自 speller_item_stat）
 */
export default function ZhenjingPage() {
  const totalWords = ZHENJING_UNITS.reduce((s, u) => s + u.words.length, 0);
  // null = 还没读到；读不到时保持 null，摘要显示破折号而不是假的 0
  const [stats, setStats] = useState<Record<string, CourseSummary> | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAllCourseStats()
      .then((map) => {
        if (!cancelled) setStats(map);
      })
      .catch(() => {
        if (!cancelled) setStats({});
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-3xl pb-16 pt-10">
      <header className="mb-8">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.3em] text-primary">
          Word Dictation
        </p>
        <h1 className="mb-3 text-3xl font-bold tracking-tight text-foreground">雅思词汇真经</h1>
        <p className="mt-2 text-sm text-muted-foreground/70">
          共 {ZHENJING_UNITS.length} 个 Unit · {totalWords} 个单词
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {ZHENJING_UNITS.map((u) => {
          const stat = stats?.[`zhenjing-${u.slug}`];
          const practiced = stat?.items ?? null;
          // 正确率：首答就对 ÷ 有效出题次数（看过答案的那些已剔除）
          const accuracy = stat
            ? accuracyOf({
                correct_first: stat.firstCorrect,
                seen: stat.seen,
                seen_hinted: stat.seenHinted,
              })
            : null;
          const valid = stat
            ? validAppearances({ seen: stat.seen, seen_hinted: stat.seenHinted })
            : 0;
          const due = stat?.due ?? 0;

          return (
            <Link
              key={u.slug}
              href={`/speller/zhenjing/${u.slug}`}
              className="group flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-ring/60 hover:bg-muted/40"
            >
              <div className="mb-3 flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="shrink-0 text-2xl leading-none">{u.emoji}</span>
                  <div>
                    <h2 className="text-lg font-normal text-foreground">
                      <span className="text-muted-foreground">{u.name}</span>
                      <span className="ml-2">{u.description}</span>
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground/70">
                      {u.wordCount} 个单词 · 难度 {u.difficulty}/5
                    </p>
                  </div>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-1" />
              </div>

              {/* 听写摘要：已练 / 首答正确率 / 待复习（mt-auto 让同一行卡片底边对齐） */}
              <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border/60 pt-2.5 text-xs tabular-nums text-muted-foreground/70">
                <span>
                  已练 {practiced ?? "—"}/{u.words.length}
                </span>
                <span aria-hidden className="text-muted-foreground/30">
                  ·
                </span>
                <span>
                  正确率{" "}
                  <span className={cn("font-semibold", accuracyTextClass(accuracy, valid))}>
                    {accuracy ?? "—"}%
                  </span>
                </span>
                <span aria-hidden className="text-muted-foreground/30">
                  ·
                </span>
                <span
                  className={cn(
                    due > 0 && "font-medium text-amber-600 dark:text-amber-400",
                  )}
                >
                  待复习 {stat ? due : "—"}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
