import fs from "node:fs"
import path from "node:path"

const SRC_ROOT = path.resolve(process.cwd(), "src")

const EXTENSIONS = new Set([".ts", ".tsx", ".css"])

/**
 * Permanent SP27SE068 2C-3 Anti-AI-Slop CI Guardrails.
 * Any violation exits non-zero to keep the UI clean, sunlit, and handcrafted.
 */
const RULES = [
  {
    id: "NO_PURPLE_INDIGO_GRADIENT",
    description: "Ban default purple/indigo/violet/fuchsia AI-slop gradients.",
    regex: /\b(?:from|via|to)-(?:indigo|purple|violet|fuchsia)-\d{2,3}\b/g,
    scope: "all",
  },
  {
    id: "NO_RAW_PASTEL_CALLOUT_FILL",
    description:
      "Ban full-fill pastel-tinted backgrounds (bg-amber-50/emerald-50/blue-50/yellow-50/etc. & bg-domain-*-soft).",
    regex:
      /\bbg-(?:(?:amber|emerald|green|teal|blue|sky|cyan|yellow|orange|rose|red|pink|indigo|purple|violet)-(?:50|100)|domain-[a-z-]+-soft)\b/g,
    scope: "tsx",
  },
  {
    id: "NO_MANUAL_DARK_PREFIX",
    description: "Ban manual dark: Tailwind overrides inside components/features; use CSS variables.",
    regex: /\bdark:[a-z0-9-[\]/]+/g,
    scope: "tsx",
  },
  {
    id: "NO_SPACE_UTILITIES",
    description: "Ban space-x-* / space-y-* utilities (use flex/grid with gap-* per shadcn-ui-mastery).",
    regex: /\bspace-[xy]-(?:\d+|px|\[[^\]]+\])\b/g,
    scope: "tsx",
  },
  {
    id: "NO_DUPLICATE_W_H",
    description: "Ban equal w-N h-N pairs (use size-N instead).",
    regex: /\bw-(\d+|full|px)\s+h-\1\b/g,
    scope: "tsx",
  },
  {
    id: "NO_EMOJI_UI_ICONS",
    description: "Ban raw emojis as structural UI icons (use lucide-react with strokeWidth={1.75}).",
    regex: /[🚀✨💡🔥🧬⚡🧪🤖🏆📝🎯📊🔬]/gu,
    scope: "tsx",
  },
  {
    id: "NO_BRUTALIST_ROUNDED_NONE_INTERACTIVE",
    description: "Ban 0px brutalist rounded-none on interactive buttons/cards/inputs.",
    regex: /<(?:Button|Card|Input|button)\b[^>]*\brounded-none\b/g,
    scope: "tsx",
  },
  {
    id: "NO_PULSING_EYEBROW_PILL_ABOVE_H1",
    description: "Ban pulsing/pinging status-dot eyebrow pills above <h1> hero headlines.",
    regex: /animate-(?:pulse|ping)[\s\S]{0,280}<h1\b/g,
    scope: "tsx",
  },
  {
    id: "NO_BORDER_B_ON_PUBLIC_HEADER",
    description: "Ban full-width border-b divider bar on (public) layout <header>.",
    regex: /<header\b[^>]*\bborder-b\b/g,
    scope: "public-layout",
  },
  {
    id: "NO_BLOATED_ROUNDED_2XL_3XL",
    description: "Ban overly-bubbly rounded-2xl / rounded-3xl pillow containers (max rounded-xl on cards/panels).",
    regex: /\brounded-(?:2xl|3xl)\b/g,
    scope: "tsx",
  },
  {
    id: "NO_VERTICAL_LEFT_ACCENT_STRIPE",
    description: "Ban AI-slop thick vertical left accent stripes (border-l-2/border-l-4/w-[3px] rounded-r-full).",
    regex: /\b(?:border-l-[24]|w-\[3px\]|w-1\s+rounded-r)\b/g,
    scope: "tsx",
  },
  {
    id: "NO_PILL_IN_PILL_TRACK",
    description: "Ban capsule-inside-capsule rounded-full bg-muted tab tracks (use rounded-lg or standalone tabs).",
    regex: /rounded-full[^"\n]{0,80}bg-muted\s+p-/g,
    scope: "tsx",
  },
  {
    id: "NO_ARBITRARY_FONT_DISPLAY_CLASS",
    description: "Ban verbose font-[family-name:var(--font-display)] utility; use canonical font-display.",
    regex: /font-\[family-name:var\(--font-display\)\]/g,
    scope: "tsx",
  },
  {
    id: "NO_RAW_ENGLISH_STATUS_ENUM_IN_JSX",
    description:
      "Ban leaking raw uppercase English status/enum tokens (ACTIVE, IN_REVIEW, MASTERY, BLIND-PIN, CORRECT_EXPLANATION, etc.) directly in JSX text.",
    regex:
      />\s*(?:ACTIVE|INACTIVE|IN_REVIEW|PENDING_VALIDATION|NOT_ENROLLED|MASTERY|COMPLETION|GRADED_DRAFT|NEEDS_REVISION|BLIND-PIN|CORRECT_EXPLANATION|INCOMPLETE_REASONING|CURRENT_VOLTAGE_CONFUSION|CURRENT_RESISTANCE_CONFUSION|ORGANELLE_FUNCTION_CONFUSION|CELL_TYPE_CONFUSION)\s*</g,
    scope: "tsx",
  },
  {
    id: "NO_LEAKED_COURSE_CODE_IN_UI",
    description: "Ban raw SP27SE068 course code (case-insensitive) in user-facing UI titles, copy, or JSX.",
    regex: /sp27se068/gi,
    scope: "ui-tsx",
  },
  {
    id: "NO_UNSHIMMERED_BG_MUTED_SKELETON",
    description: "Ban static empty <div className='...h-N...bg-muted...' /> placeholders; use <Skeleton />.",
    regex: /<div\s+className="[^"]*\bh-(?:10|12|14|16|20|24|28|32|36|40|44|48|56|64|72|80)\b[^"]*\bbg-muted\b[^"]*"\s*\/>/g,
    scope: "tsx",
  },
  {
    id: "NO_TRANSITION_ALL_ON_STICKY",
    description: "Ban transition-all on sticky headers/rails (use specific transition-[...] properties to avoid layout jank).",
    regex: /className="[^"]*\bsticky\b[^"]*\btransition-all\b[^"]*"/g,
    scope: "tsx",
  },
]

