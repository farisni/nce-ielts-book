"use client"

import { useEffect, useState } from "react"
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  ChartContainer,
  ChartStyle,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { getItemHistory } from "@/lib/speller/stats"
import { accuracyOf, type ItemAppearance, type ItemHistory } from "@/lib/speller/attempt-types"
import { accuracyTextClass, validAppearances } from "@/lib/speller/accuracy"
import { cn } from "@/lib/utils"

/**
 * 单词历史面板（练习页）
 *
 * 图表编码：每次「出题」一根柱，柱高 = 这一轮提交了几次才写对。
 * 1 = 首答就对，越高越费劲 —— 柱子变矮就是变熟。
 * 颜色区分：首答对 / 纠正后对 / 看答案 / 未写对。
 *
 * 只读数据，不改任何练习状态；打开时才请求，60s 内同词复用缓存。
 */

interface WordHistoryPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseId: string
  /** 词/句原文（与埋点的 item_key 一致） */
  item: string
  /** 中文释义 */
  label?: string
  /** 音标 */
  phonetic?: string
}

type Tone = "first" | "corrected" | "hinted" | "wrong"

const chartConfig = {
  submits: { label: "提交次数" },
  first: {
    label: "首答对",
    theme: { light: "oklch(0.72 0.13 160)", dark: "oklch(0.72 0.13 160)" },
  },
  corrected: {
    label: "纠正后对",
    theme: { light: "oklch(0.82 0.12 80)", dark: "oklch(0.80 0.12 80)" },
  },
  hinted: {
    label: "看答案",
    theme: { light: "oklch(0.82 0.01 260)", dark: "oklch(0.45 0.01 260)" },
  },
  wrong: {
    label: "未写对",
    theme: { light: "oklch(0.72 0.15 20)", dark: "oklch(0.66 0.16 20)" },
  },
} satisfies ChartConfig

function toneOf(a: ItemAppearance): Tone {
  if (a.hinted) return "hinted"
  if (!a.correct) return "wrong"
  return a.submits <= 1 ? "first" : "corrected"
}

function formatDay(ts: number): string {
  return new Date(ts).toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" })
}

