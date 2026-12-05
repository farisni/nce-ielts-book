"use client"

import { useState } from "react"
import { Bookshelf, type BookshelfBook } from "@/components/motion/bookshelf"

/**
 * Demo · 书架（@beui/bookshelf）
 * 点击书脊抽出并 3D 翻开，方向键浏览，Esc 收回。
 */

const BOOKS: BookshelfBook[] = [
  { id: "nce3", title: "新概念 3", author: "NCE", color: "#4b5b7a", thickness: 46 },
  { id: "ielts19", title: "剑桥雅思 19", author: "IELTS", color: "#5c7a5e", thickness: 38 },
  { id: "zhenjing", title: "词汇真经", author: "Whale", color: "#7a5c6a", thickness: 44 },
  { id: "lexicon807", title: "807 词汇", author: "Lexicon", color: "#8a6a4a", thickness: 36 },
  { id: "wang-listening", title: "雅思王听力", author: "Whale", color: "#5f6b6d", thickness: 42 },
  { id: "phonics", title: "自然拼读", author: "Phonics", color: "#6d5f7a", thickness: 34 },
  { id: "spanish", title: "西语会话", author: "Español", color: "#8a7a4e", thickness: 32 },
  { id: "ielts538", title: "雅思 538", author: "Words", color: "#7a6a5c", thickness: 36 },
]

export default function DemoBookshelfPage() {
  const [open, setOpen] = useState<string | null>(null)
  const current = BOOKS.find((b) => b.id === open)

  return (
    <main className="mx-auto w-full max-w-3xl px-8 py-12">
      <h1 className="mb-1 text-xl font-semibold">🧪 书架 Bookshelf</h1>
      <p className="mb-8 text-sm text-muted-foreground">
        @beui/bookshelf · 点击书脊抽出并翻开，← → 浏览，Esc 收回
      </p>

      <div className="rounded-xl border border-border bg-card p-6">
        <Bookshelf
          books={BOOKS}
          value={open}
          onValueChange={setOpen}
          height={300}
          gap={4}
          openGap={18}
        />
      </div>

      <p className="mt-6 text-sm text-muted-foreground">
        {current
          ? `已选中：${current.title}${current.author ? ` · ${current.author}` : ""}`
          : "未选中任何书"}
      </p>
    </main>
  )
}
