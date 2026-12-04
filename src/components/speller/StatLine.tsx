"use client"

import { accuracyOf } from "@/lib/speller/attempt-types"
import { accuracyTextClass, validAppearances } from "@/lib/speller/accuracy"
import type { CourseSummary } from "@/lib/speller/stats"
import { cn } from "@/lib/utils"

/**
 * 听写摘要行（Unit 卡片 / 王听力 Test 行共用）
 * 已练 x/总数 · 正确率 y% · 待复习 n
 * 正确率 = 首答就对 ÷ 有效出题（看答案的剔除），按 80/50 分档上色。
 *
 * 只用 span，方便嵌在 <p> 里。
 */
export default function StatLine({
  stat,
  loaded,
  total,
  className,
}: {
  stat?: CourseSummary
  loaded: boolean
  total: number
  className?: string
}) {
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

  // 没练过：只给一个「未开始」，不要用一串「—」把列表填满
  if (loaded && (stat?.items ?? 0) === 0) {
    return (
      <span className={cn("text-xs text-muted-foreground/50", className)}>未开始</span>
    )
  }

  return (
    <span
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted-foreground/70",
        className,
      )}
    >
      <span>
        已练{" "}
        <span className="font-medium text-foreground/75">
          {practiced ?? "—"}/{total}
        </span>
      </span>
      <span aria-hidden className="text-muted-foreground/30">
        ·
      </span>
      <span>
        正确率{" "}
        <span className={cn("font-semibold tabular-nums", accuracyTextClass(accuracy, valid))}>
          {accuracy ?? "—"}%
        </span>
      </span>
      <span aria-hidden className="text-muted-foreground/30">
        ·
      </span>
      <span className={cn(due > 0 && "text-amber-600 dark:text-amber-400")}>
        待复习{" "}
        <span className={cn("font-medium", due > 0 ? "" : "text-foreground/75")}>
          {loaded ? due : "—"}
        </span>
      </span>
    </span>
  )
}
