"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { accuracyOf } from "@/lib/speller/attempt-types"
import { accuracyTextClass, validAppearances } from "@/lib/speller/accuracy"
import type { CourseSummary } from "@/lib/speller/stats"
import { cn } from "@/lib/utils"

/**
 * 词汇课程卡片（真经 / 807 / 王听力共用）
 *
 * 上半部分是课程信息，底部一行听写摘要：
 * 已练 x/总数 · 正确率 y% · 待复习 n
 * 正确率 = 首答就对 ÷ 有效出题（看答案的剔除），按 80/50 分档上色。
 */
export interface SpellerUnitCardProps {
  href: string
  emoji: string
  /** 标题：前半段弱化，后半段强调（如 "Unit 1" + "自然地理"） */
  titleMuted: string
  titleStrong: string
  /** 副标题：单词数 · 难度 */
  meta: string
  /** 该课程总词数（分母） */
  total: number
  /** 统计（未加载时为 undefined） */
  stat?: CourseSummary
  /** 统计是否已加载（区分"没练过"和"还在读"） */
  loaded: boolean
}

export default function SpellerUnitCard({
  href,
  emoji,
  titleMuted,
  titleStrong,
  meta,
  total,
  stat,
  loaded,
}: SpellerUnitCardProps) {
  const practiced = loaded ? (stat?.items ?? 0) : null
  const accuracy = stat
    ? accuracyOf({
        correct_first: stat.firstCorrect,
        seen: stat.seen,
        seen_hinted: stat.seenHinted,
      })
    : null
  const valid = stat
    ? validAppearances({ seen: stat.seen, seen_hinted: stat.seenHinted })
    : 0
  const due = stat?.due ?? 0

  return (
    <Link
      href={href}
      className="group flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-ring/60 hover:bg-muted/40"
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="shrink-0 text-2xl leading-none">{emoji}</span>
          <div>
            <h2 className="text-lg font-normal text-foreground">
              <span className="text-muted-foreground">{titleMuted}</span>
              {titleStrong && <span className="ml-2">{titleStrong}</span>}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground/70">{meta}</p>
          </div>
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-1" />
      </div>

      {/* 听写摘要：mt-auto 让同一行卡片底边对齐 */}
      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border/60 pt-2.5 text-xs tabular-nums text-muted-foreground/70">
        <span>
          已练 {practiced ?? "—"}/{total}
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
        <span className={cn(due > 0 && "font-medium text-amber-600 dark:text-amber-400")}>
          待复习 {loaded ? due : "—"}
        </span>
      </div>
    </Link>
  )
}
