import { NextRequest, NextResponse } from "next/server"
import { getItemAttempts, getItemStat } from "@/lib/speller/db"
import type { ItemAppearance } from "@/lib/speller/attempt-types"

/**
 * 单词历史 API（练习页「历史」面板用）
 * GET /api/speller/item-history?course=zhenjing-unit-1&item=marble[&limit=20]
 *
 * 同一次出题可能提交多次（错 → 改 → 对），这里按 round_id 聚合成一次「出题」，
 * 否则图表会把一轮的 3 次提交画成 3 根柱，失真。
 */

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const course = params.get("course")?.trim()
  const item = params.get("item")?.trim()

  if (!course || !item) {
    return NextResponse.json({ error: "缺少 course 或 item 字段" }, { status: 400 })
  }

  const rawLimit = params.get("limit")
  const parsedLimit = rawLimit === null || rawLimit.trim() === "" ? NaN : Number(rawLimit)
  const limit = Number.isFinite(parsedLimit) ? Math.min(50, Math.max(1, Math.floor(parsedLimit))) : 20

  // 多取一些流水再聚合：一次出题最多可能错好几次
  const rows = getItemAttempts(course, item, limit * 8)

  // 按时间正序聚合：attempt_no 回到 1 就是新的一次出题
  // （同一轮里 ⌘K 跳到别的词再跳回来，attempt_no 会从 1 重新开始）
  const all: ItemAppearance[] = []
  for (const row of [...rows].reverse()) {
    if (row.source !== "submit") continue // ⌘M/⌘N 自评不计入出题记录
    const isNewAppearance = row.attempt_no === 1 || all.length === 0
    if (isNewAppearance) {
      all.push({
        roundId: row.round_id,
        at: row.created_at,
        submits: 1,
        correct: row.correct === 1,
        hinted: row.hinted === 1,
        elapsedMs: row.elapsed_ms,
      })
      continue
    }
    const current = all[all.length - 1]
    current.submits += 1
    current.correct = row.correct === 1
    current.hinted = current.hinted || row.hinted === 1
    current.elapsedMs = row.elapsed_ms ?? current.elapsedMs
    current.at = row.created_at
  }

  // 只返回最近 limit 次出题（时间正序，图表从左到右）
  const appearances = all.slice(-limit)

  return NextResponse.json({
    course,
    item,
    stat: getItemStat(course, item),
    appearances,
  })
}
