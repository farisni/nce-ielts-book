import { DatabaseSync } from "node:sqlite"
import path from "node:path"
import fs from "node:fs"
import type { AttemptInput } from "./attempt-types"

/**
 * 拼写进度 SQLite 数据库
 * - 数据文件：项目根 data/speller.db
 * - 表：speller_progress（按 course_id 存每课程进度）
 * - 用 node:sqlite（Node 22+ 内置），无需额外依赖
 */

const DATA_DIR = path.join(process.cwd(), "data")
const DB_PATH = path.join(DATA_DIR, "speller.db")

// 单例连接，避免 dev 下重复打开
let _db: DatabaseSync | null = null

export interface ProgressRow {
  course_id: string
  passed: number
  mastered: number
  new_words: number
  errors: number
  completed: number
  /** 上次听写位置（0-based 句子/单词索引，0 = 从头开始） */
  last_pos: number
  last_at: number | null
}

export function getDb(): DatabaseSync {
  if (_db) return _db
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  const db = new DatabaseSync(DB_PATH)
  db.exec(`
    CREATE TABLE IF NOT EXISTS speller_progress (
      course_id TEXT PRIMARY KEY,
      passed INTEGER NOT NULL DEFAULT 0,
      mastered INTEGER NOT NULL DEFAULT 0,
      new_words INTEGER NOT NULL DEFAULT 0,
      errors INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      last_pos INTEGER NOT NULL DEFAULT 0,
      last_at INTEGER
    )
  `)
  // 旧库迁移：补充 last_pos 列（CREATE TABLE IF NOT EXISTS 不会改已有表结构）
  const cols = db.prepare("PRAGMA table_info(speller_progress)").all() as { name: string }[]
  if (!cols.some((c) => c.name === "last_pos")) {
    db.exec("ALTER TABLE speller_progress ADD COLUMN last_pos INTEGER NOT NULL DEFAULT 0")
  }
  // 发音评测历史：按课程 + 句子文本 存每次评分的 JSON 结果
  db.exec(`
    CREATE TABLE IF NOT EXISTS speller_pron_history (
      course_id TEXT NOT NULL,
      sentence TEXT NOT NULL,
      result TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (course_id, sentence)
    )
  `)
  // 听写埋点：事件表（每次提交一行，唯一真相来源）+ 词级聚合表（复习队列直接读）
  db.exec(`
    CREATE TABLE IF NOT EXISTS speller_attempt (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      item_label TEXT,
      attempt_no INTEGER NOT NULL,
      correct INTEGER NOT NULL,
      hinted INTEGER NOT NULL,
      elapsed_ms INTEGER,
      source TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_attempt_course_time
      ON speller_attempt(course_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_attempt_item
      ON speller_attempt(course_id, item_key);
    CREATE INDEX IF NOT EXISTS idx_attempt_round
      ON speller_attempt(round_id);

    CREATE TABLE IF NOT EXISTS speller_item_stat (
      course_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      item_label TEXT,
      seen INTEGER NOT NULL DEFAULT 0,
      correct_first INTEGER NOT NULL DEFAULT 0,
      wrong_total INTEGER NOT NULL DEFAULT 0,
      hint_total INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      last_result TEXT,
      last_at INTEGER,
      next_due_at INTEGER,
      skipped INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (course_id, item_key)
    );
    CREATE INDEX IF NOT EXISTS idx_item_due
      ON speller_item_stat(course_id, next_due_at);
  `)
  // 旧库迁移：补充 seen_hinted 列（看过答案的出题次数，用于把这类出题排除出正确率）
  const itemCols = db.prepare("PRAGMA table_info(speller_item_stat)").all() as { name: string }[]
  if (!itemCols.some((c) => c.name === "seen_hinted")) {
    db.exec("ALTER TABLE speller_item_stat ADD COLUMN seen_hinted INTEGER NOT NULL DEFAULT 0")
  }
  // 旧库迁移：补充 skipped 列（没提交就离开的次数）
  if (!itemCols.some((c) => c.name === "skipped")) {
    db.exec("ALTER TABLE speller_item_stat ADD COLUMN skipped INTEGER NOT NULL DEFAULT 0")
  }
  _db = db
  return db
}

/** 读取某课程进度（不存在返回空行） */
export function getProgressRow(courseId: string): ProgressRow {
  const db = getDb()
  const row = db
    .prepare("SELECT * FROM speller_progress WHERE course_id = ?")
    .get(courseId) as unknown as ProgressRow | undefined
  if (row) return row
  return {
    course_id: courseId,
    passed: 0,
    mastered: 0,
    new_words: 0,
    errors: 0,
    completed: 0,
    last_pos: 0,
    last_at: null,
  }
}