function formatTime(ms: number | null): string {
  if (!ms || ms <= 0) return "—"
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

function formatDue(due: number | null): string {
  if (due === null) return "已掌握 · 已移出复习队列"
  const diff = due - Date.now()
  if (diff <= 0) return "已到期 · 建议现在复习"
  const days = Math.ceil(diff / 86400000)
  if (days <= 1) return "明天复习"
  return `${days} 天后复习`
}

export default function WordHistoryPanel({
  open,
  onOpenChange,
  courseId,
  item,
  label,
  phonetic,
}: WordHistoryPanelProps) {
  // 用「当前词 key + 结果」一起存，避免在 effect 里同步 setState（也避免旧词数据短暂串台）
  const cacheKey = `${courseId}::${item}`
  const [state, setState] = useState<{ key: string; data: ItemHistory | null } | null>(null)

  useEffect(() => {
    if (!open || !courseId || !item) return
    let cancelled = false
    getItemHistory(courseId, item).then((res) => {
      if (!cancelled) setState({ key: cacheKey, data: res })
    })
    return () => {
      cancelled = true
    }
  }, [open, courseId, item, cacheKey])

  const data = state?.key === cacheKey ? state.data : null
  const loading = open && state?.key !== cacheKey

  const appearances = data?.appearances ?? []
  const points = appearances.map((a, i) => ({
    idx: i + 1,
    submits: a.submits,
    tone: toneOf(a),
    at: a.at,
    elapsedMs: a.elapsedMs,
  }))
  const stat = data?.stat ?? null
  const valid = stat ? validAppearances({ seen: stat.seen, seen_hinted: stat.seen_hinted }) : 0
  const accuracy = stat
    ? accuracyOf({
        correct_first: stat.correct_first,
        seen: stat.seen,
        seen_hinted: stat.seen_hinted,
      })
    : null
  const recent = [...appearances].reverse().slice(0, 5)

  return (
    <Sheet open={open} onOpenChange={onOpenChange} modal={false}>
      <SheetContent side="right" className="w-full max-w-md gap-0 p-0">
        <SheetHeader className="border-b border-border px-5 py-4">
          {/* 左边单词信息，右边正确率大数字：两栏垂直居中；pr 让出关闭按钮的位置 */}
          <div className="flex items-center justify-between gap-4 pr-7">
            {/* relative top-1：整体下移 4px，不影响布局高度（不撑大自身） */}
            <div className="relative top-1 min-w-0">
              <SheetTitle className="text-3xl font-semibold leading-tight tracking-tight break-words text-violet-500">
                {item}
              </SheetTitle>
              <SheetDescription className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {phonetic && (
                  <span className="tabular-nums">/{phonetic.replace(/^\/|\/$/g, "")}/</span>
                )}
                {label && <span>{label}</span>}
              </SheetDescription>
            </div>
            {stat && (
              <div className="flex shrink-0 flex-col items-start gap-1">
                <span className="text-xs text-muted-foreground">正确率</span>
                <span
                  className={cn(
                    "text-5xl font-bold leading-none tabular-nums tracking-tight",
                    accuracyTextClass(accuracy, valid),
                  )}
                  title={
                    `首答对 ${stat.correct_first} 次 ÷ 有效出题 ${valid} 次（共 ${stat.seen} 次出题${stat.seen_hinted > 0 ? `，剔除看答案 ${stat.seen_hinted} 次` : ""}）`
                  }
                >
                  {accuracy ?? "—"}
                  {accuracy !== null && <span className="ml-1 text-2xl font-semibold">%</span>}
                </span>
              </div>
            )}
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-6" data-chart="word-history">
          {/* 图例与明细里的色块在图表容器之外，需要在这里注入同一套 --color-* 变量 */}
          <ChartStyle id="word-history" config={chartConfig} />
          {loading && !data ? (
            <p className="text-sm text-muted-foreground">读取中…</p>
          ) : !stat || appearances.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-muted-foreground">这个词还没有听写记录</p>
              <p className="mt-1 text-xs text-muted-foreground/60">答一次就会出现在这里</p>
            </div>
          ) : (
            <div className="flex flex-col gap-7">
              {/* 正确率已移到顶部；这里只保留次数明细（紧凑成一组，间距 12px） */}
              <div className="flex flex-col gap-3">
                <div className="text-center text-xs text-muted-foreground/70">
                  {stat.seen} 次出题 · 一次写对 {stat.correct_first} 次
                  {stat.seen_hinted > 0 ? ` · 看答案 ${stat.seen_hinted}/${stat.seen}` : ""}
                  {stat.skipped > 0 ? ` · 跳过 ${stat.skipped} 次` : ""}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-2xl font-semibold tabular-nums text-foreground">
                      {stat.wrong_total}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">累计拼错</div>
                  </div>
                  <div>
                    <div className="text-2xl font-semibold tabular-nums text-foreground">
                      {stat.hint_total}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">看答案次数</div>
                  </div>
                  <div>
                    <div className="text-2xl font-semibold tabular-nums text-foreground">
                      {stat.streak}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">连续写对</div>
                  </div>
                </div>
              </div>

              {/* 主图表：柱高 = 这一轮提交了几次 */}
              <div>
                <p className="mb-2 text-xs text-muted-foreground">每次出题提交了几次</p>
                <ChartContainer config={chartConfig} className="aspect-auto h-40 w-full">
                  <BarChart data={points} margin={{ top: 6, right: 2, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <YAxis
                      width={22}
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 10 }}
                    />
                    <XAxis dataKey="idx" hide />
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          indicator="line"
                          labelFormatter={(_, payload) => {
                            const p = payload?.[0]?.payload as (typeof points)[number] | undefined
                            return p ? formatDay(p.at) : ""
                          }}
                          formatter={(value, _name, entry) => {
                            const p = entry?.payload as (typeof points)[number] | undefined
                            const tone = p?.tone ?? "first"
                            return [
                              `${value} 次 · ${formatTime(p?.elapsedMs ?? null)}`,
                              chartConfig[tone].label,
                            ]
                          }}
                        />
                      }
                    />
                    <Bar dataKey="submits" radius={[3, 3, 0, 0]} maxBarSize={28}>
                      {points.map((p) => (
                        <Cell key={p.idx} fill={`var(--color-${p.tone})`} />
                      ))}
                    </Bar>
                  </BarChart>
                </ChartContainer>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground/70">
                  {(["first", "corrected", "hinted", "wrong"] as Tone[]).map((tone) => (
                    <span key={tone} className="flex items-center gap-1.5">
                      <span
                        className="size-2 rounded-[2px]"
                        style={{ backgroundColor: `var(--color-${tone})` }}
                      />
                      {chartConfig[tone].label}
                    </span>
                  ))}
                </div>
              </div>

              {/* 最近几次明细 */}
              <div>
                <p className="mb-2 text-xs text-muted-foreground">最近记录</p>
                <ul className="divide-y divide-border/60">
                  {recent.map((a) => (
                    <li
                      key={`${a.roundId}-${a.at}`}
                      className="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span className="tabular-nums text-muted-foreground">
                        {formatDay(a.at)}{" "}
                        {new Date(a.at).toLocaleTimeString("zh-CN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span
                          className="size-2 rounded-[2px]"
                          style={{ backgroundColor: `var(--color-${toneOf(a)})` }}
                        />
                        <span className="text-foreground">{chartConfig[toneOf(a)].label}</span>
                        <span className="tabular-nums text-muted-foreground/70">
                          {a.submits > 1 ? `${a.submits} 次提交 · ` : ""}
                          {formatTime(a.elapsedMs)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* 复习状态 */}
              <div className="border-t border-border/60 pt-4 text-xs text-muted-foreground">
                <span>{formatDue(stat.next_due_at)}</span>
                {stat.streak > 0 && <span className="ml-2">· 连续首答对 {stat.streak} 次</span>}
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
