"use client"

import { useEffect, useState } from "react";
import { ZHENJING_UNITS } from "@/lib/speller/zhenjing";
import { getAllCourseStats, type CourseSummary } from "@/lib/speller/stats";
import SpellerUnitCard from "@/components/speller/SpellerUnitCard";

/**
 * Speller · 雅思词汇真经单词听写
 * 课程 → Unit 选择页：22 个 Unit 卡片，点击进入单词听写
 * 卡片底部一行听写摘要：已练 / 正确率 / 待复习（来自 speller_item_stat）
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
        {ZHENJING_UNITS.map((u) => (
          <SpellerUnitCard
            key={u.slug}
            href={`/speller/zhenjing/${u.slug}`}
            emoji={u.emoji}
            titleMuted={u.name}
            titleStrong={u.description}
            meta={`${u.wordCount} 个单词 · 难度 ${u.difficulty}/5`}
            total={u.words.length}
            stat={stats?.[`zhenjing-${u.slug}`]}
            loaded={stats !== null}
          />
        ))}
      </div>
    </div>
  );
}
