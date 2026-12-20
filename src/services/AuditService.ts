import { AuditLog, DemoAccount } from "@/src/types/domain";

const REDACTED_KEYS = [
  "password",
  "token",
  "secret",
  "apikey",
  "api_key",
  "authorization",
  "cccd",
  "idcard",
  "cmnd",
];

function sanitizeValue(input: unknown): string | undefined {
  if (input === undefined || input === null) return undefined;
  if (typeof input === "string") {
    return input.length > 240 ? `${input.slice(0, 240)}…` : input;
  }
  try {
    const cleaned = JSON.stringify(input, (key, value) => {
      if (key && REDACTED_KEYS.some((rk) => key.toLowerCase().includes(rk))) {
        return "[REDACTED]";
      }
      return value;
    });
    return cleaned.length > 360 ? `${cleaned.slice(0, 360)}…` : cleaned;
  } catch {
    return String(input);
  }
}

export interface CreateAuditInput {
  actor: Pick<DemoAccount, "id" | "name" | "roleLabel"> | { id: string; name: string; roleLabel: string };
  organizationId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  target: string;
  previousValue?: unknown;
  newValue?: unknown;
  reason?: string;
  source?: "UI" | "SERVICE" | "SYSTEM" | "MIGRATION" | "API";
}

export const AuditService = {
  createEntry(input: CreateAuditInput): AuditLog {
    const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    return {
      id,
      eventId: `evt-${id}`,
      actorId: input.actor.id,
      actor: input.actor.name,
      role: input.actor.roleLabel,
      organizationId: input.organizationId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      target: input.target,
      previousValue: sanitizeValue(input.previousValue),
      newValue: sanitizeValue(input.newValue),
      reason: sanitizeValue(input.reason),
      source: input.source ?? "SERVICE",
      timestamp: new Date().toISOString(),
    };
  },

  append(existing: AuditLog[], input: CreateAuditInput, maxEntries = 200): AuditLog[] {
    return [this.createEntry(input), ...existing.slice(0, maxEntries - 1)];
  },

  filterByOrganization(logs: AuditLog[], organizationId: string | undefined): AuditLog[] {
    if (!organizationId) return logs;
    return logs.filter((l) => !l.organizationId || l.organizationId === organizationId);
  },
};
