import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  buildPaginatedResult,
  normalizePagination,
} from '../common/pagination.util';
import { PrismaService } from '../prisma/prisma.service';

export interface RecordAuditInput {
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorId?: string | null;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: RecordAuditInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId,
          summary: input.summary,
          actorId: input.actorId || null,
          metadata: (input.metadata as Prisma.InputJsonValue) ?? undefined,
        },
      });
    } catch (err) {
      this.logger.warn(`Failed to write audit log: ${(err as Error).message}`);
    }
  }

  async findAll(filters: {
    entityType?: string;
    actorId?: string;
    search?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
  }) {
    const cleanSearch = (filters.search || '').trim();
    const where: Prisma.AuditLogWhereInput = {
      ...(filters.entityType ? { entityType: filters.entityType } : {}),
      ...(filters.actorId ? { actorId: filters.actorId } : {}),
      ...(cleanSearch
        ? {
            OR: [
              { summary: { contains: cleanSearch, mode: 'insensitive' } },
              { action: { contains: cleanSearch, mode: 'insensitive' } },
              {
                actor: {
                  fullName: { contains: cleanSearch, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const { page, limit, skip } = normalizePagination(
      filters.page,
      filters.limit ?? 60,
    );

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: {
          actor: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: filters.paginated ? skip : 0,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    if (filters.paginated) {
      return buildPaginatedResult(items, total, page, limit);
    }
    return items;
  }
}
