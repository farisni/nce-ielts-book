import { NextRequest, NextResponse } from "next/server"
import { recordAttempts } from "@/lib/speller/db"
import type { AttemptInput, AttemptSource } from "@/lib/speller/attempt-types"

/**
 * 听写埋点写入 API
 * - POST /api/speller/attempt            → 单条记录
 * - POST /api/speller/attempt { attempts: [...] } → 批量（客户端默认走批量）
 *
 * 客户端 fire-and-forget 调用，失败不影响练习；这里做严格收敛，避免脏数据入库。
 */

const MAX_BATCH = 200
const MAX_COURSE_ID = 200
const MAX_ITEM_KEY = 500
const MAX_ITEM_LABEL = 500
const SOURCES: AttemptSource[] = ["submit", "mastered", "newword", "skip", "leave"]

function toPositiveInt(value: unknown, fallback = 1): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(1, Math.floor(value)) : fallback
}

function normalize(raw: unknown): AttemptInput | null {
  if (!raw || typeof raw !== "object") return null
  const r = raw as Record<string, unknown>
  const courseId = typeof r.courseId === "string" ? r.courseId.trim() : ""
  const itemKey = typeof r.itemKey === "string" ? r.itemKey.trim() : ""
  if (!courseId || !itemKey) return null

  const roundId = typeof r.roundId === "string" && r.roundId.trim() ? r.roundId.trim() : "unknown"
  const rawSource = typeof r.source === "string" ? r.source : ""
  const source = SOURCES.find((s) => s === rawSource) ?? "submit"
  const elapsed = typeof r.elapsedMs === "number" && Number.isFinite(r.elapsedMs)
    ? Math.max(0, Math.floor(r.elapsedMs))
    : null

  return {
    roundId: roundId.slice(0, 100),
    courseId: courseId.slice(0, MAX_COURSE_ID),
    itemKey: itemKey.slice(0, MAX_ITEM_KEY),
    itemLabel: typeof r.itemLabel === "string" ? r.itemLabel.slice(0, MAX_ITEM_LABEL) : null,
    attemptNo: toPositiveInt(r.attemptNo),
    correct: r.correct === true,
    hinted: r.hinted === true,
    elapsedMs: elapsed,
    source,
  }
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "请求体不是有效 JSON" }, { status: 400 })
  }

  const list = Array.isArray((body as { attempts?: unknown })?.attempts)
    ? ((body as { attempts: unknown[] }).attempts)
    : [body]

  if (list.length > MAX_BATCH) {
    return NextResponse.json({ error: `单次最多 ${MAX_BATCH} 条` }, { status: 413 })
  }

  const rows: AttemptInput[] = []
  for (const raw of list) {
    const row = normalize(raw)
    if (row) rows.push(row)
  }
  if (rows.length === 0) {
    return NextResponse.json({ error: "没有有效记录" }, { status: 400 })
  }

  try {
    const saved = recordAttempts(rows)
    return NextResponse.json({ ok: true, saved })
  } catch (error) {
    console.error("[speller] recordAttempts failed", error)
    return NextResponse.json({ error: "写入失败" }, { status: 500 })
  }
}
