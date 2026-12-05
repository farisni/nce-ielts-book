"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { getGlobalVolume, setGlobalVolume } from "@/lib/speller/global-volume";
import { motion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Search, StarIcon, PlayIcon, BookOpenIcon, FileTextIcon, TableIcon, BracesIcon, PaletteIcon, CommandIcon, SquareDashedIcon, LanguagesIcon, PanelRight, Keyboard as KeyboardIcon, AudioLines as AudioLinesIcon, Volume2 } from "lucide-react";
import { ThemeToggle } from "@/components/motion/theme-toggle";
import { Slider } from "@/components/ui/slider";
import { MagneticButton } from "@/components/motion/button/magnetic";
import { allArticles, mergeArticleData } from "@/app/mock";
import { useReaderStore } from "@/stores/reader-store";
import { keywordCategories } from "@/app/mock/ielts-538-vocabulary";
import { vocabChapters } from "@/app/mock/ielts-vocabulary";
import {
  CommandDialog,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";

const NCE_NAV_GROUPS = [
  {
    label: "NCE2",
    items: [
      { label: "文章", description: "New Concept English 2", href: "/v2/nce2" },
      { label: "单词", description: "NCE2 vocabulary table", href: "/words/nce/nce2" },
    ],
  },
  {
    label: "NCE3",
    items: [
      { label: "文章", description: "New Concept English 3", href: "/v2/nce3" },
      { label: "单词", description: "NCE3 vocabulary table", href: "/words/nce/nce3" },
    ],
  },
  {
    label: "NCE4",
    items: [
      { label: "文章", description: "New Concept English 4", href: "/v2/nce4" },
      { label: "单词", description: "NCE4 vocabulary table", href: "/words/nce/nce4" },
    ],
  },
];

const IELTS_NAV_ITEMS = [
  { label: "IELTS 16 文章", description: "IELTS article reader", href: "/v2/ielts" },
  { label: "雅思词汇真经", description: "IELTS vocabulary chapters", href: "/words/ielts-all" },
  { label: "538 考点词", description: "IELTS keyword vocabulary", href: "/words/ielts-538" },
];

type WordSearchItem = {
  id: string;
  word: string;
  pos: string;
  meaning: string;
  source: string;
  href: string;
  keywords: string;
};

type PageSearchItem = {
  id: string;
  label: string;
  description: string;
  href: string;
  group: "Navigate" | "Demo";
  icon: ReactNode;
  keywords: string;
};

type ArticleSearchItem = {
  id: string;
  title: string;
  description: string;
  href: string;
  keywords: string;
};

const ARTICLE_LEVEL_ROUTES: Record<string, string> = {
  IELTS16: "/v2/ielts",
  NCE2: "/v2/nce2",
  NCE3: "/v2/nce3",
  NCE4: "/v2/nce4",
};

function toKeywords(value: string) {
  return value.toLowerCase();
}

function matchesKeywords(keywords: string, query: string) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  if (tokens.length === 0) {
    return false;
  }

  return tokens.every((token) => keywords.includes(token));
}

