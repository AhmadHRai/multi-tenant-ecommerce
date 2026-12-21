export interface AuditLogEntry {
  readonly id: string;
  readonly actorId?: string | null;
  readonly vendorId?: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly before?: unknown;
  readonly after?: unknown;
  readonly ipAddress?: string | null;
  readonly createdAt: string;
  readonly actor?: {
    readonly id: string;
    readonly name?: string | null;
    readonly email?: string;
  } | null;
}
