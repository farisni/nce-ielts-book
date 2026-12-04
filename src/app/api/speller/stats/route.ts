import { NextRequest, NextResponse } from "next/server"
import {
  getCourseTotals,
  getDailyStats,
  getItemStats,
  getDueItems,
  getAllCourseStats,
} from "@/lib/speller/db"

/**
 * 听写统计读取 API（供统计页 / Unit 卡片用）
 * - GET /api/speller/stats?course=zhenjing-unit-1[&days=30][&limit=200]
 * - GET /api/speller/stats?all=1              → 各课程汇总
 */

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  if (params.get("all") === "1") {
    return NextResponse.json({ courses: getAllCourseStats() })
  }

  const course = params.get("course")
  if (!course) {
    return NextResponse.json({ error: "缺少 course 字段" }, { status: 400 })
  }

  const toInt = (value: string | null, fallback: number, min: number, max: number): number => {
    if (value === null || value.trim() === "") return fallback
    const n = Number(value)
    if (!Number.isFinite(n)) return fallback
    return Math.min(max, Math.max(min, Math.floor(n)))
  }

  const days = toInt(params.get("days"), 30, 1, 365)
  const limit = toInt(params.get("limit"), 200, 1, 5000)

  return NextResponse.json({
    course,
    totals: getCourseTotals(course),
    byDay: getDailyStats(course, days),
    items: getItemStats(course, limit),
    due: getDueItems(course).map((row) => row.item_key),
  })
}