const pageSearchItems: PageSearchItem[] = [
  {
    id: "home",
    label: "首页",
    description: "Home / root atlas",
    href: "/",
    group: "Navigate",
    icon: <StarIcon className="text-muted-foreground" />,
    keywords: toKeywords("首页 home root atlas 词根 主页"),
  },
  {
    id: "phonics-training",
    label: "自然拼读 · 教学图表",
    description: "English Alphabetic Code · Training Illustrated 教学顺序表",
    href: "/phonics/training",
    group: "Navigate",
    icon: <BookOpenIcon className="text-muted-foreground" />,
    keywords: toKeywords("phonics 自然拼读 教学图表 training illustrated 元音 vowel 辅音 consonant alphabetic code"),
  },
  {
    id: "phonics",
    label: "自然拼读 · 音素代码表",
    description: "English Alphabetic Code · 发音拼读对照表",
    href: "/phonics",
    group: "Navigate",
    icon: <AudioLinesIcon className="text-muted-foreground" />,
    keywords: toKeywords("phonics 自然拼读 音素 phoneme 拼读 alphabetic code grapheme 发音 英语"),
  },
  {
    id: "speller",
    label: "Speller 听写",
    description: "听写打字练习 · 看中文，打英文",
    href: "/speller",
    group: "Navigate",
    icon: <KeyboardIcon className="text-muted-foreground" />,
    keywords: toKeywords("speller 听写 打字 拼写 practice dictation 句子 sentence 打字练习"),
  },
  {
    id: "spanish-alphabet",
    label: "西班牙语 · 字母表",
    description: "Spanish Alphabet · 西语字母听读表格",
    href: "/spanish/alphabet",
    group: "Navigate",
    icon: <LanguagesIcon className="text-muted-foreground" />,
    keywords: toKeywords("spanish 西班牙语 alphabet abecedario 字母表 ñ 发音 pronunciation"),
  },
  {
    id: "spanish-listen-repeat",
    label: "西班牙语 · 元音听读",
    description: "Spanish Vowel A · 卡片单词听读练习",
    href: "/spanish/listen-repeat",
    group: "Navigate",
    icon: <PlayIcon className="text-muted-foreground" />,
    keywords: toKeywords("spanish 西班牙语 vowel a 元音 listen repeat 听读 卡片 单词 pronunciation"),
  },
  {
    id: "spanish-sounds",
    label: "西班牙语 · 音节拼读",
    description: "西语字母表 · 音节拼读（字母×元音 + 双元音）",
    href: "/spanish/sounds",
    group: "Navigate",
    icon: <LanguagesIcon className="text-muted-foreground" />,
    keywords: toKeywords("spanish 西班牙语 音节拼读 consonant 辅音 发音 sounds b v w d t h j g gu ca qu ce 对照表 diptongo 双元音"),
  },
  {
    id: "spanish-ipa",
    label: "西班牙语 · IPA 音标",
    description: "Spanish IPA Chart · 音标发音表（元音/辅音/方言）",
    href: "/spanish/ipa",
    group: "Navigate",
    icon: <LanguagesIcon className="text-muted-foreground" />,
    keywords: toKeywords("spanish 西班牙语 ipa 音标 phonetic chart 元音 vowel 辅音 consonant 转录 transcription dialect 方言"),
  },
  {
    id: "spanish-cien-anos",
    label: "西班牙语 · 百年孤独开篇",
    description: "Cien años de soledad · 西语原文开篇 + 中译对照",
    href: "/spanish/cien-anos",
    group: "Navigate",
    icon: <BookOpenIcon className="text-muted-foreground" />,
    keywords: toKeywords("spanish 西班牙语 百年孤独 cien años soledad 马尔克斯 García Márquez 文学 literatura 原文 开篇"),
  },
  {
    id: "spanish-despacito",
    label: "西班牙语 · Despacito 歌词",
    description: "Despacito · 歌词语法分析（逐句成分拆分）",
    href: "/spanish/despacito",
    group: "Navigate",
    icon: <PlayIcon className="text-muted-foreground" />,
    keywords: toKeywords("spanish 西班牙语 Despacito 歌词 letra 语法 grammar 句子成分 拆分 Luis Fonsi Daddy Yankee"),
  },
  {
    id: "ielts",
    label: "IELTS 文章",
    description: "IELTS 16 article reader",
    href: "/v2/ielts",
    group: "Navigate",
    icon: <BookOpenIcon className="text-muted-foreground" />,
    keywords: toKeywords("ielts 雅思 文章 article reader 阅读"),
  },
  {
    id: "ted-demo",
    label: "TED · 学一门外语的秘密",
    description: "TED talk article reader",
    href: "/ted/ted-demo",
    group: "Demo",
    icon: <PlayIcon className="text-muted-foreground" />,
    keywords: toKeywords("ted 演讲 language 语言 学习 外语 lidia"),
  },
  {
    id: "demo-faris",
    label: "Faris · 测试页",
    description: "Faris demo test page",
    href: "/demo/faris",
    group: "Demo",
    icon: <SquareDashedIcon className="text-muted-foreground" />,
    keywords: toKeywords("faris demo test"),
  },

  {
    id: "demo-table",
    label: "Demo · Table",
    description: "Vocabulary table and virtual rows",
    href: "/demo/table",
    group: "Demo",
    icon: <TableIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo table 表格 vocabulary virtual rows 词汇"),
  },
  {
    id: "demo-select",
    label: "Demo · Select",
    description: "Select interaction demo",
    href: "/demo/select",
    group: "Demo",
    icon: <BracesIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo select 选择器 下拉 dropdown"),
  },
  {
    id: "demo-grammar",
    label: "Grammar 语法解析",
    description: "Grammar markdown rendering demo",
    href: "/demo/grammar",
    group: "Demo",
    icon: <PaletteIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo grammar 语法 解析 markdown mdx"),
  },
  {
    id: "demo-markdown",
    label: "Markdown 演示",
    description: "Markdown components demo",
    href: "/demo/markdown",
    group: "Demo",
    icon: <FileTextIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo markdown mdx 文档 演示"),
  },
  {
    id: "demo-grammar-core",
    label: "语法核心",
    description: "语法核心知识整理",
    href: "/demo/grammar-core",
    group: "Demo",
    icon: <BookOpenIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo grammar core 语法 核心 知识"),
  },
  {
    id: "demo-ui-showcase",
    label: "UI 展示",
    description: "Wheel Picker · Likes Counter · Flip Text 组件展示",
    href: "/demo/ui-showcase",
    group: "Demo",
    icon: <BracesIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo ui showcase wheel picker likes counter flip text"),
  },
  {
    id: "demo-button",
    label: "Demo · Button",
    description: "Button component demo",
    href: "/demo/button",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo button 按钮 component"),
  },
  {
    id: "demo-syntax",
    label: "Demo · Syntax",
    description: "Dependency syntax demo",
    href: "/demo/syntax",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo syntax 依存关系 dependency 句法"),
  },
  {
    id: "demo-macos-sidebar",
    label: "Demo · MacOS Sidebar",
    description: "Animated sidebar demo",
    href: "/demo/macos-sidebar",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo macos sidebar 侧边栏 animation motion"),
  },
  {
    id: "demo-bookshelf",
    label: "Demo · Bookshelf",
    description: "3D 书架：点击书脊抽出并翻开",
    href: "/demo/bookshelf",
    group: "Demo",
    icon: <BookOpenIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo bookshelf 书架 book 3d beui"),
  },
  {
    id: "demo-scroll-table",
    label: "Demo · Scroll Table",
    description: "ScrollArea with bidirectional overflow",
    href: "/demo/scroll-table",
    group: "Demo",
    icon: <TableIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo scroll table 滚动 表格 bidirectional overflow"),
  },
  {
    id: "demo-sidebar-resizable",
    label: "Demo · Sidebar Resizable",
    description: "Resizable panel sidebar",
    href: "/demo/sidebar-resizable",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo sidebar resizable panel draggable"),
  },
  {
    id: "demo-elevated",
    label: "Demo · Elevated",
    description: "Surface elevation and shadow system",
    href: "/demo/elevated",
    group: "Demo",
    icon: <BracesIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo elevated surface shadow 分层 阴影"),
  },
  {
    id: "demo-elevated-role",
    label: "Demo · Elevated Role",
    description: "Dialog role select with correct elevation",
    href: "/demo/elevated-role",
    group: "Demo",
    icon: <BracesIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo elevated role dialog shadow surface select"),
  },
  {
    id: "demo-scroll-reveal",
    label: "Demo · Scroll Reveal",
    description: "Scroll-triggered reveal animation",
    href: "/demo/scroll-reveal",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo scroll reveal animation motion framer"),
  },
  {
    id: "demo-sticky-scroll",
    label: "Demo · Sticky Scroll",
    description: "Sticky scroll reveal with cards",
    href: "/demo/sticky-scroll",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo sticky scroll reveal animation aceternity"),
  },
  {
    id: "demo-sortable",
    label: "Demo · Sortable",
    description: "Drag-and-drop sortable list",
    href: "/demo/sortable",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo sortable drag drop 拖拽 排序 list"),
  },
  {
    id: "demo-data-grid",
    label: "Demo · Data Grid",
    description: "Advanced data grid with sorting and pagination",
    href: "/demo/data-grid",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo data grid table sorting pagination tanstack"),
  },

  {
    id: "ng-demo",
    label: "NG · Reading Explorer",
    description: "National Geographic article reader",
    href: "/ng/ng-demo",
    group: "Demo",
    icon: <CommandIcon className="text-muted-foreground" />,
    keywords: toKeywords("ng national geographic reading explorer 国家地理"),
  },
  {
    id: "demo-panel-notes",
    label: "Demo · Panel Notes",
    description: "行间笔记面板排版与动画预览",
    href: "/demo/panel-notes",
    group: "Demo",
    icon: <BracesIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo panel notes 行间笔记 面板 排版 animation"),
  },

  {
    id: "demo-audio-word-highlight",
    label: "Demo · Audio Word Highlight",
    description: "Word-level audio transcript with spring animation",
    href: "/demo/audio-word-highlight",
    group: "Demo",
    icon: <PlayIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo audio word highlight transcript subtitle animation"),
  },
  {
    id: "demo-timeline",
    label: "Demo · Timeline Notes",
    description: "Reading notes timeline with stagger animation",
    href: "/demo/timeline",
    group: "Demo",
    icon: <BracesIcon className="text-muted-foreground" />,
    keywords: toKeywords("demo timeline notes reading annotation"),
  },
];

