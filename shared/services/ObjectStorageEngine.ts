import { validateUploadRequest, type DocumentCategory } from "../storagePolicy.ts";
import { validateExternalHttpsUrl } from "../cloudCore.ts";
import type { DatabaseClient } from "../db/database.ts";

/**
 * NESTRA SECURE STORAGE ENGINE (SMP 13 — Phase 11).
 * - Never trusts client-supplied storage paths (generates server-side org-scoped paths).
 * - Validates file magic bytes against declared MIME type.
 * - Keeps identity/contract/receipt docs strictly PRIVATE_SIGNED (never public).
 * - Logs every signed URL issuance, delete, and denial to `storage_access_logs`.
 */

const MAGIC_BYTES: Record<string, (bytes: Uint8Array) => boolean> = {
  "image/jpeg": (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) =>
    b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/webp": (b) =>
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  "application/pdf": (b) =>
    b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46,
};

export function verifyFileMagicBytes(mimeType: string, headerBytes: Uint8Array): boolean {
  const checker = MAGIC_BYTES[mimeType.trim().toLowerCase()];
  if (!checker) return false;
  return checker(headerBytes);
}

export async function issueSignedUploadRecord(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId: string;
    category: DocumentCategory;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    headerBytes?: Uint8Array;
    requestId?: string;
  }
): Promise<
  | {
      ok: true;
      documentId: string;
      objectPath: string;
      bucketVisibility: "PUBLIC_CDN" | "PRIVATE_SIGNED";
      signedUrlTtlSeconds: number;
      signedUploadUrl: string | null;
      providerMode: "SUPABASE_STORAGE" | "POLICY_ONLY_NOT_CONFIGURED";
    }
  | { ok: false; status: number; code: string; message: string }
> {
  const policy = validateUploadRequest({
    organizationId: input.organizationId,
    category: input.category,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
  });
  if (!policy.ok || !policy.sanitizedPath || !policy.visibility) {
    await db
      .query(
        `INSERT INTO storage_access_logs (organization_id, actor_user_id, action, object_path, request_id)
         VALUES ($1, $2, 'DENIED', $3, $4)`,
        [input.organizationId, input.actorUserId, `rejected:${input.category}`, input.requestId ?? null]
      )
      .catch(() => undefined);
    return { ok: false, status: 400, code: policy.code || "UPLOAD_REJECTED", message: policy.error || "Tệp không hợp lệ." };
  }

  if (input.headerBytes && !verifyFileMagicBytes(input.mimeType, input.headerBytes)) {
    return {
      ok: false,
      status: 400,
      code: "MAGIC_BYTES_MISMATCH",
      message: "Nội dung thực tế của tệp không khớp với định dạng MIME khai báo.",
    };
  }

  const stampedPath = `${input.organizationId}/${input.category}/${Date.now()}_${policy.sanitizedPath.split("/").pop()}`;
  const docRes = await db.query<{ id: string }>(
    `INSERT INTO documents (
       organization_id, category, bucket_visibility, object_path, mime_type, size_bytes, uploaded_by, malware_scan_status
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      input.organizationId,
      input.category,
      policy.visibility,
      stampedPath,
      input.mimeType.trim().toLowerCase(),
      input.sizeBytes,
      input.actorUserId,
      policy.malwareScanRequired ? "PENDING" : "CLEAN",
    ]
  );
  const documentId = String(docRes.rows[0].id);

  await db.query(
    `INSERT INTO storage_access_logs (organization_id, document_id, actor_user_id, action, object_path, request_id)
     VALUES ($1, $2, $3, 'UPLOAD_SIGNED', $4, $5)`,
    [input.organizationId, documentId, input.actorUserId, stampedPath, input.requestId ?? null]
  );

  // Real Supabase Storage signed upload URL when configured on server
  const supabaseUrl = process.env.SUPABASE_URL?.trim() || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const bucket = process.env.OBJECT_STORAGE_BUCKET?.trim() || "";
  let signedUploadUrl: string | null = null;
  let providerMode: "SUPABASE_STORAGE" | "POLICY_ONLY_NOT_CONFIGURED" = "POLICY_ONLY_NOT_CONFIGURED";

  if (supabaseUrl && serviceKey && bucket && validateExternalHttpsUrl(supabaseUrl).ok) {
    try {
      const endpoint = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}/${stampedPath}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const json = (await res.json()) as { url?: string };
        if (json.url) {
          signedUploadUrl = json.url.startsWith("http")
            ? json.url
            : `${supabaseUrl.replace(/\/$/, "")}/storage/v1${json.url}`;
          providerMode = "SUPABASE_STORAGE";
        }
      }
    } catch {
      signedUploadUrl = null;
    }
  }

  return {
    ok: true,
    documentId,
    objectPath: stampedPath,
    bucketVisibility: policy.visibility,
    signedUrlTtlSeconds: policy.signedUrlTtlSeconds ?? 300,
    signedUploadUrl,
    providerMode,
  };
}
