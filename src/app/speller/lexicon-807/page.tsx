"use client"

import { useEffect, useState } from "react";
import { LEXICON_807_UNITS } from "@/lib/speller/lexicon-807";
import { getAllCourseStats, type CourseSummary } from "@/lib/speller/stats";
import SpellerUnitCard from "@/components/speller/SpellerUnitCard";

/**
 * Speller · 807 雅思词汇单词听写
 * 课程 → 场景选择页：26 个场景卡片（Test N 场景名），点击进入单词听写
 * 卡片底部一行听写摘要，与雅思词汇真经一致：已练 / 正确率 / 待复习
 */
export default function Lexicon807Page() {
  const totalWords = LEXICON_807_UNITS.reduce((s, u) => s + u.words.length, 0);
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
        <h1 className="mb-3 text-3xl font-bold tracking-tight text-foreground">807 雅思词汇</h1>
        <p className="mt-2 text-sm text-muted-foreground/70">
          共 {LEXICON_807_UNITS.length} 个场景 · {totalWords} 个单词
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {LEXICON_807_UNITS.map((u) => {
          const parts = u.name.split(" ");
          return (
            <SpellerUnitCard
              key={u.slug}
              href={`/speller/lexicon-807/${u.slug}`}
              emoji={u.emoji}
              titleMuted={parts.slice(0, 2).join(" ")}
              titleStrong={parts.slice(2).join(" ")}
              meta={`${u.wordCount} 个单词 · 难度 ${u.difficulty}/5`}
              total={u.words.length}
              stat={stats?.[`lexicon807-${u.slug}`]}
              loaded={stats !== null}
            />
          );
        })}
      </div>
    </div>
  );
}
