/**
 * 正确率的展示分级（配色与项目里既有的 emerald / amber / rose 保持一致）
 *
 * ≥ 80% 良好（success） · 50–79% 一般（warning） · < 50% 偏弱（error）
 * 没有可用数据时用 muted，不要把「没练过」画成红色。
 */

export type AccuracyTone = "success" | "warning" | "danger" | "muted"

export function accuracyTone(accuracy: number | null): AccuracyTone {
  if (accuracy === null || Number.isNaN(accuracy)) return "muted"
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
}

/** 文字色 + 数值的便捷函数 */
export function accuracyTextClass(accuracy: number | null): string {
  return ACCURACY_TEXT[accuracyTone(accuracy)]
}
