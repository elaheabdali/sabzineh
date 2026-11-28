import type { Prisma, PrismaClient } from "@prisma/client";
import type { Role } from "@sabzineh/types";
import { getPrismaClient } from "@/lib/prisma";
import { getUserStore } from "@/lib/auth/store";
import { banners as seedBanners, discounts as seedDiscounts } from "@/data/seed";

/**
 * Order data store — one interface, two adapters (same pattern as the
 * catalog repository and the auth stores). Prisma when DATABASE_URL is
 * set, otherwise an in-memory store seeded from seed.json.
 *
 * Money is integer Toman everywhere. The store only persists what the
 * order service computed — it never trusts client-supplied totals.
 */

export type OrderStatus = "PENDING" | "PAID" | "PREPARING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export interface AddressRecord {
  id: string;
  userId: string;
  title: string;
  city: string;
  text: string;
  postalCode: string;
  phone: string;
}

export interface DiscountRecord {
  id: string;
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minAmount: number;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: Date | null;
}

export type BannerPlacement = "HOME_HERO" | "HOME_STRIP" | "CATEGORY";

export interface BannerRecord {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl: string | null;
  placement: BannerPlacement;
  startsAt: Date | null;
  endsAt: Date | null;
  active: boolean;
  createdAt: Date;
}

export interface BannerInput {
  title: string;
  imageUrl: string;
  linkUrl?: string | null;
  placement: BannerPlacement;
  startsAt?: Date | null;
  endsAt?: Date | null;
  active?: boolean;
}

export interface CampaignRecord {
  id: string;
  title: string;
  description: string;
  discountCode: string | null;
  linkUrl: string | null;
  startsAt: Date;
  endsAt: Date;
  active: boolean;
  createdAt: Date;
}

export interface CampaignInput {
  title: string;
  description: string;
  discountCode?: string | null;
  linkUrl?: string | null;
  startsAt: Date;
  endsAt: Date;
  active?: boolean;
}

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "CLOSED";

export interface TicketRecord {
  id: string;
  userId: string;
  subject: string;
  status: TicketStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface TicketMessageRecord {
  id: string;
  ticketId: string;
  senderId: string;
  text: string;
  createdAt: Date;
}

export interface TicketWithMessages extends TicketRecord {
  messages: TicketMessageRecord[];
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
  productId: string;
  vendorId: string;
  qty: number;
  unitPrice: number;
  commissionRate: number;
}

export interface OrderRecord {
  id: string;
  userId: string;
  status: OrderStatus;
  total: number;
  discountId: string | null;
  discountAmount: number;
  walletApplied: number;
  payable: number;
  addressId: string | null;
  idempotencyKey: string;
  createdAt: Date;
  items: OrderItemRecord[];
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  provider: "MOCK" | "ZARINPAL";
  authority: string | null;
  amount: number;
  status: PaymentStatus;
  refId: string | null;
}

export interface VendorOrderItemRow {
  orderId: string;
  orderStatus: OrderStatus;
  createdAt: Date;
  productId: string;
  title: string;
  qty: number;
  unitPrice: number;
  commissionRate: number;
  gross: number;
}

export interface AdminStats {
  totalUsers: number;
  totalOrders: number;
  totalRevenue: number;
  pendingVendors: number;
}

export interface OrderFilters {
  status?: OrderStatus;
  vendorId?: string;
  from?: Date;
  to?: Date;
}

export interface DiscountInput {
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minAmount: number;
  usageLimit: number | null;
  expiresAt: Date | null;
}

export interface CreateOrderInput {
  userId: string;
  items: { productId: string; vendorId: string; qty: number; unitPrice: number; commissionRate: number }[];
  total: number;
  discountId: string | null;
  discountAmount: number;
  walletApplied: number;
  payable: number;
  /** Null for box/plan orders (Week 6): they ship to the default address on file, not a checkout address. */
  addressId: string | null;
  idempotencyKey: string;
}

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: "ACTIVE" | "SUSPENDED";
  vendorId: string | null;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  payload: Record<string, unknown>;
  readAt: Date | null;
  createdAt: Date;
}

