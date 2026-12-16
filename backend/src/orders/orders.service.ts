import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EntryMode, OrderStatus, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import {
  buildPaginatedResult,
  normalizePagination,
} from '../common/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { PurchasesService } from '../purchases/purchases.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  AddOrderItemsDto,
  CreateOrderDto,
  OrderFilterQuery,
  ReceiveOrderDto,
  UpdateOrderDto,
} from './dto/order.dto';

const ORDER_INCLUDE = {
  vendor: { select: { id: true, name: true, phone: true } },
  createdBy: { select: { id: true, fullName: true } },
  attachments: { where: { deletedAt: null } },
  items: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          unit: true,
          brand: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: 'asc' as const },
  },
  receipts: {
    include: {
      receivedBy: { select: { id: true, fullName: true } },
      attachments: { where: { deletedAt: null } },
      items: true,
    },
    orderBy: { receivedDate: 'desc' as const },
  },
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly purchasesService: PurchasesService,
    private readonly realtime: RealtimeService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  async getSummary() {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const [openCount, overdueCount, partialCount, receivedTodayCount, untaggedSlipsCount] =
      await Promise.all([
        this.prisma.order.count({
          where: {
            deletedAt: null,
            status: { in: [OrderStatus.ORDERED, OrderStatus.PARTIALLY_RECEIVED] },
          },
        }),
        this.prisma.order.count({
          where: {
            deletedAt: null,
            status: { in: [OrderStatus.ORDERED, OrderStatus.PARTIALLY_RECEIVED] },
            expectedDate: { lt: startOfToday },
          },
        }),
        this.prisma.order.count({
          where: { deletedAt: null, status: OrderStatus.PARTIALLY_RECEIVED },
        }),
        this.prisma.orderReceipt.count({
          where: { receivedDate: { gte: startOfToday } },
        }),
        this.prisma.purchase.count({
          where: {
            deletedAt: null,
            entryMode: EntryMode.IMAGE_NOTE,
            productId: null,
          },
        }),
      ]);

    return {
      openCount,
      overdueCount,
      partialCount,
      receivedTodayCount,
      untaggedSlipsCount,
    };
  }

  private buildOrderWhere(filters: OrderFilterQuery): Prisma.OrderWhereInput {
    const rawSearch = filters.search?.trim() || '';
    const cleanSearch = rawSearch.replace(/^#+/, '').trim();
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    return {
      deletedAt: null,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.overdueOnly
        ? {
            status: { in: [OrderStatus.ORDERED, OrderStatus.PARTIALLY_RECEIVED] },
            expectedDate: { lt: startOfToday },
          }
        : {}),
      ...(filters.vendorId ? { vendorId: filters.vendorId } : {}),
      ...(filters.entryMode ? { entryMode: filters.entryMode } : {}),
      ...(cleanSearch
        ? {
            OR: [
              {
                orderNumber: {
                  contains: cleanSearch,
                  mode: 'insensitive',
                },
              },
              { notes: { contains: rawSearch, mode: 'insensitive' } },
              {
                vendor: {
                  name: { contains: cleanSearch, mode: 'insensitive' },
                },
              },
              {
                items: {
                  some: {
                    product: {
                      name: {
                        contains: cleanSearch,
                        mode: 'insensitive',
                      },
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };
  }

  findAll(filters: OrderFilterQuery) {
    return this.prisma.order.findMany({
      where: this.buildOrderWhere(filters),
      include: ORDER_INCLUDE,
      orderBy: [{ orderDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findAllPaginated(filters: OrderFilterQuery) {
    const where = this.buildOrderWhere(filters);
    const { page, limit, skip } = normalizePagination(
      filters.page,
      filters.limit,
    );
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: [{ orderDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return buildPaginatedResult(items, total, page, limit);
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, deletedAt: null },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  async create(dto: CreateOrderDto, userId: string) {
    if (dto.clientMutationId) {
      const existing = await this.prisma.order.findUnique({
        where: { clientMutationId: dto.clientMutationId },
        include: ORDER_INCLUDE,
      });
      if (existing) {
        return existing;
      }
    }

    const mode = dto.entryMode ?? EntryMode.ITEM_WISE;
    if (mode === EntryMode.ITEM_WISE && (!dto.items || dto.items.length === 0)) {
      throw new BadRequestException(
        'At least one item is required for ITEM_WISE orders',
      );
    }

    await this.assertValidOrderRefs(
      dto.vendorId,
      dto.items?.map((i) => i.productId) ?? [],
    );

    const orderDate = dto.orderDate ? new Date(dto.orderDate) : new Date();
    const expectedDate = dto.expectedDate ? new Date(dto.expectedDate) : null;
    const orderNumber = this.generateOrderNumber(orderDate);

    const created = await this.prisma.order.create({
      data: {
        orderNumber,
        entryMode: mode,
        vendorId: dto.vendorId,
        orderDate,
        expectedDate,
        status: OrderStatus.ORDERED,
        notes: dto.notes?.trim() || null,
        clientMutationId: dto.clientMutationId || null,
        createdById: userId,
        ...(dto.items && dto.items.length > 0
          ? {
              items: {
                create: dto.items.map((item) => ({
                  productId: item.productId,
                  orderedQty: item.orderedQty,
                  receivedQty: 0,
                  unit: item.unit?.trim() || 'pcs',
                  expectedPrice: item.expectedPrice ?? null,
                  notes: item.notes?.trim() || null,
                })),
              },
            }
          : {}),
      },
      include: ORDER_INCLUDE,
    });

    await this.auditService?.record({
      action: 'CREATE',
      entityType: 'ORDER',
      entityId: created.id,
      summary: `Created order ${created.orderNumber} (${mode})`,
      actorId: userId,
    });

    await this.realtime.publishCompanyEvent('order.created', {
      orderId: created.id,
      orderNumber: created.orderNumber,
    });

    return created;
  }

  async receive(orderId: string, dto: ReceiveOrderDto, userId: string) {
    if (dto.clientMutationId) {
      const existingReceipt = await this.prisma.orderReceipt.findUnique({
        where: { clientMutationId: dto.clientMutationId },
      });
      if (existingReceipt) {
        return this.findOne(orderId);
      }
    }

    const order = await this.findOne(orderId);
    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot receive a cancelled order');
    }

    const receivedDate = dto.receivedDate
      ? new Date(dto.receivedDate)
      : new Date();
    const shouldCreatePurchases = dto.createPurchases ?? true;

    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      const receipt = await tx.orderReceipt.create({
        data: {
          orderId,
          receivedDate,
          notes: dto.notes?.trim() || null,
          markComplete: dto.markComplete ?? false,
          clientMutationId: dto.clientMutationId || null,
          receivedById: userId,
        },
      });

      const affectedProductIds = new Set<string>();

      if (dto.items && dto.items.length > 0) {
        for (const receiveItem of dto.items) {
          const orderItem = order.items.find(
            (i) => i.id === receiveItem.orderItemId,
          );
          if (!orderItem) {
            throw new BadRequestException(
              `Order item ${receiveItem.orderItemId} does not belong to this order`,
            );
          }

          await tx.orderReceiptItem.create({
            data: {
              receiptId: receipt.id,
              orderItemId: orderItem.id,
              quantityReceived: receiveItem.quantityReceived,
              unitPrice: receiveItem.unitPrice ?? orderItem.expectedPrice ?? null,
            },
          });

          await tx.orderItem.update({
            where: { id: orderItem.id },
            data: {
              receivedQty: {
                increment: receiveItem.quantityReceived,
              },
            },
          });

          const priceToRecord =
            receiveItem.unitPrice ??
            (orderItem.expectedPrice !== null
              ? Number(orderItem.expectedPrice)
              : undefined);

          if (shouldCreatePurchases && priceToRecord !== undefined) {
            await tx.purchase.create({
              data: {
                entryMode: EntryMode.ITEM_WISE,
                vendorId: order.vendorId,
                productId: orderItem.productId,
                quantity: receiveItem.quantityReceived,
                unit: orderItem.unit,
                unitPrice: priceToRecord,
                totalPrice: Number(
                  (receiveItem.quantityReceived * priceToRecord).toFixed(2),
                ),
                purchaseDate: receivedDate,
                notes:
                  dto.notes?.trim() ||
                  `Received against ${order.orderNumber}`,
                createdById: userId,
              },
            });
            affectedProductIds.add(orderItem.productId);
          }
        }
      }

      for (const productId of affectedProductIds) {
        await this.purchasesService.refreshProductLatestPrice(tx, productId);
      }

      const refreshedItems = await tx.orderItem.findMany({
        where: { orderId },
      });

      let nextStatus: OrderStatus;
      if (dto.markComplete) {
        nextStatus = OrderStatus.RECEIVED;
      } else if (refreshedItems.length > 0) {
        const allComplete = refreshedItems.every(
          (i) => Number(i.receivedQty) >= Number(i.orderedQty),
        );
        const anyReceived = refreshedItems.some(
          (i) => Number(i.receivedQty) > 0,
        );
        nextStatus = allComplete
          ? OrderStatus.RECEIVED
          : anyReceived
            ? OrderStatus.PARTIALLY_RECEIVED
            : OrderStatus.ORDERED;
      } else {
        nextStatus = OrderStatus.PARTIALLY_RECEIVED;
      }

      return tx.order.update({
        where: { id: orderId },
        data: { status: nextStatus },
        include: ORDER_INCLUDE,
      });
    });

    await this.auditService?.record({
      action: 'RECEIVE',
      entityType: 'ORDER',
      entityId: orderId,
      summary: `Received delivery for ${order.orderNumber} -> ${updatedOrder.status}`,
      actorId: userId,
    });

    await this.realtime.publishCompanyEvent('order.received', {
      orderId,
      status: updatedOrder.status,
    });

    return updatedOrder;
  }

  async update(id: string, dto: UpdateOrderDto) {
    await this.findOne(id);
    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        ...(dto.vendorId !== undefined ? { vendorId: dto.vendorId } : {}),
        ...(dto.orderDate !== undefined
          ? { orderDate: new Date(dto.orderDate) }
          : {}),
        ...(dto.expectedDate !== undefined
          ? { expectedDate: dto.expectedDate ? new Date(dto.expectedDate) : null }
          : {}),
        ...(dto.notes !== undefined
          ? { notes: dto.notes?.trim() || null }
          : {}),
      },
      include: ORDER_INCLUDE,
    });
    await this.realtime.publishCompanyEvent('order.updated', { orderId: id });
    return updated;
  }

  async addItems(orderId: string, dto: AddOrderItemsDto) {
    const order = await this.findOne(orderId);
    if (order.status === OrderStatus.CANCELLED || order.status === OrderStatus.RECEIVED) {
      throw new BadRequestException('Cannot add items to a completed or cancelled order');
    }
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one item is required');
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        entryMode: EntryMode.ITEM_WISE,
        items: {
          create: dto.items.map((item) => ({
            productId: item.productId,
            orderedQty: item.orderedQty,
            receivedQty: 0,
            unit: item.unit?.trim() || 'pcs',
            expectedPrice: item.expectedPrice ?? null,
            notes: item.notes?.trim() || null,
          })),
        },
      },
      include: ORDER_INCLUDE,
    });

    await this.realtime.publishCompanyEvent('order.updated', { orderId });
    return updated;
  }

  async cancel(id: string, actorId?: string) {
    const existing = await this.findOne(id);
    const updated = await this.prisma.order.update({
      where: { id },
      data: { status: OrderStatus.CANCELLED },
      include: ORDER_INCLUDE,
    });
    await this.auditService?.record({
      action: 'CANCEL',
      entityType: 'ORDER',
      entityId: id,
      summary: `Cancelled order ${existing.orderNumber}`,
      actorId,
    });
    await this.realtime.publishCompanyEvent('order.updated', {
      orderId: id,
      status: OrderStatus.CANCELLED,
    });
    return updated;
  }

  async remove(id: string, actorId?: string) {
    const existing = await this.findOne(id);
    await this.prisma.order.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.auditService?.record({
      action: 'DELETE',
      entityType: 'ORDER',
      entityId: id,
      summary: `Moved order ${existing.orderNumber} to trash`,
      actorId,
    });
    await this.realtime.publishCompanyEvent('order.updated', {
      orderId: id,
      deleted: true,
    });
    return { deleted: true, id };
  }

  private async assertValidOrderRefs(vendorId: string, productIds: string[]) {
    if (this.prisma.vendor?.findFirst) {
      const v = await this.prisma.vendor.findFirst({
        where: { id: vendorId, deletedAt: null },
        select: { id: true },
      });
      if (!v) {
        throw new BadRequestException('Selected vendor does not exist');
      }
    }
    const uniquePids = Array.from(new Set(productIds.filter(Boolean)));
    if (uniquePids.length > 0 && this.prisma.product?.findMany) {
      const found = await this.prisma.product.findMany({
        where: { id: { in: uniquePids }, deletedAt: null },
        select: { id: true },
      });
      if (found.length !== uniquePids.length) {
        throw new BadRequestException('One or more selected items do not exist');
      }
    }
  }

  private generateOrderNumber(date: Date): string {
    const ymd = date.toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `ORD-${ymd}-${suffix}`;
  }
}
