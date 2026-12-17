export const ALLOWED_IMAGE_MIMES = ["image/png", "image/jpeg", "image/webp"] as const
export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number]

export const ALLOWED_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"] as const
export const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB

export interface ImageUploadValidationResult {
  valid: boolean
  detectedMime?: AllowedImageMime
  errorCode?:
    | "UNSUPPORTED_EXTENSION"
    | "UNSUPPORTED_MIME"
    | "MAGIC_BYTES_MISMATCH"
    | "FILE_TOO_LARGE"
    | "EMPTY_FILE"
  messageVi?: string
}

function detectImageMagicBytes(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) return null

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png"
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg"
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp"
  }

  return null
}

/**
 * Validates blog & issue-report image uploads against real PNG/JPEG/WebP magic bytes (BR40, NFR16, AT22).
 * Explicitly blocks SVG, HTML, ZIP, and spoofed MIME headers.
 */
export function validateImageUpload(
  fileName: string,
  mimeType: string,
  bytes: Uint8Array,
  maxBytes: number = DEFAULT_MAX_IMAGE_BYTES,
): ImageUploadValidationResult {
  if (bytes.length === 0) {
    return {
      valid: false,
      errorCode: "EMPTY_FILE",
      messageVi: "Tệp ảnh rỗng không hợp lệ.",
    }
  }

  if (bytes.length > maxBytes) {
    return {
      valid: false,
      errorCode: "FILE_TOO_LARGE",
      messageVi: `Dung lượng ảnh vượt quá giới hạn ${(maxBytes / (1024 * 1024)).toFixed(0)} MB.`,
    }
  }

  const lowerName = fileName.trim().toLowerCase()
  const extMatch = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!extMatch) {
    return {
      valid: false,
      errorCode: "UNSUPPORTED_EXTENSION",
      messageVi:
        "Chỉ chấp nhận định dạng ảnh PNG, JPEG hoặc WebP. Định dạng SVG, HTML và ZIP bị chặn vì lý do bảo mật.",
    }
  }

  const normalizedMime = mimeType.trim().toLowerCase()
  if (!ALLOWED_IMAGE_MIMES.includes(normalizedMime as AllowedImageMime)) {
    return {
      valid: false,
      errorCode: "UNSUPPORTED_MIME",
      messageVi: `Kiểu MIME "${mimeType}" không nằm trong danh sách ảnh được phép (PNG/JPEG/WebP).`,
    }
  }

  const detected = detectImageMagicBytes(bytes)
  if (!detected) {
    return {
      valid: false,
      errorCode: "MAGIC_BYTES_MISMATCH",
      messageVi:
        "Nội dung thực của tệp không khớp chữ ký ảnh PNG/JPEG/WebP (nghi ngờ giả mạo phần mở rộng/MIME).",
    }
  }

  if (detected !== normalizedMime) {
    return {
      valid: false,
      errorCode: "MAGIC_BYTES_MISMATCH",
      messageVi: `Tệp khai báo ${normalizedMime} nhưng dữ liệu nhị phân là ${detected}.`,
    }
  }

  return { valid: true, detectedMime: detected }
}