export interface DataStore {
  listAddresses(userId: string): Promise<AddressRecord[]>;
  createAddress(
    userId: string,
    input: { title: string; city: string; text: string; postalCode: string; phone: string },
  ): Promise<AddressRecord>;
  getAddressById(id: string): Promise<AddressRecord | null>;
  getDiscountByCode(code: string): Promise<DiscountRecord | null>;
  countDiscountUseByUser(discountId: string, userId: string): Promise<number>;
  incrementDiscountUsed(discountId: string): Promise<void>;
  /** Phase 1: give a consumed discount back when its order is cancelled/failed. Never goes below zero. */
  decrementDiscountUsed(discountId: string): Promise<void>;
  getWalletBalance(userId: string): Promise<number>;
  /** Applies a signed wallet movement; throws on insufficient funds for a debit. Returns the new balance. */
  applyWalletTransaction(userId: string, amount: number, refType: string, refId: string): Promise<number>;
  getOrderByIdempotencyKey(key: string): Promise<OrderRecord | null>;
  getOrderById(id: string): Promise<OrderRecord | null>;
  listOrdersByUser(userId: string): Promise<OrderRecord[]>;
  listVendorOrderItems(vendorId: string): Promise<VendorOrderItemRow[]>;
  createOrder(input: CreateOrderInput): Promise<OrderRecord>;
  updateOrderStatus(id: string, status: OrderStatus): Promise<void>;
  createPayment(input: {
    orderId: string;
    provider: "MOCK" | "ZARINPAL";
    authority: string | null;
    amount: number;
    status: PaymentStatus;
    refId: string | null;
  }): Promise<PaymentRecord>;
  getPaymentByAuthority(authority: string): Promise<PaymentRecord | null>;
  getPaymentByOrderId(orderId: string): Promise<PaymentRecord | null>;
  updatePayment(id: string, patch: { status?: PaymentStatus; refId?: string | null }): Promise<void>;
  listUsers(): Promise<UserSummary[]>;
  getAdminStats(): Promise<AdminStats>;
  /** Admin order oversight (Week 6): every order, newest first. */
  listAllOrders(filters?: OrderFilters): Promise<OrderRecord[]>;
  /** Admin discount management (Week 6). */
  listDiscounts(): Promise<DiscountRecord[]>;
  createDiscount(input: DiscountInput): Promise<DiscountRecord>;
  updateDiscount(
    id: string,
    patch: Partial<Omit<DiscountInput, "code">> & { code?: string },
  ): Promise<DiscountRecord | null>;
  /**
   * Deletes a discount only when no order ever used it (returns false
   * when it is in use — the caller shows "in use" instead of failing
   * on a foreign-key error).
   */
  deleteDiscount(id: string): Promise<boolean>;
  /** Admin banner management (Phase 3). */
  listBanners(): Promise<BannerRecord[]>;
  createBanner(input: BannerInput): Promise<BannerRecord>;
  updateBanner(id: string, patch: Partial<BannerInput>): Promise<BannerRecord | null>;
  deleteBanner(id: string): Promise<boolean>;
  /** Marketing campaigns (Phase 6). */
  listCampaigns(): Promise<CampaignRecord[]>;
  createCampaign(input: CampaignInput): Promise<CampaignRecord>;
  updateCampaign(id: string, patch: Partial<CampaignInput>): Promise<CampaignRecord | null>;
  deleteCampaign(id: string): Promise<boolean>;
  /** Support tickets (Phase 5): the schema existed since Week 6; the store + UI land now. */
  createTicket(userId: string, subject: string, text: string): Promise<TicketWithMessages>;
  listTicketsByUser(userId: string): Promise<TicketRecord[]>;
  /** Admin queue: every ticket, most recently updated first. */
  listAllTickets(): Promise<TicketRecord[]>;
  getTicketWithMessages(id: string): Promise<TicketWithMessages | null>;
  addTicketMessage(ticketId: string, senderId: string, text: string): Promise<TicketMessageRecord | null>;
  setTicketStatus(id: string, status: TicketStatus): Promise<TicketRecord | null>;
  // --- Notifications (Week 7) -------------------------------------------
  /** Persist a notification (the SSE bus publishes it separately). */
  createNotification(
    userId: string,
    type: string,
    payload: Record<string, unknown>,
  ): Promise<NotificationRecord>;
  /** Newest first. */
  listNotifications(userId: string, limit?: number): Promise<NotificationRecord[]>;
  countUnreadNotifications(userId: string): Promise<number>;
  /** Marks one notification read; returns false when it is not theirs. */
  markNotificationRead(userId: string, id: string): Promise<boolean>;
  /** Marks every unread notification of the user read. */
  markAllNotificationsRead(userId: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Prisma adapter
// ---------------------------------------------------------------------------

type PrismaOrderWithItems = {
  id: string;
  userId: string;
  status: OrderStatus;
  total: number;
  discountId: string | null;
  discountAmount: number;
  walletApplied: number;
  payable: number;
  addressId: string | null;
  idempotencyKey: string;
  createdAt: Date;
  items: {
    id: string;
    orderId: string;
    productId: string;
    vendorId: string;
    qty: number;
    unitPrice: number;
    commissionRate: number;
  }[];
};

function toOrderRecord(o: PrismaOrderWithItems): OrderRecord {
  return {
    id: o.id,
    userId: o.userId,
    status: o.status,
    total: o.total,
    discountId: o.discountId,
    discountAmount: o.discountAmount,
    walletApplied: o.walletApplied,
    payable: o.payable,
    addressId: o.addressId,
    idempotencyKey: o.idempotencyKey,
    createdAt: o.createdAt,
    items: o.items.map((i) => ({ ...i })),
  };
}

const orderWithItems = { items: true } as const;

export class PrismaDataStore implements DataStore {
  constructor(private readonly prisma: PrismaClient) {}

  async listAddresses(userId: string): Promise<AddressRecord[]> {
    const rows = await this.prisma.address.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((a) => ({ ...a }));
  }

  async createAddress(
    userId: string,
    input: { title: string; city: string; text: string; postalCode: string; phone: string },
  ): Promise<AddressRecord> {
    const row = await this.prisma.address.create({ data: { userId, ...input } });
    return { ...row };
  }

  async getAddressById(id: string): Promise<AddressRecord | null> {
    const row = await this.prisma.address.findUnique({ where: { id } });
    return row ? { ...row } : null;
  }

  async getDiscountByCode(code: string): Promise<DiscountRecord | null> {
    const row = await this.prisma.discount.findUnique({ where: { code } });
    if (!row) return null;
    return {
      id: row.id,
      code: row.code,
      type: row.type,
      value: row.value,
      minAmount: row.minAmount,
      usageLimit: row.usageLimit,
      usedCount: row.usedCount,
      expiresAt: row.expiresAt,
    };
  }

  async countDiscountUseByUser(discountId: string, userId: string): Promise<number> {
    // Cancelled orders do not count as a use (Phase 1): a failed or
    // cancelled checkout must not burn the customer's one-time code.
    return this.prisma.order.count({
      where: { userId, discountId, status: { not: "CANCELLED" } },
    });
  }

  async incrementDiscountUsed(discountId: string): Promise<void> {
    await this.prisma.discount.update({
      where: { id: discountId },
      data: { usedCount: { increment: 1 } },
    });
  }

  async decrementDiscountUsed(discountId: string): Promise<void> {
    await this.prisma.discount.updateMany({
      where: { id: discountId, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  }

  async getWalletBalance(userId: string): Promise<number> {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    return wallet?.balance ?? 0;
  }

  async applyWalletTransaction(
    userId: string,
    amount: number,
    refType: string,
    refId: string,
  ): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.upsert({
        where: { userId },
        update: {},
        create: { userId, balance: 0 },
      });
      const next = wallet.balance + amount;
      if (next < 0) throw new Error("Insufficient wallet balance");
      await tx.wallet.update({ where: { id: wallet.id }, data: { balance: next } });
      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: amount >= 0 ? "CREDIT" : "DEBIT",
          amount: Math.abs(amount),
          refType,
          refId,
        },
      });
      return next;
    });
  }

  async getOrderByIdempotencyKey(key: string): Promise<OrderRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { idempotencyKey: key },
      include: orderWithItems,
    });
    return order ? toOrderRecord(order) : null;
  }

  async getOrderById(id: string): Promise<OrderRecord | null> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: orderWithItems });
    return order ? toOrderRecord(order) : null;
  }

  async listOrdersByUser(userId: string): Promise<OrderRecord[]> {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: orderWithItems,
    });
    return orders.map(toOrderRecord);
  }

  async listVendorOrderItems(vendorId: string): Promise<VendorOrderItemRow[]> {
    const items = await this.prisma.orderItem.findMany({
      where: { vendorId },
      include: {
        order: { select: { status: true, createdAt: true } },
        product: { select: { title: true } },
      },
      orderBy: { order: { createdAt: "desc" } },
    });
    return items.map((i) => ({
      orderId: i.orderId,
      orderStatus: i.order.status,
      createdAt: i.order.createdAt,
      productId: i.productId,
      title: i.product.title,
      qty: i.qty,
      unitPrice: i.unitPrice,
      commissionRate: i.commissionRate,
      gross: i.unitPrice * i.qty,
    }));
  }

  async createOrder(input: CreateOrderInput): Promise<OrderRecord> {
    const order = await this.prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          userId: input.userId,
          status: input.payable === 0 ? "PAID" : "PENDING",
          total: input.total,
          discountId: input.discountId,
          discountAmount: input.discountAmount,
          walletApplied: input.walletApplied,
          payable: input.payable,
          addressId: input.addressId,
          idempotencyKey: input.idempotencyKey,
          items: {
            create: input.items.map((i) => ({
              productId: i.productId,
              vendorId: i.vendorId,
              qty: i.qty,
              unitPrice: i.unitPrice,
              commissionRate: i.commissionRate,
            })),
          },
        },
        include: orderWithItems,
      });
      if (input.discountId) {
        await tx.discount.update({
          where: { id: input.discountId },
          data: { usedCount: { increment: 1 } },
        });
      }
      if (input.walletApplied > 0) {
        const wallet = await tx.wallet.upsert({
          where: { userId: input.userId },
          update: {},
          create: { userId: input.userId, balance: 0 },
        });
        if (wallet.balance < input.walletApplied) {
          throw new Error("Insufficient wallet balance");
        }
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: wallet.balance - input.walletApplied },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "DEBIT",
            amount: input.walletApplied,
            refType: "ORDER",
            refId: created.id,
          },
        });
      }
      return created;
    });
    return toOrderRecord(order);
  }

  async updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
    await this.prisma.order.update({ where: { id }, data: { status } });
  }

  async createPayment(input: {
    orderId: string;
    provider: "MOCK" | "ZARINPAL";
    authority: string | null;
    amount: number;
    status: PaymentStatus;
    refId: string | null;
  }): Promise<PaymentRecord> {
    const row = await this.prisma.payment.create({
      data: {
        orderId: input.orderId,
        provider: input.provider,
        authority: input.authority,
        amount: input.amount,
        status: input.status,
        refId: input.refId,
      },
    });
    return { ...row };
  }

  async getPaymentByAuthority(authority: string): Promise<PaymentRecord | null> {
    const row = await this.prisma.payment.findUnique({ where: { authority } });
    return row ? { ...row } : null;
  }

  async getPaymentByOrderId(orderId: string): Promise<PaymentRecord | null> {
    const row = await this.prisma.payment.findFirst({
      where: { orderId },
      orderBy: { createdAt: "desc" },
    });
    return row ? { ...row } : null;
  }

  async updatePayment(id: string, patch: { status?: PaymentStatus; refId?: string | null }): Promise<void> {
    await this.prisma.payment.update({ where: { id }, data: patch });
  }

  async listUsers(): Promise<UserSummary[]> {
    const users = await getUserStore().listAll();
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      status: u.status,
      vendorId: u.vendorId,
    }));
  }

  async getAdminStats(): Promise<AdminStats> {
    const [totalUsers, totalOrders, revenue, pendingVendors] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.order.count(),
      this.prisma.order.aggregate({ where: { status: "PAID" }, _sum: { total: true } }),
      this.prisma.vendorProfile.count({ where: { status: "PENDING" } }),
    ]);
    return {
      totalUsers,
      totalOrders,
      totalRevenue: revenue._sum.total ?? 0,
      pendingVendors,
    };
  }

  async listAllOrders(filters?: OrderFilters): Promise<OrderRecord[]> {
    const orders = await this.prisma.order.findMany({
      where: {
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.from || filters?.to
          ? { createdAt: { gte: filters.from, lte: filters.to } }
          : {}),
        ...(filters?.vendorId ? { items: { some: { vendorId: filters.vendorId } } } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: orderWithItems,
    });
    return orders.map(toOrderRecord);
  }

  private toDiscountRecord(row: {
    id: string;
    code: string;
    type: "PERCENT" | "FIXED";
    value: number;
    minAmount: number;
    usageLimit: number | null;
    usedCount: number;
    expiresAt: Date | null;
  }): DiscountRecord {
    return { ...row };
  }

  async listDiscounts(): Promise<DiscountRecord[]> {
    const rows = await this.prisma.discount.findMany({ orderBy: { createdAt: "asc" } });
    return rows.map((r) => this.toDiscountRecord(r));
  }

  async createDiscount(input: DiscountInput): Promise<DiscountRecord> {
    const row = await this.prisma.discount.create({
      data: {
        code: input.code.toUpperCase(),
        type: input.type,
        value: input.value,
        minAmount: input.minAmount,
        usageLimit: input.usageLimit,
        expiresAt: input.expiresAt,
      },
    });
    return this.toDiscountRecord(row);
  }

  async updateDiscount(
    id: string,
    patch: Partial<Omit<DiscountInput, "code">> & { code?: string },
  ): Promise<DiscountRecord | null> {
    const row = await this.prisma.discount
      .update({
        where: { id },
        data: {
          ...(patch.code ? { code: patch.code.toUpperCase() } : {}),
          ...(patch.type ? { type: patch.type } : {}),
          ...(patch.value !== undefined ? { value: patch.value } : {}),
          ...(patch.minAmount !== undefined ? { minAmount: patch.minAmount } : {}),
          ...(patch.usageLimit !== undefined ? { usageLimit: patch.usageLimit } : {}),
          ...(patch.expiresAt !== undefined ? { expiresAt: patch.expiresAt } : {}),
        },
      })
      .catch(() => null);
    return row ? this.toDiscountRecord(row) : null;
  }

  async deleteDiscount(id: string): Promise<boolean> {
    const used = await this.prisma.order.count({ where: { discountId: id } });
    if (used > 0) return false;
    await this.prisma.discount.delete({ where: { id } }).catch(() => null);
    return true;
  }

  async listBanners(): Promise<BannerRecord[]> {
    const rows = await this.prisma.banner.findMany({ orderBy: { createdAt: "asc" } });
    return rows.map((r) => ({ ...r, linkUrl: r.linkUrl ?? null }));
  }

  async createBanner(input: BannerInput): Promise<BannerRecord> {
    const row = await this.prisma.banner.create({
      data: {
        title: input.title,
        imageUrl: input.imageUrl,
        linkUrl: input.linkUrl ?? null,
        placement: input.placement,
        startsAt: input.startsAt ?? null,
        endsAt: input.endsAt ?? null,
        active: input.active ?? true,
      },
    });
    return { ...row, linkUrl: row.linkUrl ?? null };
  }

  async updateBanner(id: string, patch: Partial<BannerInput>): Promise<BannerRecord | null> {
    const row = await this.prisma.banner
      .update({
        where: { id },
        data: {
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl } : {}),
          ...(patch.linkUrl !== undefined ? { linkUrl: patch.linkUrl } : {}),
          ...(patch.placement !== undefined ? { placement: patch.placement } : {}),
          ...(patch.startsAt !== undefined ? { startsAt: patch.startsAt } : {}),
          ...(patch.endsAt !== undefined ? { endsAt: patch.endsAt } : {}),
          ...(patch.active !== undefined ? { active: patch.active } : {}),
        },
      })
      .catch(() => null);
    return row ? { ...row, linkUrl: row.linkUrl ?? null } : null;
  }

  async deleteBanner(id: string): Promise<boolean> {
    const deleted = await this.prisma.banner.delete({ where: { id } }).catch(() => null);
    return deleted !== null;
  }

  // --- Campaigns (Phase 6) ----------------------------------------------

  async listCampaigns(): Promise<CampaignRecord[]> {
    const rows = await this.prisma.campaign.findMany({ orderBy: { startsAt: "desc" } });
    return rows.map((r) => ({ ...r }));
  }

  async createCampaign(input: CampaignInput): Promise<CampaignRecord> {
    const row = await this.prisma.campaign.create({
      data: {
        title: input.title,
        description: input.description,
        discountCode: input.discountCode ?? null,
        linkUrl: input.linkUrl ?? null,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        active: input.active ?? true,
      },
    });
    return { ...row };
  }

  async updateCampaign(id: string, patch: Partial<CampaignInput>): Promise<CampaignRecord | null> {
    const row = await this.prisma.campaign
      .update({
        where: { id },
        data: {
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.description !== undefined ? { description: patch.description } : {}),
          ...(patch.discountCode !== undefined ? { discountCode: patch.discountCode } : {}),
          ...(patch.linkUrl !== undefined ? { linkUrl: patch.linkUrl } : {}),
          ...(patch.startsAt !== undefined ? { startsAt: patch.startsAt } : {}),
          ...(patch.endsAt !== undefined ? { endsAt: patch.endsAt } : {}),
          ...(patch.active !== undefined ? { active: patch.active } : {}),
        },
      })
      .catch(() => null);
    return row ? { ...row } : null;
  }

  async deleteCampaign(id: string): Promise<boolean> {
    const deleted = await this.prisma.campaign.delete({ where: { id } }).catch(() => null);
    return deleted !== null;
  }

  // --- Support tickets (Phase 5) -----------------------------------------

  async createTicket(userId: string, subject: string, text: string): Promise<TicketWithMessages> {
    const row = await this.prisma.ticket.create({
      data: { userId, subject, messages: { create: { senderId: userId, text } } },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    return { ...row, status: row.status as TicketStatus, messages: row.messages.map((m) => ({ ...m })) };
  }

  async listTicketsByUser(userId: string): Promise<TicketRecord[]> {
    const rows = await this.prisma.ticket.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((r) => ({ ...r, status: r.status as TicketStatus }));
  }

  async listAllTickets(): Promise<TicketRecord[]> {
    const rows = await this.prisma.ticket.findMany({ orderBy: { updatedAt: "desc" } });
    return rows.map((r) => ({ ...r, status: r.status as TicketStatus }));
  }

  async getTicketWithMessages(id: string): Promise<TicketWithMessages | null> {
    const row = await this.prisma.ticket.findUnique({
      where: { id },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!row) return null;
    return { ...row, status: row.status as TicketStatus, messages: row.messages.map((m) => ({ ...m })) };
  }

  async addTicketMessage(ticketId: string, senderId: string, text: string): Promise<TicketMessageRecord | null> {
    const ticket = await this.prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) return null;
    const message = await this.prisma.ticketMessage.create({ data: { ticketId, senderId, text } });
    await this.prisma.ticket.update({ where: { id: ticketId }, data: { updatedAt: new Date() } });
    return { ...message };
  }

  async setTicketStatus(id: string, status: TicketStatus): Promise<TicketRecord | null> {
    const row = await this.prisma.ticket
      .update({ where: { id }, data: { status } })
      .catch(() => null);
    return row ? { ...row, status: row.status as TicketStatus } : null;
  }

  // --- Notifications (Week 7) -------------------------------------------

  async createNotification(
    userId: string,
    type: string,
    payload: Record<string, unknown>,
  ): Promise<NotificationRecord> {
    const row = await this.prisma.notification.create({
      data: { userId, type, payload: payload as Prisma.InputJsonValue },
    });
    return { ...row, payload: (row.payload ?? {}) as Record<string, unknown> };
  }

  async listNotifications(userId: string, limit = 50): Promise<NotificationRecord[]> {
    const rows = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    });
    return rows.map((r) => ({ ...r, payload: (r.payload ?? {}) as Record<string, unknown> }));
  }

  async countUnreadNotifications(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markNotificationRead(userId: string, id: string): Promise<boolean> {
    const updated = await this.prisma.notification
      .updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } })
      .catch(() => ({ count: 0 }));
    return updated.count > 0;
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}

