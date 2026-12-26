/**
 * Shared Document & Object Storage Security Policy (SMP 12 — Phase 16).
 * Pure module safe for both frontend preview validation and backend/Vercel enforcement.
 */

export type DocumentCategory =
  | "property_image"
  | "room_image"
  | "contract_document"
  | "identity_document"
  | "receipt"
  | "invoice"
  | "maintenance_image"
  | "asset_document";

export interface UploadPolicyResult {
  ok: boolean;
  code?: string;
  error?: string;
  visibility?: "PUBLIC_CDN" | "PRIVATE_SIGNED";
  sanitizedPath?: string;
  signedUrlTtlSeconds?: number;
  malwareScanRequired?: boolean;
}

const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOC_MIMES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

const CATEGORY_RULES: Record<
  DocumentCategory,
  { visibility: "PUBLIC_CDN" | "PRIVATE_SIGNED"; maxBytes: number; mimes: Set<string>; ttlSeconds: number; scan: boolean }
> = {
  property_image: { visibility: "PUBLIC_CDN", maxBytes: 8 * 1024 * 1024, mimes: IMAGE_MIMES, ttlSeconds: 0, scan: false },
  room_image: { visibility: "PUBLIC_CDN", maxBytes: 8 * 1024 * 1024, mimes: IMAGE_MIMES, ttlSeconds: 0, scan: false },
  maintenance_image: { visibility: "PRIVATE_SIGNED", maxBytes: 10 * 1024 * 1024, mimes: IMAGE_MIMES, ttlSeconds: 900, scan: true },
  receipt: { visibility: "PRIVATE_SIGNED", maxBytes: 10 * 1024 * 1024, mimes: DOC_MIMES, ttlSeconds: 600, scan: true },
  invoice: { visibility: "PRIVATE_SIGNED", maxBytes: 10 * 1024 * 1024, mimes: DOC_MIMES, ttlSeconds: 600, scan: true },
  contract_document: { visibility: "PRIVATE_SIGNED", maxBytes: 20 * 1024 * 1024, mimes: DOC_MIMES, ttlSeconds: 300, scan: true },
  identity_document: { visibility: "PRIVATE_SIGNED", maxBytes: 10 * 1024 * 1024, mimes: DOC_MIMES, ttlSeconds: 180, scan: true },
  asset_document: { visibility: "PRIVATE_SIGNED", maxBytes: 15 * 1024 * 1024, mimes: DOC_MIMES, ttlSeconds: 600, scan: true },
};

export function sanitizeFileName(raw: string): string | null {
  const trimmed = String(raw || "").trim();
  if (!trimmed || trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("\\") || trimmed.includes("\0")) {
    return null;
  }
  const safe = trimmed.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
  if (!safe || safe.startsWith(".") || safe.length > 120) return null;
  return safe;
}

export function validateUploadRequest(input: {
  organizationId: string;
  category: DocumentCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): UploadPolicyResult {
  const rule = CATEGORY_RULES[input.category];
  if (!rule) {
    return { ok: false, code: "INVALID_CATEGORY", error: "Loại tài liệu không được hỗ trợ." };
  }
  if (!/^[a-zA-Z0-9_-]{2,80}$/.test(input.organizationId)) {
    return { ok: false, code: "INVALID_ORG", error: "Mã tổ chức không hợp lệ." };
  }
  const safeName = sanitizeFileName(input.fileName);
  if (!safeName) {
    return { ok: false, code: "INVALID_FILENAME", error: "Tên tệp không an toàn hoặc chứa ký tự điều hướng đường dẫn." };
  }
  const lowerMime = input.mimeType.trim().toLowerCase();
  if (!rule.mimes.has(lowerMime)) {
    return { ok: false, code: "DISALLOWED_MIME", error: `Định dạng tệp không được phép (${lowerMime}).` };
  }
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > rule.maxBytes) {
    return { ok: false, code: "FILE_TOO_LARGE", error: `Kích thước tệp vượt giới hạn cho phép (${Math.round(rule.maxBytes / (1024 * 1024))} MB).` };
  }
  return {
    ok: true,
    visibility: rule.visibility,
    sanitizedPath: `${input.organizationId}/${input.category}/${safeName}`,
    signedUrlTtlSeconds: rule.ttlSeconds,
    malwareScanRequired: rule.scan,
  };
}