/** 累加某课程进度（数字字段按增量相加；last_pos 覆盖式写入），不存在则插入 */
export function upsertProgress(
  courseId: string,
  patch: Partial<Pick<ProgressRow, "passed" | "mastered" | "new_words" | "errors" | "completed" | "last_pos">>,
): ProgressRow {
  const db = getDb()
  const current = getProgressRow(courseId)
  const next: ProgressRow = {
    course_id: courseId,
    passed: current.passed + (patch.passed ?? 0),
    mastered: current.mastered + (patch.mastered ?? 0),
    new_words: current.new_words + (patch.new_words ?? 0),
    errors: current.errors + (patch.errors ?? 0),
    completed: current.completed + (patch.completed ?? 0),
    last_pos: patch.last_pos ?? current.last_pos,
    last_at: Date.now(),
  }
  db.prepare(`
    INSERT INTO speller_progress (course_id, passed, mastered, new_words, errors, completed, last_pos, last_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(course_id) DO UPDATE SET
      passed = excluded.passed,
      mastered = excluded.mastered,
      new_words = excluded.new_words,
      errors = excluded.errors,
      completed = excluded.completed,
      last_pos = excluded.last_pos,
      last_at = excluded.last_at
  `).run(
    next.course_id,
    next.passed,
    next.mastered,
    next.new_words,
    next.errors,
    next.completed,
    next.last_pos,
    next.last_at,
  )
  return next
}

/** 重置某课程进度（删除行） */
export function resetProgressRow(courseId: string) {
  const db = getDb()
  db.prepare("DELETE FROM speller_progress WHERE course_id = ?").run(courseId)
}

/** 读取全部课程进度 */
export function getAllProgressRows(): ProgressRow[] {
  const db = getDb()
  const rows = db
    .prepare("SELECT * FROM speller_progress ORDER BY course_id")
    .all() as unknown as ProgressRow[]
  return rows
}

// ── 发音评测历史 ──

export interface PronHistoryRow {
  course_id: string
  sentence: string
  result: string
  updated_at: number
}

/** 读取某课程的全部评分历史，返回 { sentence → result JSON } */
export function getPronHistory(courseId: string): Record<string, string> {
  const db = getDb()
  const rows = db
    .prepare("SELECT sentence, result FROM speller_pron_history WHERE course_id = ?")
    .all(courseId) as unknown as PronHistoryRow[]
  const map: Record<string, string> = {}
  for (const r of rows) map[r.sentence] = r.result
  return map
}

/** 保存某句的评分结果（按 course_id + sentence 覆盖） */
export function upsertPronHistory(courseId: string, sentence: string, result: string) {
  const db = getDb()
  db.prepare(`
    INSERT INTO speller_pron_history (course_id, sentence, result, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(course_id, sentence) DO UPDATE SET
      result = excluded.result,
      updated_at = excluded.updated_at
  `).run(courseId, sentence, result, Date.now())
}

// ── 西语日常会话评分历史（复用 speller_pron_history，course_id="西语基础"，result 存最近 5 次数组） ──

const SPANISH_COURSE_ID = "西语基础"

/** 读取某例句的西语评分历史（返回 JSON 数组，最多 5 次；无则空数组） */
export function getSpanishPronHistory(sentence: string): unknown[] {
  const db = getDb()
  const row = db
    .prepare("SELECT result FROM speller_pron_history WHERE course_id = ? AND sentence = ?")
    .get(SPANISH_COURSE_ID, sentence) as unknown as { result: string } | undefined
  if (!row) return []
  try {
    const arr = JSON.parse(row.result)
    return Array.isArray(arr) ? arr.slice(-5) : []
  } catch {
    return []
  }
}

/** 追加一次西语评分（保留最近 5 次） */
export function appendSpanishPronHistory(sentence: string, result: unknown) {
  const db = getDb()
  const prev = getSpanishPronHistory(sentence)
  const next = [...prev, result].slice(-5)
  db.prepare(`
    INSERT INTO speller_pron_history (course_id, sentence, result, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(course_id, sentence) DO UPDATE SET
      result = excluded.result,
      updated_at = excluded.updated_at
  `).run(SPANISH_COURSE_ID, sentence, JSON.stringify(next), Date.now())
}

