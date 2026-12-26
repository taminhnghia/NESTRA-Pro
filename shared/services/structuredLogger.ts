import { redactSensitiveFields } from "../cloudCore.ts";

export interface StructuredLogEntry {
  level: "info" | "warn" | "error";
  event: string;
  requestId?: string;
  organizationId?: string;
  actorUserId?: string;
  details?: Record<string, unknown>;
}

/**
 * Structured JSON logger with automatic secret/PII redaction and correlation IDs.
 */
export function emitStructuredLog(entry: StructuredLogEntry): void {
  const safePayload = JSON.stringify({
    timestamp: new Date().toISOString(),
    service: "nestra-pro-cloud-core-v2",
    level: entry.level,
    event: entry.event,
    ...(entry.requestId ? { requestId: entry.requestId } : {}),
    ...(entry.organizationId ? { organizationId: entry.organizationId } : {}),
    ...(entry.actorUserId ? { actorUserId: entry.actorUserId } : {}),
    ...(entry.details ? { details: redactSensitiveFields(entry.details) } : {}),
  });

  if (entry.level === "error") console.error(safePayload);
  else if (entry.level === "warn") console.warn(safePayload);
  else console.log(safePayload);
}