const articleSearchItems: ArticleSearchItem[] = Object.values(allArticles).map((article) => {
  const levelRoute = ARTICLE_LEVEL_ROUTES[article.level] ?? "/v2/ielts";
  const paragraphKeywords = mergeArticleData(article)
    .flatMap((paragraph) =>
      paragraph.map((sentence) =>
        `${sentence.text} ${sentence.translation ?? ""} ${(sentence.grammarNotes ?? [])
          .map((note) => `${note.label} ${note.description}`)
          .join(" ")}`,
      ),
    )
    .join(" ");
  const vocabularyKeywords = article.vocabulary
    .map((item) => `${item.word} ${item.pos} ${item.meaning} ${item.phonetic ?? ""}`)
    .join(" ");

  return {
    id: article.id,
    title: article.title,
    description: `${article.level} L${article.lesson}${article.titleCn ? ` · ${article.titleCn}` : ""}`,
    href: `${levelRoute}?article=${article.id}`,
    keywords: toKeywords(
      `${article.id} ${article.level} lesson ${article.lesson} l${article.lesson} ${article.title} ${article.titleCn ?? ""} ${paragraphKeywords} ${vocabularyKeywords}`,
    ),
  };
});

const wordSearchItems: WordSearchItem[] = [
  ...vocabChapters.flatMap((chapter, chapterIndex) =>
    chapter.groups.flatMap((group) =>
      group.map((item) => ({
        id: `ielts-all-${chapterIndex}-${item.id}`,
        word: item.word,
        pos: item.partOfSpeech,
        meaning: item.chinese,
        source: `雅思词汇真经 · ${chapter.title}`,
        href: "/words/ielts-all",
        keywords: `${item.word} ${item.partOfSpeech} ${item.chinese} ${item.example} ${chapter.title}`.toLowerCase(),
      })),
    ),
  ),
  ...keywordCategories.flatMap((category, categoryIndex) =>
    category.words.map((item, wordIndex) => ({
      id: `ielts-538-${categoryIndex}-${wordIndex}`,
      word: item.word,
      pos: item.pos,
      meaning: item.meaning,
      source: `538 考点词 · ${category.title}`,
      href: "/words/ielts-538",
      keywords: `${item.word} ${item.pos} ${item.meaning} ${item.synonyms} ${item.notes} ${category.title}`.toLowerCase(),
    })),
  ),
  ...Object.values(allArticles).flatMap((article) =>
    article.vocabulary.map((item, wordIndex) => {
      const levelRoute = ARTICLE_LEVEL_ROUTES[article.level] ?? "/v2/ielts";

      return {
        id: `article-${article.id}-${wordIndex}`,
        word: item.word,
        pos: item.pos,
        meaning: item.meaning,
        source: `${article.level} L${article.lesson} · ${article.title}`,
        href: `${levelRoute}?article=${article.id}`,
        keywords: `${item.word} ${item.pos} ${item.meaning} ${item.phonetic ?? ""} ${article.level} ${article.title} ${article.titleCn ?? ""}`.toLowerCase(),
      };
    }),
  ),
];

