/**
 * 听写埋点：前后端共享的传输类型
 *
 * 纯类型文件（不含运行时代码），客户端与服务端都以 `import type` 引用，
 * 避免把 node:sqlite 之类的服务端依赖带进浏览器 bundle。
 */

/** 结果来源：submit = 正常提交；mastered / newword 是 ⌘M / ⌘N 自评 */
export type AttemptSource = "submit" | "mastered" | "newword"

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
