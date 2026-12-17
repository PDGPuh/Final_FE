import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/**
 * Single canonical Tailwind class-merging helper for SP27SE068.
 * Never create duplicate cn() implementations elsewhere in the repository.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh"

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  "-": "⁻",
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
}

function toUnicodeSuperscript(exponent: number): string {
  return String(exponent)
    .split("")
    .map((ch) => SUPERSCRIPT_DIGITS[ch] ?? ch)
    .join("")
}

/**
 * Formats a finite SI measurement with fixed precision and unit suffix.
 * Guarded against NaN / Infinity (BR06 / NFR03).
 */
export function formatSI(
  value: number,
  unit: string,
  options: { decimals?: number; scientific?: boolean; locale?: string } = {},
): string {
  if (!Number.isFinite(value)) return `— ${unit}`.trim()
  const { decimals = 2, scientific = false, locale = "vi-VN" } = options
  if (scientific && value !== 0 && (Math.abs(value) < 0.1 || Math.abs(value) >= 1e5)) {
    let exp = Math.floor(Math.log10(Math.abs(value)))
    let mantissa = value / 10 ** exp
    const scale = 10 ** decimals
    if (Math.round(Math.abs(mantissa) * scale) >= 10 * scale) {
      mantissa /= 10
      exp += 1
    }
    const formattedMantissa = new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(mantissa)
    const notation = `${formattedMantissa} × 10${toUnicodeSuperscript(exp)}`
    return unit ? `${notation} ${unit}` : notation
  }
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
  return unit ? `${formatted} ${unit}` : formatted
}

/**
 * Formats an ISO timestamp or Date in Vietnamese format pinned to Asia/Ho_Chi_Minh (BR34 / AT17).
 */
export function formatVNDate(
  input: Date | string | number,
  options: { withTime?: boolean; timeZone?: string } = {},
): string {
  const date = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(date.getTime())) return "—"
  const { withTime = false, timeZone = DEFAULT_TIMEZONE } = options
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(date)
}

/**
 * Formats a server-offset relative Vietnamese timestamp (e.g., "5 phút trước", "còn 2 giờ").
 */
export function formatRelativeTime(
  target: Date | string | number,
  nowMs: number = Date.now(),
): string {
  const date = target instanceof Date ? target : new Date(target)
  if (Number.isNaN(date.getTime())) return "—"
  const diffSec = Math.round((date.getTime() - nowMs) / 1000)
  const absSec = Math.abs(diffSec)
  const rtf = new Intl.RelativeTimeFormat("vi", { numeric: "auto" })

  if (absSec < 60) return rtf.format(diffSec, "second")
  const diffMin = Math.round(diffSec / 60)
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, "minute")
  const diffHour = Math.round(diffMin / 60)
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, "hour")
  const diffDay = Math.round(diffHour / 24)
  if (Math.abs(diffDay) < 30) return rtf.format(diffDay, "day")
  return formatVNDate(date)
}
