/**
 * 听写埋点：前后端共享的传输类型
 *
 * 纯类型文件（不含运行时代码），客户端与服务端都以 `import type` 引用，
 * 避免把 node:sqlite 之类的服务端依赖带进浏览器 bundle。
 */

/**
 * 结果来源：
 * - submit  正常提交（唯一参与正确率的来源）
 * - mastered / newword  ⌘M / ⌘N 自评
 * - skip    没提交就换词/退出（不算会，也不参与正确率）
 * - leave   看过答案后没提交就换词（计一次出题 + 一次看答案）
 */
export type AttemptSource = "submit" | "mastered" | "newword" | "skip" | "leave"

/** 一次答题的上报载荷 */
export interface AttemptInput {
  /** 一次练习会话 id（startGame 生成），用于还原整轮表现 */
  roundId: string
  /** 课程 id，如 zhenjing-unit-1 */
  courseId: string
  /** 题目键：单词原文或句子原文（trim 后） */
  itemKey: string
  /** 中文提示/释义快照（历史回看用，可为空） */
  itemLabel?: string | null
  /** 该题在本轮的第几次提交（1 起） */
  attemptNo: number
  /** 本次提交是否拼对 */
  correct: boolean
  /** 提交前是否按过「显示答案」 */
  hinted: boolean
  /** 该题耗时（毫秒） */
  elapsedMs?: number | null
  /** 结果来源，见 AttemptSource */
  source: AttemptSource
}

/** 一次「出题」的聚合结果（同一轮内的多次提交合并成一条） */
export interface ItemAppearance {
  roundId: string
  /** 这一次出题的结束时间（最后一次提交） */
  at: number
  /** 这一轮总共提交了几次（1 = 首答就对） */
  submits: number
  /** 最终是否写对 */
  correct: boolean
  /** 是否按过显示答案 */
  hinted: boolean
  /** 总用时（毫秒，最后一次提交的累计耗时） */
  elapsedMs: number | null
}

/** 单个词的历史响应 */
export interface ItemHistory {
  course: string
  item: string
  stat: {
    seen: number
    correct_first: number
    wrong_total: number
    hint_total: number
    seen_hinted: number
    /** 没提交就离开的次数（自评也算），不参与正确率 */
    skipped: number
    streak: number
    last_result: string | null
    last_at: number | null
    next_due_at: number | null
  } | null
  appearances: ItemAppearance[]
}

/**
 * 正确率：首答就对 ÷ 有效出题次数（剔除看过答案的那些出题）。
 * 分母为 0 时返回 null（还没有可用于判断的表现）。
 */
export function accuracyOf(stat: {
  correct_first: number
  seen: number
  seen_hinted?: number
}): number | null {
  const valid = Math.max(0, (stat.seen ?? 0) - (stat.seen_hinted ?? 0))
  if (valid <= 0) return null
  return Math.round((stat.correct_first / valid) * 100)
}