/** 读取全部西语评分历史，返回 { sentence → results[] } */
export function getAllSpanishPronHistory(): Record<string, unknown[]> {
  const db = getDb()
  const rows = db
    .prepare("SELECT sentence, result FROM speller_pron_history WHERE course_id = ?")
    .all(SPANISH_COURSE_ID) as unknown as { sentence: string; result: string }[]
  const map: Record<string, unknown[]> = {}
  for (const r of rows) {
    try {
      const arr = JSON.parse(r.result)
      map[r.sentence] = Array.isArray(arr) ? arr.slice(-5) : []
    } catch {
      map[r.sentence] = []
    }
  }
  return map
}

// ── 听写埋点：事件写入 + 统计查询 ──

const DAY_MS = 24 * 60 * 60 * 1000

/** 复习间隔策略：错/看答案次日再来；首答对 3 天后；连续 2 次首答对出队列 */
export const REVIEW_INTERVALS = {
  /** 错一次 / 看过答案 → 次日复习 */
  retry: 1 * DAY_MS,
  /** 首答对 → 3 天后复习 */
  right: 3 * DAY_MS,
  /** 连续首答对达到该次数即视为掌握，移出复习队列 */
  masteredStreak: 2,
} as const

/** 写入一批答题记录（单事务）。返回实际写入的事件条数 */
export function recordAttempts(rows: AttemptInput[]): number {
  if (rows.length === 0) return 0
  const db = getDb()
  const insertAttempt = db.prepare(`
    INSERT INTO speller_attempt
      (round_id, course_id, item_key, item_label, attempt_no, correct, hinted, elapsed_ms, source, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const selectStat = db.prepare(`
    SELECT * FROM speller_item_stat WHERE course_id = ? AND item_key = ?
  `)
  // 同一轮是否已经有过「看答案」的提交（用于同一次出题只统计一次）
  const selectRoundHinted = db.prepare(`
    SELECT 1 AS hit FROM speller_attempt
    WHERE round_id = ? AND course_id = ? AND item_key = ? AND hinted = 1
    LIMIT 1
  `)
  const upsertStat = db.prepare(`
    INSERT INTO speller_item_stat
      (course_id, item_key, item_label, seen, correct_first, wrong_total, hint_total,
       streak, last_result, last_at, next_due_at, seen_hinted, skipped)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(course_id, item_key) DO UPDATE SET
      item_label    = COALESCE(excluded.item_label, speller_item_stat.item_label),
      seen          = excluded.seen,
      correct_first = excluded.correct_first,
      wrong_total   = excluded.wrong_total,
      hint_total    = excluded.hint_total,
      streak        = excluded.streak,
      last_result   = excluded.last_result,
      last_at       = excluded.last_at,
      next_due_at   = excluded.next_due_at,
      seen_hinted   = excluded.seen_hinted,
      skipped       = excluded.skipped
  `)

  let saved = 0
  db.exec("BEGIN IMMEDIATE")
  try {
    for (const row of rows) {
      const now = Date.now()
      // 本轮是否「看过答案」（必须在插入当前行之前判断）
      const newHintedAppearance =
        row.hinted &&
        (row.attemptNo <= 1 ||
          !selectRoundHinted.get(row.roundId, row.courseId, row.itemKey))
      insertAttempt.run(
        row.roundId,
        row.courseId,
        row.itemKey,
        row.itemLabel ?? null,
        Math.max(1, Math.floor(row.attemptNo)),
        row.correct ? 1 : 0,
        row.hinted ? 1 : 0,
        typeof row.elapsedMs === "number" && Number.isFinite(row.elapsedMs)
          ? Math.max(0, Math.floor(row.elapsedMs))
          : null,
        row.source,
        now,
      )
      saved += 1

      // 自评 / 跳过：只累加「跳过」计数，不参与正确率
      const prevRow = selectStat.get(row.courseId, row.itemKey) as
        | {
            seen: number
            correct_first: number
            wrong_total: number
            hint_total: number
            streak: number
            seen_hinted: number
            skipped: number
            last_result: string | null
            last_at: number | null
            next_due_at: number | null
          }
        | undefined

      // 看过答案后离开：计一次出题 + 一次看答案（这样「看答案 x/y」是诚实的），
      // 但不计错（用户并没有提交错误答案）
      if (row.source === "leave") {
        upsertStat.run(
          row.courseId,
          row.itemKey,
          row.itemLabel ?? null,
          (prevRow?.seen ?? 0) + 1,
          prevRow?.correct_first ?? 0,
          prevRow?.wrong_total ?? 0,
          prevRow?.hint_total ?? 0,
          prevRow?.streak ?? 0,
          "hinted",
          now,
          prevRow?.next_due_at ?? now + REVIEW_INTERVALS.retry,
          (prevRow?.seen_hinted ?? 0) + 1,
          (prevRow?.skipped ?? 0) + 1,
        )
        continue
      }

      if (row.source !== "submit") {
        upsertStat.run(
          row.courseId,
          row.itemKey,
          row.itemLabel ?? null,
          prevRow?.seen ?? 0,
          prevRow?.correct_first ?? 0,
          prevRow?.wrong_total ?? 0,
          prevRow?.hint_total ?? 0,
          prevRow?.streak ?? 0,
          prevRow?.last_result ?? null,
          prevRow?.last_at ?? now,
          prevRow?.next_due_at ?? null,
          prevRow?.seen_hinted ?? 0,
          (prevRow?.skipped ?? 0) + 1,
        )
        continue
      }

      // 「出题次数」按出题算，不按提交算：一次出题里错几次改几次仍只算 1 次
      const isNewAppearance = row.attemptNo === 1
      // 首答：本轮第一次提交就拼对，且没看过答案
      const firstTry = isNewAppearance
      const firstCorrect = firstTry && row.correct && !row.hinted
      const streak = firstCorrect ? (prevRow?.streak ?? 0) + 1 : 0
      // 复习间隔：掌握（连续首答对）出队；首答对 3 天后复查；错/看答案/纠正后才对 → 次日再来
      const nextDueAt =
        streak >= REVIEW_INTERVALS.masteredStreak
          ? null
          : firstCorrect
            ? now + REVIEW_INTERVALS.right
            : now + REVIEW_INTERVALS.retry

      upsertStat.run(
        row.courseId,
        row.itemKey,
        row.itemLabel ?? null,
        (prevRow?.seen ?? 0) + (isNewAppearance ? 1 : 0),
        (prevRow?.correct_first ?? 0) + (firstCorrect ? 1 : 0),
        (prevRow?.wrong_total ?? 0) + (row.correct ? 0 : 1),
        (prevRow?.hint_total ?? 0) + (row.hinted ? 1 : 0),
        streak,
        row.hinted ? "hinted" : row.correct ? "right" : "wrong",
        now,
        nextDueAt,
        (prevRow?.seen_hinted ?? 0) + (newHintedAppearance ? 1 : 0),
        prevRow?.skipped ?? 0,
      )
    }
    db.exec("COMMIT")
  } catch (error) {
    db.exec("ROLLBACK")
    throw error
  }
  return saved
}

export interface ItemStatRow {
  course_id: string
  item_key: string
  item_label: string | null
  seen: number
  correct_first: number
  wrong_total: number
  hint_total: number
  /** 看过答案的出题次数（这类出题不计入正确率） */
  seen_hinted: number
  streak: number
  last_result: string | null
  last_at: number | null
  next_due_at: number | null
}

export interface CourseStatsTotals {
  /** 练过的词数 */
  items: number
  /** 出题次数（同一词多轮累计） */
  seen: number
  /** 首答就对次数 */
  firstCorrect: number
  /** 拼错提交次数 */
  wrong: number
  /** 提交前看答案次数 */
  hints: number
  /** 看过答案的出题次数（从正确率分母里剔除） */
  seenHinted: number
  /** 没提交就离开 / 自评的次数，不参与正确率 */
  skipped: number
  /** 提交总数 */
  attempts: number
  lastAt: number | null
}

/** 课程统计汇总 */
export function getCourseTotals(courseId: string): CourseStatsTotals {
  const db = getDb()
  const row = db
    .prepare(`
      SELECT COUNT(*) AS items,
             COALESCE(SUM(seen), 0) AS seen,
             COALESCE(SUM(correct_first), 0) AS firstCorrect,
             COALESCE(SUM(wrong_total), 0) AS wrong,
             COALESCE(SUM(hint_total), 0) AS hints,
             COALESCE(SUM(seen_hinted), 0) AS seenHinted,
             COALESCE(SUM(skipped), 0) AS skipped,
             MAX(last_at) AS lastAt
      FROM speller_item_stat WHERE course_id = ?
    `)
    .get(courseId) as unknown as Omit<CourseStatsTotals, "attempts">
  const attempts = db
    .prepare("SELECT COUNT(*) AS n FROM speller_attempt WHERE course_id = ? AND source = 'submit'")
    .get(courseId) as unknown as { n: number }
  return { ...row, attempts: attempts?.n ?? 0 }
}

/** 按天聚合（用于趋势图）：默认最近 30 天，按本地时区切日 */
export function getDailyStats(courseId: string, days = 30) {
  const db = getDb()
  const since = Date.now() - days * DAY_MS
  return db
    .prepare(`
      SELECT date(created_at / 1000, 'unixepoch', 'localtime') AS day,
             COUNT(*) AS attempts,
             SUM(CASE WHEN attempt_no = 1 THEN 1 ELSE 0 END) AS firstTry,
             SUM(CASE WHEN attempt_no = 1 AND correct = 1 AND hinted = 0 THEN 1 ELSE 0 END) AS firstCorrect,
             SUM(CASE WHEN correct = 0 THEN 1 ELSE 0 END) AS wrong,
             SUM(hinted) AS hints
      FROM speller_attempt
      WHERE course_id = ? AND source = 'submit' AND created_at >= ?
      GROUP BY day
      ORDER BY day
    `)
    .all(courseId, since) as unknown as {
    day: string
    attempts: number
    firstTry: number
    firstCorrect: number
    wrong: number
    hints: number
  }[]
}

/** 词级统计（最常错的排前面），供二期错词表 / 复习队列用 */
export function getItemStats(courseId: string, limit = 200): ItemStatRow[] {
  const db = getDb()
  return db
    .prepare(`
      SELECT * FROM speller_item_stat
      WHERE course_id = ?
      ORDER BY wrong_total DESC, hint_total DESC, last_at DESC
      LIMIT ?
    `)
    .all(courseId, Math.max(1, Math.floor(limit))) as unknown as ItemStatRow[]
}

/** 到期复习的词（next_due_at 已到且尚未掌握） */
export function getDueItems(courseId: string, now = Date.now()): ItemStatRow[] {
  const db = getDb()
  return db
    .prepare(`
      SELECT * FROM speller_item_stat
      WHERE course_id = ? AND next_due_at IS NOT NULL AND next_due_at <= ?
      ORDER BY next_due_at ASC
    `)
    .all(courseId, now) as unknown as ItemStatRow[]
}

/** 全部课程的统计汇总（Unit 卡片角标用） */
export function getAllCourseStats(now = Date.now()): (CourseStatsTotals & { course_id: string; due: number })[] {
  const db = getDb()
  return db
    .prepare(`
      SELECT course_id,
             COUNT(*) AS items,
             COALESCE(SUM(seen), 0) AS seen,
             COALESCE(SUM(correct_first), 0) AS firstCorrect,
             COALESCE(SUM(wrong_total), 0) AS wrong,
             COALESCE(SUM(hint_total), 0) AS hints,
             COALESCE(SUM(seen_hinted), 0) AS seenHinted,
             COALESCE(SUM(skipped), 0) AS skipped,
             MAX(last_at) AS lastAt,
             0 AS attempts,
             COALESCE(SUM(CASE WHEN next_due_at IS NOT NULL AND next_due_at <= ? THEN 1 ELSE 0 END), 0) AS due
      FROM speller_item_stat
      GROUP BY course_id
    `)
    .all(now) as unknown as (CourseStatsTotals & { course_id: string; due: number })[]
}

// ── 单词历史（单个词的答题流水，供练习页历史面板用）──

export interface ItemAttemptRow {
  round_id: string
  attempt_no: number
  correct: number
  hinted: number
  elapsed_ms: number | null
  source: string
  created_at: number
}

/** 读取某个词的最近答题流水（新→旧） */
export function getItemAttempts(courseId: string, itemKey: string, limit = 200): ItemAttemptRow[] {
  const db = getDb()
  return db
    .prepare(`
      SELECT round_id, attempt_no, correct, hinted, elapsed_ms, source, created_at
      FROM speller_attempt
      WHERE course_id = ? AND item_key = ?
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `)
    .all(courseId, itemKey, Math.max(1, Math.floor(limit))) as unknown as ItemAttemptRow[]
}

/** 读取单个词的聚合统计（不存在返回 null） */
export function getItemStat(courseId: string, itemKey: string): ItemStatRow | null {
  const db = getDb()
  const row = db
    .prepare("SELECT * FROM speller_item_stat WHERE course_id = ? AND item_key = ?")
    .get(courseId, itemKey)
  return (row as unknown as ItemStatRow) ?? null
}