const MAX_CARDS_PER_FILE = 6

function walk(dir) {
  const results = []
  if (!fs.existsSync(dir)) return results
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walk(full))
    } else if (EXTENSIONS.has(path.extname(entry.name))) {
      results.push(full)
    }
  }
  return results
}

function getLineNumber(content, index) {
  return content.slice(0, index).split(/\r?\n/).length
}

const files = walk(SRC_ROOT)
const violations = []

for (const file of files) {
  const rel = path.relative(process.cwd(), file).replace(/\\/g, "/")
  const ext = path.extname(file)
  const content = fs.readFileSync(file, "utf8")

  for (const rule of RULES) {
    if (rule.scope === "tsx" && ext !== ".tsx" && ext !== ".ts") continue
    if (
      rule.scope === "ui-tsx" &&
      (ext !== ".tsx" || rel.includes("dev-role-switcher"))
    ) {
      continue
    }
    if (rule.scope === "public-layout" && !rel.includes("src/app/(public)/")) continue

    rule.regex.lastIndex = 0
    let match
    while ((match = rule.regex.exec(content)) !== null) {
      violations.push({
        file: rel,
        line: getLineNumber(content, match.index),
        rule: rule.id,
        match: match[0].slice(0, 60),
        description: rule.description,
      })
    }
  }

  // File-level anti-card-wall check across feature/app TSX views
  if (ext === ".tsx" && (rel.startsWith("src/features/") || rel.startsWith("src/app/"))) {
    const cardTags = content.match(/<Card\b/g)
    if (cardTags && cardTags.length > MAX_CARDS_PER_FILE) {
      violations.push({
        file: rel,
        line: 1,
        rule: "NO_EXCESSIVE_CARD_WALL",
        match: `${cardTags.length} <Card> tags (max ${MAX_CARDS_PER_FILE})`,
        description:
          "Avoid SaaS <Card>-inside-<Card> walls; use open-air hairline dividers and warm matte #F5F3EC strips.",
      })
    }
  }
}

if (violations.length > 0) {
  console.error(`\n[check-anti-slop] FAILED with ${violations.length} violation(s):\n`)
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} [${v.rule}] "${v.match}" — ${v.description}`)
  }
  process.exit(1)
}

console.log(`[check-anti-slop] PASS — inspected ${files.length} file(s) across src/, 0 Anti-AI-Slop violations.`)
