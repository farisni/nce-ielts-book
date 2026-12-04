"use client"

import type { AttemptInput, ItemHistory } from "./attempt-types"

/**
 * 听写埋点上报（客户端）
 *
 * 设计目标：**绝不影响打字手感**
 * - 只入内存队列，不同步做任何 I/O
 * - 攒批 + 延时合并，练习中几乎不产生请求
 * - fire-and-forget：失败只记 debug 日志，不重试堆积、不弹提示
 * - 页面隐藏/关闭时用 sendBeacon 兜底，保证这一轮数据不丢
 */

const ENDPOINT = "/api/speller/attempt"
/** 攒够这么多条立即发送（正常练习远到不了） */
const MAX_BATCH = 50
/** 合并窗口：连续答题时合并成一次请求 */
const FLUSH_DELAY = 800
/** 发送失败后最多回填多少条，避免离线时队列无限增长 */
const MAX_RETRY = 300

/** 待上报队列（模块级，跨组件挂载不丢） */
let queue: AttemptInput[] = []
let timer: ReturnType<typeof setTimeout> | null = null
let listening = false
let flushing = false

function send(batch: AttemptInput[], useBeacon: boolean) {
  const body = JSON.stringify({ attempts: batch })

  // 页面即将隐藏/关闭：fetch 可能被中断，用 beacon（同源，无需预检）
  if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      if (navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }))) return
    } catch {
      // 落到 fetch 兜底
    }
  }

  void fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
    cache: "no-store",
  })
    .then((res) => {
      if (res.ok) return
      throw new Error(`HTTP ${res.status}`)
    })
    .catch(() => {
      // 失败静默：回填一部分，下次一起再试；仍不打扰用户
      if (queue.length < MAX_RETRY) queue = [...batch, ...queue].slice(0, MAX_RETRY)
      console.debug("[speller] attempt flush failed", batch.length)
    })
    .finally(() => {
      flushing = false
    })
}

/** 立即发送队列（页面隐藏、组件卸载时调用） */
export function flushAttempts(useBeacon = false) {
  if (timer !== null) {
    clearTimeout(timer)
    timer = null
  }
  if (flushing || queue.length === 0) return
  const batch = queue
  queue = []
  flushing = true
  send(batch, useBeacon)
}

function schedule() {
  if (timer !== null) return
  timer = setTimeout(() => {
    timer = null
    flushAttempts()
  }, FLUSH_DELAY)
}

function listen() {
  if (listening || typeof window === "undefined") return
  listening = true
  // 手机锁屏/切后台、关闭标签页：把这一轮最后几条送出去
  window.addEventListener("pagehide", () => flushAttempts(true))
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushAttempts(true)
  })
}

/**
 * 记录一次答题。同步开销只有一个数组 push，不触发渲染。
 */
export function recordAttempt(attempt: AttemptInput) {
  if (typeof window === "undefined") return
  listen()
  queue.push(attempt)
  if (queue.length >= MAX_BATCH) {
    flushAttempts()
    return
  }
  schedule()
}

// ── 读取（二期统计页用）──

export interface CourseStatsResponse {
  course: string
  totals: {
    items: number
    seen: number
    firstCorrect: number
    wrong: number
    hints: number
    seenHinted: number
    skipped: number
    attempts: number
    lastAt: number | null
  }
  byDay: {
    day: string
    attempts: number
    firstTry: number
    firstCorrect: number
    wrong: number
    hints: number
  }[]
  items: {
    item_key: string
    item_label: string | null
    seen: number
    correct_first: number
    wrong_total: number
    hint_total: number
    seen_hinted: number
    skipped: number
    streak: number
    last_result: string | null
    next_due_at: number | null
  }[]
  due: string[]
}

/** 读取某课程统计（先 flush，避免刚答的题不在结果里） */
export async function getCourseStats(courseId: string, days = 30): Promise<CourseStatsResponse | null> {
  flushAttempts()
  try {
    const res = await fetch(
      `/api/speller/stats?course=${encodeURIComponent(courseId)}&days=${days}`,
      { cache: "no-store" },
    )
    if (!res.ok) return null
    return (await res.json()) as CourseStatsResponse
  } catch {
    return null
  }
}

/** 单课程汇总行（Unit 卡片摘要用） */
export interface CourseSummary {
  course_id: string
  items: number
  seen: number
  firstCorrect: number
  wrong: number
  hints: number
  seenHinted: number
  skipped: number
  lastAt: number | null
  due: number
}

/** 读取全部课程汇总（一次请求拿所有 Unit 的角标数据） */
export async function getAllCourseStats(): Promise<Record<string, CourseSummary>> {
  flushAttempts()
  try {
    const res = await fetch("/api/speller/stats?all=1", { cache: "no-store" })
    if (!res.ok) return {}
    const data = (await res.json()) as { courses?: CourseSummary[] }
    const map: Record<string, CourseSummary> = {}
    for (const row of data.courses ?? []) map[row.course_id] = row
    return map
  } catch {
    return {}
  }
}

// ── 单词历史（练习页面板用）──


/** 单次会话内的历史缓存：同一个词重复打开面板不重复请求 */
const itemHistoryCache = new Map<string, { at: number; data: ItemHistory }>()
const ITEM_CACHE_TTL = 60 * 1000

/**
 * 读取某个词的历史练习记录。
 * 先 flush 未上报队列，保证刚答的这一题也能看到。
 */
export async function getItemHistory(
  courseId: string,
  item: string,
  limit = 20,
): Promise<ItemHistory | null> {
  flushAttempts()
  const key = `${courseId}::${item}::${limit}`
  const cached = itemHistoryCache.get(key)
  if (cached && Date.now() - cached.at < ITEM_CACHE_TTL) return cached.data

  try {
    const res = await fetch(
      `/api/speller/item-history?course=${encodeURIComponent(courseId)}&item=${encodeURIComponent(item)}&limit=${limit}`,
      { cache: "no-store" },
    )
    if (!res.ok) return null
    const data = (await res.json()) as ItemHistory
    itemHistoryCache.set(key, { at: Date.now(), data })
    return data
  } catch {
    return null
  }
}

/** 把某个 course_id 前缀下的所有课程统计合并成一条（王听力/807/真经的家族汇总） */
export function summarizeCourses(
  stats: Record<string, CourseSummary>,
  prefix: string,
): CourseSummary | undefined {
  const total: CourseSummary = {
    course_id: prefix,
    items: 0,
    seen: 0,
    firstCorrect: 0,
    wrong: 0,
    hints: 0,
    seenHinted: 0,
    skipped: 0,
    lastAt: null,
    due: 0,
  }
  let found = false
  for (const [id, st] of Object.entries(stats)) {
    if (!id.startsWith(prefix)) continue
    found = true
    total.items += st.items
    total.seen += st.seen
    total.firstCorrect += st.firstCorrect
    total.wrong += st.wrong
    total.hints += st.hints
    total.seenHinted += st.seenHinted
    total.skipped += st.skipped
    total.due += st.due
    if (st.lastAt && (!total.lastAt || st.lastAt > total.lastAt)) total.lastAt = st.lastAt
  }
  return found ? total : undefined
}
