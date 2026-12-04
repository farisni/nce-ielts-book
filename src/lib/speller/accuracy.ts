/**
 * 正确率：首答就对 ÷ 有效出题次数（剔除看过答案的那些出题）
 *
 * 展示分级（配色与项目里既有的 emerald / amber / rose 保持一致）：
 * ≥ 80% 良好 · 50–79% 一般 · < 50% 偏弱
 *
 * 样本太少时（有效出题 < 2 次）不配色：1 次 100% 和 20 次 100%
 * 信息量完全不同，不能给同样的绿色大数字。
 */

export type AccuracyTone = "success" | "warning" | "danger" | "muted" | "plain"

/** 有效出题次数 = 出题次数 − 看过答案的出题次数（正确率的分母） */
export function validAppearances(stat: { seen: number; seen_hinted?: number }): number {
  return Math.max(0, (stat.seen ?? 0) - (stat.seen_hinted ?? 0))
}

/** 有效出题达到这个次数，正确率才参与配色 */
export const ACCURACY_MIN_SAMPLES = 2

export function accuracyTone(accuracy: number | null, valid?: number): AccuracyTone {
  if (accuracy === null || Number.isNaN(accuracy)) return "muted"
  // 样本不足：用深色数字（有数据但还不够下结论），区别于「—」的灰色
  if (valid !== undefined && valid < ACCURACY_MIN_SAMPLES) return "plain"
  if (accuracy >= 80) return "success"
  if (accuracy >= 50) return "warning"
  return "danger"
}

/** 文字色：直接拼在 className 里 */
export const ACCURACY_TEXT: Record<AccuracyTone, string> = {
  success: "text-emerald-500",
  warning: "text-amber-500",
  danger: "text-rose-500",
  muted: "text-muted-foreground",
  plain: "text-foreground/75",
}

/** 文字色 + 数值的便捷函数（valid 用于样本量门槛） */
export function accuracyTextClass(accuracy: number | null, valid?: number): string {
  return ACCURACY_TEXT[accuracyTone(accuracy, valid)]
}
