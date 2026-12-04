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
  const rows = getItemAttempts(course, item, limit * 6)

  const byRound = new Map<string, ItemAppearance>()
  // rows 是新→旧：每轮遇到的第一条就是「最后一次提交」，据此定最终结果与用时
  for (const row of rows) {
    if (row.source !== "submit") continue // ⌘M/⌘N 自评不计入出题记录
    const current = byRound.get(row.round_id)
    if (!current) {
      byRound.set(row.round_id, {
        roundId: row.round_id,
        at: row.created_at,
        submits: 1,
        correct: row.correct === 1,
        hinted: row.hinted === 1,
        elapsedMs: row.elapsed_ms,
      })
      continue
    }
    // 只累加次数与标记；correct / elapsed / at 保持最近一次的值
    current.submits += 1
    current.hinted = current.hinted || row.hinted === 1
  }

  // 流水是新→旧，聚合后取最近 limit 次，再反转成时间正序（图表从左到右）
  const appearances = Array.from(byRound.values()).slice(0, limit).reverse()

  return NextResponse.json({
    course,
    item,
    stat: getItemStat(course, item),
    appearances,
  })
}
