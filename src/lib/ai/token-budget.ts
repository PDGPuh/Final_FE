export const PHOBERT_MAX_TOKENS = 256

/**
 * Counts whitespace-separated Vietnamese syllables/words in a response string.
 */
export function countVietnameseWords(text: string): number {
  const trimmed = text.trim()
  if (trimmed.length === 0) return 0
  return trimmed.split(/\s+/).filter(Boolean).length
}

/**
 * Canonical PhoBERT subword token budget estimator for Vietnamese science responses (MF05 / Ch. 7.3).
 * Shared between UI budget meter and API validation so client and server never drift.
 * Accounts for syllable/BPE expansion (~1.2x), standalone punctuation, and <s>/</s> boundaries.
 */
export function estimatePhoBertTokens(text: string): number {
  const trimmed = text.trim()
  if (trimmed.length === 0) return 0

  const words = trimmed.split(/\s+/).filter(Boolean)
  const punctuationMatches = trimmed.match(/[.,;:!?()[\]{}"'/%+\-=<>^]/g)
  const punctuationCount = punctuationMatches ? punctuationMatches.length : 0

  let subwordUnits = 0
  for (const word of words) {
    subwordUnits += word.length > 10 ? 2 : 1
  }

  return Math.ceil(subwordUnits * 1.2) + Math.ceil(punctuationCount * 0.5) + 2
}