// ---------------------------------------------------------------------------
// Memory adapter (no database — demo + tests)
// ---------------------------------------------------------------------------

export class MemoryDataStore implements DataStore {
  private addresses: AddressRecord[] = [];
  private discounts: DiscountRecord[] = seedDiscounts.map((d) => ({
    id: `discount-${d.code}`,
    code: d.code,
    type: d.type as "PERCENT" | "FIXED",
    value: d.value,
    minAmount: d.minAmount,
    usageLimit: d.usageLimit,
    usedCount: 0,
    expiresAt: null,
  }));
  private banners: BannerRecord[] = seedBanners.map((b) => ({
    id: b.id,
    title: b.title,
    imageUrl: b.imageUrl,
    linkUrl: b.linkUrl ?? null,
    placement: b.placement as BannerPlacement,
    startsAt: null,
    endsAt: null,
    active: b.active,
    createdAt: new Date(),
  }));
  private orders: OrderRecord[] = [];
  private payments: PaymentRecord[] = [];
  private notifications: NotificationRecord[] = [];
  private wallets = new Map<string, number>([["u-customer", 150000]]);

  async listAddresses(userId: string): Promise<AddressRecord[]> {
    return this.addresses.filter((a) => a.userId === userId).map((a) => ({ ...a }));
  }