export default function TopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const isPanelOpen = useReaderStore((s) => s.isPanelOpen);
  const togglePanel = useReaderStore((s) => s.togglePanel);
  const isReaderPage = true;
  const { scrollY } = useScroll();
  const shadowOpacity = useTransform(scrollY, [0, 40], [0, 0.05]);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [volume, setVolumeState] = useState<number | null>(null);
  const volumeValue = volume ?? getGlobalVolume();
  const trimmedSearchQuery = searchQuery.trim();
  const hasSearchQuery = trimmedSearchQuery.length > 0;
  const pageResults = useMemo(() => {
    if (!hasSearchQuery) {
      return [];
    }

    return pageSearchItems
      .filter((item) => matchesKeywords(item.keywords, trimmedSearchQuery))
      .slice(0, 8);
  }, [hasSearchQuery, trimmedSearchQuery]);
  const articleResults = useMemo(() => {
    if (!hasSearchQuery) {
      return [];
    }

    return articleSearchItems
      .filter((item) => matchesKeywords(item.keywords, trimmedSearchQuery))
      .slice(0, 8);
  }, [hasSearchQuery, trimmedSearchQuery]);
  const wordResults = useMemo(() => {
    const query = trimmedSearchQuery.toLowerCase();

    if (query.length < 2) {
      return [];
    }

    return wordSearchItems
      .filter((item) => item.keywords.includes(query))
      .slice(0, 12);
  }, [trimmedSearchQuery]);
  const hasSearchResults = pageResults.length > 0 || articleResults.length > 0 || wordResults.length > 0;
  const navigateItems = pageSearchItems.filter((item) => item.group === "Navigate");
  const demoItems = pageSearchItems.filter((item) => item.group === "Demo");

  const navigateTo = (href: string) => {
    setCmdOpen(false);
    setSearchQuery("");
    router.push(href);
  };

  // 同步外部音量变化（其他页面修改时滑块跟随）
  useEffect(() => {
    const onChange = (e: Event) => setVolumeState((e as CustomEvent<number>).detail);
    window.addEventListener("nce-volume-change", onChange);
    return () => window.removeEventListener("nce-volume-change", onChange);
  }, []);

  const boxShadow = useTransform(
    shadowOpacity,
    (v) => `0 1px 10px rgba(0,0,0,${v})`
  );

  return (
    <motion.header
      style={{ boxShadow }}
      className="sticky top-0 z-50 h-14 border-b border-border bg-background"
    >
      <div className="flex h-full w-full items-center justify-between">
        <div className="flex items-center gap-6 pl-3">
          <NavigationMenu style={{ fontFamily: '"PingFang SC", "Source Han Sans SC", "Noto Sans SC", sans-serif' }}>
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<Link href="/" />}
                  className={navigationMenuTriggerStyle({ className: "py-0 leading-none font-semibold text-sm" })}
                >
                  首页
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuTrigger>NCE</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <div className="grid w-[420px] grid-cols-3 gap-2">
                    {NCE_NAV_GROUPS.map((group) => (
                      <div key={group.label} className="flex flex-col gap-1">
                        <div className="px-3 py-1 text-xs font-medium text-muted-foreground">
                          {group.label}
                        </div>
                        <ul className="flex list-none flex-col gap-1 p-0">
                          {group.items.map((item) => (
                            <li key={item.href}>
                              <NavigationMenuLink render={<Link href={item.href} />}>
                                <div className="font-medium text-foreground px-1">{item.label}</div>
                              </NavigationMenuLink>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<Link href="/speller" />}
                  className={navigationMenuTriggerStyle({ className: "py-0 leading-none font-semibold text-sm" })}
                >
                  Speller
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuTrigger>自然拼读</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-56 list-none grid-cols-1 gap-1 p-0">
                    <li>
                      <NavigationMenuLink render={<Link href="/phonics" />}>
                        <div className="font-medium text-foreground px-1">音素代码表</div>
                      </NavigationMenuLink>
                    </li>
                    <li>
                      <NavigationMenuLink render={<Link href="/phonics/training" />}>
                        <div className="font-medium text-foreground px-1">教学图表 · Training</div>
                      </NavigationMenuLink>
                    </li>
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuTrigger>西班牙语</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-56 list-none grid-cols-1 gap-1 p-0">
                    <li>
                      <NavigationMenuLink render={<Link href="/spanish/alphabet" />}>
                        <div className="font-medium text-foreground px-1">字母表 · Alphabet</div>
                      </NavigationMenuLink>
                    </li>
                    <li>
                      <NavigationMenuLink render={<Link href="/spanish/listen-repeat" />}>
                        <div className="font-medium text-foreground px-1">元音听读 · Listen & Repeat</div>
                      </NavigationMenuLink>
                    </li>
                    <li>
                      <NavigationMenuLink render={<Link href="/spanish/sounds" />}>
                        <div className="font-medium text-foreground px-1">音节拼读 · Sílabas</div>
                      </NavigationMenuLink>
                    </li>
                    <li>
                      <NavigationMenuLink render={<Link href="/spanish/ipa" />}>
                        <div className="font-medium text-foreground px-1">IPA 音标 · Chart</div>
                      </NavigationMenuLink>
                    </li>
                    <li>
                      <NavigationMenuLink render={<Link href="/spanish/cien-anos" />}>
                        <div className="font-medium text-foreground px-1">百年孤独开篇 · García Márquez</div>
                      </NavigationMenuLink>
                    </li>
                    <li>
                      <NavigationMenuLink render={<Link href="/spanish/despacito" />}>
                        <div className="font-medium text-foreground px-1">Despacito 歌词 · Letra</div>
                      </NavigationMenuLink>
                    </li>
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuTrigger>IELTS</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-72 list-none grid-cols-1 gap-1 p-0">
                    {IELTS_NAV_ITEMS.map((item) => (
                      <li key={item.href}>
                        <NavigationMenuLink render={<Link href={item.href} />}>
                          <div className="font-medium text-foreground px-1">{item.label}</div>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuTrigger>Demo</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-72 list-none grid-cols-1 gap-1 p-0">
                    {pageSearchItems.filter((item) => item.group === "Demo").map((item) => (
                      <li key={item.href}>
                        <NavigationMenuLink render={<Link href={item.href} />}>
                          <div className="font-medium text-foreground px-1">{item.label}</div>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        {/* 右侧——搜索 + 深浅色切换 */}
        <div className="flex items-center gap-3 rounded-md py-1">
          <MagneticButton
            variant="secondary"
            size="sm"
            strength={0.15}
            onClick={() => setCmdOpen(true)}
            className="gap-2 bg-[#eeeeee] dark:bg-zinc-800 h-9 px-4"
          >
            <Search className="size-3.5" />
            <span>Search...</span>
            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
              <CommandIcon className="size-2.5" />K
            </kbd>
          </MagneticButton>

          <div className="flex items-center justify-center rounded-md px-2.5 py-1.5">
            <ThemeToggle
              variant="rectangle"
              start="bottom-up"
              className="size-[18px]"
              iconClassName="size-[18px]"
            />
          </div>

          {/* 全站声音大小滑块（shadcn Slider） */}
          <div
            className="group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/60"
            title={`声音大小 ${Math.round(volumeValue * 100)}%`}
          >
            <Volume2 className="size-4 shrink-0 text-muted-foreground/70 group-hover:text-muted-foreground" />
            <Slider
              className="w-16"
              min={0}
              max={1}
              step={0.05}
              value={[volumeValue]}
              onValueChange={([v]) => {
                if (v === undefined) return;
                setVolumeState(v);
                setGlobalVolume(v);
              }}
            />
          </div>

          {isReaderPage && (
            <button
              onClick={() => {
                togglePanel();
              }}
              title={isPanelOpen ? "收起笔记面板" : "展开笔记面板"}
              className="flex items-center justify-center size-9 rounded-md transition-colors hover:bg-muted"
            >
              <PanelRight className={`size-4 transition-colors ${isPanelOpen ? "text-foreground" : "text-muted-foreground/50"}`} />
            </button>
          )}
        </div>
      </div>

      <CommandDialog open={cmdOpen} onOpenChange={(open) => { setCmdOpen(open); if (!open) setSearchQuery(""); }}>
        <Command shouldFilter={false} className="**:data-[selected=true]:bg-muted **:data-selected:bg-transparent">
          <CommandInput
            value={searchQuery}
            onValueChange={setSearchQuery}
            placeholder="Search pages or words..."
          />
          <CommandList className="max-h-[420px]">
            {hasSearchQuery && !hasSearchResults ? <CommandEmpty>No results found.</CommandEmpty> : null}
            {pageResults.length > 0 && (
              <>
                <CommandGroup heading="Pages">
                  {pageResults.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={item.label}
                      onSelect={() => navigateTo(item.href)}
                      className="items-start py-2"
                    >
                      {item.icon}
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="truncate font-medium text-foreground">{item.label}</span>
                        <span className="line-clamp-1 text-xs text-muted-foreground">{item.description}</span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandSeparator />
              </>
            )}
            {articleResults.length > 0 && (
              <>
                <CommandGroup heading="Articles">
                  {articleResults.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={item.title}
                      onSelect={() => navigateTo(item.href)}
                      className="items-start py-2"
                    >
                      <BookOpenIcon className="mt-0.5 text-muted-foreground" />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="truncate font-medium text-foreground">{item.title}</span>
                        <span className="line-clamp-1 text-xs text-muted-foreground">{item.description}</span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandSeparator />
              </>
            )}
            {wordResults.length > 0 && (
              <>
                <CommandGroup heading="Words">
                  {wordResults.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={`${item.word}-${item.source}`}
                      onSelect={() => navigateTo(item.href)}
                      className="items-start py-2"
                    >
                      <LanguagesIcon className="mt-0.5 text-muted-foreground" />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex min-w-0 items-baseline gap-2">
                          <span className="truncate font-medium text-foreground">{item.word}</span>
                          {item.pos ? <span className="shrink-0 text-xs text-muted-foreground">{item.pos}</span> : null}
                        </div>
                        <div className="line-clamp-1 text-xs text-muted-foreground">{item.meaning}</div>
                        <div className="truncate text-[11px] text-muted-foreground/70">{item.source}</div>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandSeparator />
              </>
            )}
            {!hasSearchQuery && (
              <>
                <CommandGroup heading="Navigate">
                  {navigateItems.map((item) => (
                    <CommandItem key={item.id} onSelect={() => navigateTo(item.href)}>
                      {item.icon}
                      <span>{item.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandSeparator />
                <CommandGroup heading="Demo">
                  {demoItems.map((item) => (
                    <CommandItem key={item.id} onSelect={() => navigateTo(item.href)}>
                      {item.icon}
                      <span>{item.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </motion.header>
  );
}