  async createAddress(
    userId: string,
    input: { title: string; city: string; text: string; postalCode: string; phone: string },
  ): Promise<AddressRecord> {
    const record: AddressRecord = { id: `addr-${crypto.randomUUID()}`, userId, ...input };
    this.addresses.push(record);
    return { ...record };
  }

  async getAddressById(id: string): Promise<AddressRecord | null> {
    const found = this.addresses.find((a) => a.id === id);
    return found ? { ...found } : null;
  }

  async getDiscountByCode(code: string): Promise<DiscountRecord | null> {
    const found = this.discounts.find((d) => d.code === code.toUpperCase());
    return found ? { ...found } : null;
  }

  async countDiscountUseByUser(discountId: string, userId: string): Promise<number> {
    // Cancelled orders do not count as a use (Phase 1, mirrors Prisma).
    return this.orders.filter(
      (o) => o.userId === userId && o.discountId === discountId && o.status !== "CANCELLED",
    ).length;
  }

  async incrementDiscountUsed(discountId: string): Promise<void> {
    const found = this.discounts.find((d) => d.id === discountId);
    if (found) found.usedCount += 1;
  }

  async decrementDiscountUsed(discountId: string): Promise<void> {
    const found = this.discounts.find((d) => d.id === discountId);
    if (found && found.usedCount > 0) found.usedCount -= 1;
  }

  async getWalletBalance(userId: string): Promise<number> {
    return this.wallets.get(userId) ?? 0;
  }

  async applyWalletTransaction(
    userId: string,
    amount: number,
    _refType: string,
    _refId: string,
  ): Promise<number> {
    void _refType;
    void _refId;
    const next = (this.wallets.get(userId) ?? 0) + amount;
    if (next < 0) throw new Error("Insufficient wallet balance");
    this.wallets.set(userId, next);
    return next;
  }

  async getOrderByIdempotencyKey(key: string): Promise<OrderRecord | null> {
    const found = this.orders.find((o) => o.idempotencyKey === key);
    return found ? structuredClone(found) : null;
  }

  async getOrderById(id: string): Promise<OrderRecord | null> {
    const found = this.orders.find((o) => o.id === id);
    return found ? structuredClone(found) : null;
  }

  async listOrdersByUser(userId: string): Promise<OrderRecord[]> {
    return this.orders
      .filter((o) => o.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((o) => structuredClone(o));
  }

  async listVendorOrderItems(vendorId: string): Promise<VendorOrderItemRow[]> {
    const { products } = await import("@/data/seed");
    const rows: VendorOrderItemRow[] = [];
    for (const order of this.orders) {
      for (const item of order.items) {
        if (item.vendorId !== vendorId) continue;
        const product = products.find((p) => p.id === item.productId);
        rows.push({
          orderId: order.id,
          orderStatus: order.status,
          createdAt: order.createdAt,
          productId: item.productId,
          title: product?.title ?? item.productId,
          qty: item.qty,
          unitPrice: item.unitPrice,
          commissionRate: item.commissionRate,
          gross: item.unitPrice * item.qty,
        });
      }
    }
    return rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createOrder(input: CreateOrderInput): Promise<OrderRecord> {
    const record: OrderRecord = {
      id: `order-${crypto.randomUUID()}`,
      userId: input.userId,
      status: input.payable === 0 ? "PAID" : "PENDING",
      total: input.total,
      discountId: input.discountId,
      discountAmount: input.discountAmount,
      walletApplied: input.walletApplied,
      payable: input.payable,
      addressId: input.addressId,
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date(),
      items: input.items.map((i) => ({
        id: `item-${crypto.randomUUID()}`,
        orderId: "",
        productId: i.productId,
        vendorId: i.vendorId,
        qty: i.qty,
        unitPrice: i.unitPrice,
        commissionRate: i.commissionRate,
      })),
    };
    for (const item of record.items) item.orderId = record.id;
    this.orders.push(record);
    if (input.discountId) await this.incrementDiscountUsed(input.discountId);
    if (input.walletApplied > 0) {
      await this.applyWalletTransaction(input.userId, -input.walletApplied, "ORDER", record.id);
    }
    return structuredClone(record);
  }

  async updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
    const found = this.orders.find((o) => o.id === id);
    if (found) found.status = status;
  }

  async createPayment(input: {
    orderId: string;
    provider: "MOCK" | "ZARINPAL";
    authority: string | null;
    amount: number;
    status: PaymentStatus;
    refId: string | null;
  }): Promise<PaymentRecord> {
    const record: PaymentRecord = { id: `pay-${crypto.randomUUID()}`, ...input };
    this.payments.push(record);
    return { ...record };
  }

  async getPaymentByAuthority(authority: string): Promise<PaymentRecord | null> {
    const found = this.payments.find((p) => p.authority === authority);
    return found ? { ...found } : null;
  }

  async getPaymentByOrderId(orderId: string): Promise<PaymentRecord | null> {
    const found = [...this.payments].reverse().find((p) => p.orderId === orderId);
    return found ? { ...found } : null;
  }

  async updatePayment(id: string, patch: { status?: PaymentStatus; refId?: string | null }): Promise<void> {
    const found = this.payments.find((p) => p.id === id);
    if (found) Object.assign(found, patch);
  }

  async listUsers(): Promise<UserSummary[]> {
    const users = await getUserStore().listAll();
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      status: u.status,
      vendorId: u.vendorId,
    }));
  }

  async getAdminStats(): Promise<AdminStats> {
    const users = await getUserStore().listAll();
    return {
      totalUsers: users.length,
      totalOrders: this.orders.length,
      totalRevenue: this.orders
        .filter((o) => o.status === "PAID")
        .reduce((sum, o) => sum + o.total, 0),
      // Vendor approvals live in Prisma in Week 6; in memory mode the
      // seed vendors are all APPROVED, so nothing is pending.
      pendingVendors: 0,
    };
  }

  async listAllOrders(filters?: OrderFilters): Promise<OrderRecord[]> {
    return this.orders
      .filter((o) => {
        if (filters?.status && o.status !== filters.status) return false;
        if (filters?.from && o.createdAt < filters.from) return false;
        if (filters?.to && o.createdAt > filters.to) return false;
        if (filters?.vendorId && !o.items.some((i) => i.vendorId === filters.vendorId)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((o) => structuredClone(o));
  }

  async listDiscounts(): Promise<DiscountRecord[]> {
    return this.discounts.map((d) => ({ ...d }));
  }

  async createDiscount(input: DiscountInput): Promise<DiscountRecord> {
    const code = input.code.toUpperCase();
    if (this.discounts.some((d) => d.code === code)) {
      throw new Error(`Discount code already exists: ${code}`);
    }
    const record: DiscountRecord = {
      id: `discount-${crypto.randomUUID()}`,
      code,
      type: input.type,
      value: input.value,
      minAmount: input.minAmount,
      usageLimit: input.usageLimit,
      usedCount: 0,
      expiresAt: input.expiresAt,
    };
    this.discounts.push(record);
    return { ...record };
  }

  async updateDiscount(
    id: string,
    patch: Partial<Omit<DiscountInput, "code">> & { code?: string },
  ): Promise<DiscountRecord | null> {
    const found = this.discounts.find((d) => d.id === id);
    if (!found) return null;
    if (patch.code) {
      const code = patch.code.toUpperCase();
      if (this.discounts.some((d) => d.id !== id && d.code === code)) return null;
      found.code = code;
    }
    if (patch.type) found.type = patch.type;
    if (patch.value !== undefined) found.value = patch.value;
    if (patch.minAmount !== undefined) found.minAmount = patch.minAmount;
    if (patch.usageLimit !== undefined) found.usageLimit = patch.usageLimit;
    if (patch.expiresAt !== undefined) found.expiresAt = patch.expiresAt;
    return { ...found };
  }

  async deleteDiscount(id: string): Promise<boolean> {
    if (this.orders.some((o) => o.discountId === id)) return false;
    const index = this.discounts.findIndex((d) => d.id === id);
    if (index === -1) return true;
    this.discounts.splice(index, 1);
    return true;
  }

  async listBanners(): Promise<BannerRecord[]> {
    return this.banners.map((b) => ({ ...b }));
  }

  async createBanner(input: BannerInput): Promise<BannerRecord> {
    const record: BannerRecord = {
      id: `banner-${crypto.randomUUID()}`,
      title: input.title,
      imageUrl: input.imageUrl,
      linkUrl: input.linkUrl ?? null,
      placement: input.placement,
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      active: input.active ?? true,
      createdAt: new Date(),
    };
    this.banners.push(record);
    return { ...record };
  }

  async updateBanner(id: string, patch: Partial<BannerInput>): Promise<BannerRecord | null> {
    const found = this.banners.find((b) => b.id === id);
    if (!found) return null;
    if (patch.title !== undefined) found.title = patch.title;
    if (patch.imageUrl !== undefined) found.imageUrl = patch.imageUrl;
    if (patch.linkUrl !== undefined) found.linkUrl = patch.linkUrl;
    if (patch.placement !== undefined) found.placement = patch.placement;
    if (patch.startsAt !== undefined) found.startsAt = patch.startsAt;
    if (patch.endsAt !== undefined) found.endsAt = patch.endsAt;
    if (patch.active !== undefined) found.active = patch.active;
    return { ...found };
  }

  async deleteBanner(id: string): Promise<boolean> {
    const index = this.banners.findIndex((b) => b.id === id);
    if (index === -1) return false;
    this.banners.splice(index, 1);
    return true;
  }

  // --- Campaigns (Phase 6) ----------------------------------------------

  private campaigns: CampaignRecord[] = [];

  async listCampaigns(): Promise<CampaignRecord[]> {
    return [...this.campaigns]
      .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime())
      .map((c) => ({ ...c }));
  }

  async createCampaign(input: CampaignInput): Promise<CampaignRecord> {
    const record: CampaignRecord = {
      id: `campaign-${crypto.randomUUID()}`,
      title: input.title,
      description: input.description,
      discountCode: input.discountCode ?? null,
      linkUrl: input.linkUrl ?? null,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      active: input.active ?? true,
      createdAt: new Date(),
    };
    this.campaigns.push(record);
    return { ...record };
  }

  async updateCampaign(id: string, patch: Partial<CampaignInput>): Promise<CampaignRecord | null> {
    const found = this.campaigns.find((c) => c.id === id);
    if (!found) return null;
    if (patch.title !== undefined) found.title = patch.title;
    if (patch.description !== undefined) found.description = patch.description;
    if (patch.discountCode !== undefined) found.discountCode = patch.discountCode;
    if (patch.linkUrl !== undefined) found.linkUrl = patch.linkUrl;
    if (patch.startsAt !== undefined) found.startsAt = patch.startsAt;
    if (patch.endsAt !== undefined) found.endsAt = patch.endsAt;
    if (patch.active !== undefined) found.active = patch.active;
    return { ...found };
  }

  async deleteCampaign(id: string): Promise<boolean> {
    const index = this.campaigns.findIndex((c) => c.id === id);
    if (index === -1) return false;
    this.campaigns.splice(index, 1);
    return true;
  }

  // --- Support tickets (Phase 5) -----------------------------------------

  private tickets: TicketRecord[] = [];
  private ticketMessages: TicketMessageRecord[] = [];

  async createTicket(userId: string, subject: string, text: string): Promise<TicketWithMessages> {
    const now = new Date();
    const ticket: TicketRecord = {
      id: `ticket-${crypto.randomUUID()}`,
      userId,
      subject,
      status: "OPEN",
      createdAt: now,
      updatedAt: now,
    };
    const message: TicketMessageRecord = {
      id: `tmsg-${crypto.randomUUID()}`,
      ticketId: ticket.id,
      senderId: userId,
      text,
      createdAt: now,
    };
    this.tickets.push(ticket);
    this.ticketMessages.push(message);
    return { ...ticket, messages: [{ ...message }] };
  }

  async listTicketsByUser(userId: string): Promise<TicketRecord[]> {
    return this.tickets
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((t) => ({ ...t }));
  }

  async listAllTickets(): Promise<TicketRecord[]> {
    return [...this.tickets]
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((t) => ({ ...t }));
  }

  async getTicketWithMessages(id: string): Promise<TicketWithMessages | null> {
    const ticket = this.tickets.find((t) => t.id === id);
    if (!ticket) return null;
    const messages = this.ticketMessages
      .filter((m) => m.ticketId === id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((m) => ({ ...m }));
    return { ...ticket, messages };
  }

  async addTicketMessage(ticketId: string, senderId: string, text: string): Promise<TicketMessageRecord | null> {
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) return null;
    const message: TicketMessageRecord = {
      id: `tmsg-${crypto.randomUUID()}`,
      ticketId,
      senderId,
      text,
      createdAt: new Date(),
    };
    this.ticketMessages.push(message);
    ticket.updatedAt = new Date();
    return { ...message };
  }

  async setTicketStatus(id: string, status: TicketStatus): Promise<TicketRecord | null> {
    const ticket = this.tickets.find((t) => t.id === id);
    if (!ticket) return null;
    ticket.status = status;
    ticket.updatedAt = new Date();
    return { ...ticket };
  }

  // --- Notifications (Week 7) -------------------------------------------

  async createNotification(
    userId: string,
    type: string,
    payload: Record<string, unknown>,
  ): Promise<NotificationRecord> {
    const record: NotificationRecord = {
      id: `notif-${crypto.randomUUID()}`,
      userId,
      type,
      payload: { ...payload },
      readAt: null,
      createdAt: new Date(),
    };
    this.notifications.push(record);
    return { ...record, payload: { ...record.payload } };
  }

  async listNotifications(userId: string, limit = 50): Promise<NotificationRecord[]> {
    return this.notifications
      .filter((n) => n.userId === userId)
      .map((n, index) => ({ n, index }))
      .sort(
        (a, b) =>
          b.n.createdAt.getTime() - a.n.createdAt.getTime() || b.index - a.index,
      )
      .slice(0, limit)
      .map(({ n }) => ({ ...n, payload: { ...n.payload } }));
  }

  async countUnreadNotifications(userId: string): Promise<number> {
    return this.notifications.filter((n) => n.userId === userId && n.readAt === null).length;
  }

  async markNotificationRead(userId: string, id: string): Promise<boolean> {
    const found = this.notifications.find((n) => n.id === id && n.userId === userId);
    if (!found || found.readAt !== null) return false;
    found.readAt = new Date();
    return true;
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    for (const n of this.notifications) {
      if (n.userId === userId && n.readAt === null) n.readAt = new Date();
    }
  }
}

// ---------------------------------------------------------------------------
// Factory — the only entry point the app uses
// ---------------------------------------------------------------------------

const globalForDataStore = globalThis as unknown as { dataStore?: DataStore };

/** Prisma when DATABASE_URL is set, otherwise the memory adapter. */
export function getDataStore(): DataStore {
  const prisma = getPrismaClient();
  if (prisma) return new PrismaDataStore(prisma);
  globalForDataStore.dataStore ??= new MemoryDataStore();
  return globalForDataStore.dataStore;
}

/** Which adapter is active — shown in README/docs, never a secret. */
export function getOrderDataSource(): "prisma" | "memory" {
  return getPrismaClient() ? "prisma" : "memory";
}
