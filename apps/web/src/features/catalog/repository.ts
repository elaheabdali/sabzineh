import { Prisma, type PrismaClient, type Product as PrismaProduct } from "@prisma/client";
import type {
  CatalogListResult,
  CategoryDTO,
  FacetCounts,
  FilterParams,
  ProductDTO,
  ReviewDTO,
  VendorDTO,
} from "@sabzineh/types";
import { getPrismaClient } from "@/lib/prisma";
import {
  buildCategoryTree,
  categories,
  getCategoryBySlug as getSeedCategoryBySlug,
  getProductBySlug as getSeedProductBySlug,
  getVendorById as getSeedVendorById,
  products as seedProducts,
  vendors as seedVendors,
  type CategoryNode,
} from "@/data/seed";
import { applyFilter, PAGE_SIZE, paginate } from "./filter";
import { scoreSearchMatch } from "./search-rank";
import { buildFacetWhere, buildProductOrderBy, buildProductWhere } from "./prisma";
import { getSeedReviews } from "./reviews";
import { getProductImages } from "@/data/product-images";

/** Uploaded images ride on the DTO; absent = placeholder gallery. */
function withImages(item: ProductDTO): ProductDTO {
  const images = getProductImages(item.id).map((i) => i.url);
  return images.length > 0 ? { ...item, images } : item;
}

/**
 * Catalog repository — one interface, two adapters.
 *
 * - SeedCatalogRepository: in-memory over seed.json (no DATABASE_URL).
 * - PrismaCatalogRepository: real Postgres queries (DATABASE_URL set).
 *
 * The app NEVER imports either adapter directly; it calls
 * getCatalogRepository(), which switches on DATABASE_URL. Both
 * adapters implement identical semantics: same filter meaning, same
 * sort order, same facet-count rule (a facet is counted on the set
 * matching every filter EXCEPT that facet), same pagination.
 * Switching the data source changes no page code.
 */

export interface CatalogRepository {
  listProducts(params: FilterParams, scope?: { categoryIds?: string[] }): Promise<CatalogListResult>;
  getFacets(params: FilterParams, scope?: { categoryIds?: string[] }): Promise<FacetCounts>;
  getProductBySlug(slug: string): Promise<ProductDTO | null>;
  getProductById(id: string): Promise<ProductDTO | null>;
  /** Every PUBLISHED product (box-content picker, Week 6). */
  listAllPublishedProducts(): Promise<ProductDTO[]>;
  /**
   * Adjusts stock by delta (negative = reserve at order time, positive =
   * release on cancel). Throws when the result would go below zero.
   * Returns the new stock level.
   */
  adjustStock(productId: string, delta: number): Promise<number>;
  getCategoryBySlug(slug: string): Promise<CategoryDTO | null>;
  getCategoryById(id: string): Promise<CategoryDTO | null>;
  getAllProductSlugs(): Promise<string[]>;
  getCategoryTree(): Promise<CategoryNode[]>;
  getCategoryAncestors(slug: string): Promise<CategoryDTO[]>;
  /**
   * Admin category management (Week 6). The tree rules (no cycles,
   * max 3 levels, no deleting a category that still holds products
   * unless they are reassigned) live in the admin service — the
   * repository only does the write and enforces slug uniqueness.
   */
  listAllCategories(): Promise<CategoryDTO[]>;
  createCategory(input: {
    parentId: string | null;
    slug: string;
    nameFa: string;
    nameEn: string;
    sortOrder: number;
  }): Promise<CategoryDTO>;
  updateCategory(
    id: string,
    patch: {
      parentId?: string | null;
      slug?: string;
      nameFa?: string;
      nameEn?: string;
      sortOrder?: number;
    },
  ): Promise<CategoryDTO | null>;
  deleteCategory(id: string): Promise<boolean>;
  countProductsByCategory(categoryId: string): Promise<number>;
  reassignProducts(fromCategoryId: string, toCategoryId: string): Promise<number>;
  /** Products at or below the stock threshold (admin low-stock alert). */
  listLowStockProducts(
    threshold: number,
  ): Promise<{ id: string; title: string; stock: number; vendorId: string }[]>;
  getVendorById(id: string): Promise<VendorDTO | null>;
  getVendors(): Promise<VendorDTO[]>;
  getRelatedProducts(product: ProductDTO, limit?: number): Promise<ProductDTO[]>;
  getReviews(productId: string): Promise<ReviewDTO[]>;
}

/** Category ids of a node and all its descendants (tree walk). */
export function descendantIds(tree: CategoryNode[], slug: string): string[] {
  const find = (nodes: CategoryNode[]): CategoryNode | undefined => {
    for (const node of nodes) {
      if (node.slug === slug) return node;
      const found = find(node.children);
      if (found) return found;
    }
    return undefined;
  };
  const node = find(tree);
  if (!node) return [];
  const collect = (n: CategoryNode): string[] => [n.id, ...n.children.flatMap(collect)];
  return collect(node);
}

/** Ancestor chain from the root down to (and including) the node. */
export function ancestorChain(tree: CategoryNode[], slug: string): CategoryDTO[] {
  const walk = (nodes: CategoryNode[], trail: CategoryDTO[]): CategoryDTO[] | null => {
    for (const node of nodes) {
      const next = [...trail, node];
      if (node.slug === slug) return next;
      const found = walk(node.children, next);
      if (found) return found;
    }
    return null;
  };
  return walk(tree, []) ?? [];
}

// ---------------------------------------------------------------------------
// Seed adapter (no database)
// ---------------------------------------------------------------------------

/**
 * Ranked text search over title + description + vendor shop name.
 * With `rank: true` (the default sort) matches come back best-first;
 * an explicit user sort keeps its own order and the score is only a
 * filter. Mirrors the Prisma adapter's pg_trgm ranking (search-rank.ts).
 */
function seedSearch(items: ProductDTO[], q: string, rank: boolean): ProductDTO[] {
  const scored = items
    .map((item) => {
      const vendor = seedVendors.find((v) => v.id === item.vendorId);
      const score = scoreSearchMatch(q, {
        title: item.title,
        description: item.description,
        shopName: vendor?.shopName ?? "",
      });
      return { item, score };
    })
    .filter((entry) => entry.score > 0);
  if (rank) scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
}

export class SeedCatalogRepository implements CatalogRepository {
  private scoped(params: FilterParams, scope?: { categoryIds?: string[] }): ProductDTO[] {
    // Public listing: only PUBLISHED products. Vendor drafts live in
    // the same array (Week 5) and must never leak into the storefront.
    let items = seedProducts.filter((p) => p.status === "PUBLISHED");
    const ids = scope?.categoryIds;
    if (ids) {
      const set = new Set(ids);
      items = items.filter((p) => set.has(p.categoryId));
    } else if (params.category) {
      const resolved = descendantIds(buildCategoryTree(), params.category);
      const set = new Set(resolved);
      items = items.filter((p) => set.has(p.categoryId));
    }
    return items;
  }

  /** Filters minus the facet being counted (mirrors buildFacetWhere). */
  private except(params: FilterParams, omit: (keyof FilterParams)[]): FilterParams {
    const next: FilterParams = { ...params };
    for (const key of omit) delete next[key];
    return next;
  }

  private apply(items: ProductDTO[], params: FilterParams): ProductDTO[] {
    const rest: FilterParams = { ...params };
    delete rest.q;
    delete rest.category;
    let result = applyFilter(items, rest);
    if (params.q) {
      const rank = !params.sort || params.sort === "newest";
      result = seedSearch(result, params.q, rank);
    }
    return result;
  }

  async listProducts(params: FilterParams, scope?: { categoryIds?: string[] }): Promise<CatalogListResult> {
    const filtered = this.apply(this.scoped(params, scope), params);
    const page = paginate(filtered, params.page, PAGE_SIZE);
    return { items: page.items.map(withImages), total: page.total, page: page.page, pageSize: page.pageSize, totalPages: page.totalPages };
  }

  async getFacets(params: FilterParams, scope?: { categoryIds?: string[] }): Promise<FacetCounts> {
    const base = this.scoped(params, scope);
    const countBy = (items: ProductDTO[], key: (p: ProductDTO) => string) => {
      const counts = new Map<string, number>();
      for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
      return [...counts.entries()].map(([id, count]) => ({ id, count }));
    };
    const categoryItems = this.apply(base, this.except(params, []));
    const vendorItems = this.apply(base, this.except(params, ["vendor"]));
    const priceItems = this.apply(base, this.except(params, ["minPrice", "maxPrice"]));
    const prices = priceItems.map((p) => p.price);
    return {
      categories: countBy(categoryItems, (p) => p.categoryId),
      vendors: countBy(vendorItems, (p) => p.vendorId),
      attributes: {
        organic: this.apply(base, this.except(params, ["organic"])).filter((p) => p.organic).length,
        glutenFree: this.apply(base, this.except(params, ["glutenFree"])).filter((p) => p.glutenFree).length,
        local: this.apply(base, this.except(params, ["local"])).filter((p) => p.local).length,
        inStock: this.apply(base, this.except(params, ["inStock"])).filter((p) => p.stock > 0).length,
      },
      price: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    };
  }

  async getProductBySlug(slug: string): Promise<ProductDTO | null> {
    const product = getSeedProductBySlug(slug);
    // Drafts are not public: the product page 404s for them.
    if (!product || product.status !== "PUBLISHED") return null;
    return withImages(product);
  }

  async getProductById(id: string): Promise<ProductDTO | null> {
    // Internal lookup (checkout re-validates price/stock): status is
    // deliberately NOT filtered here.
    const product = seedProducts.find((p) => p.id === id);
    return product ? withImages(product) : null;
  }

  async listAllPublishedProducts(): Promise<ProductDTO[]> {
    return seedProducts.filter((p) => p.status === "PUBLISHED").map(withImages);
  }

  async adjustStock(productId: string, delta: number): Promise<number> {
    const product = seedProducts.find((p) => p.id === productId);
    if (!product) throw new Error(`Unknown product: ${productId}`);
    const next = product.stock + delta;
    if (next < 0) throw new Error(`Insufficient stock for product: ${product.title}`);
    // In-memory mutation: the seed array is the store in no-DB mode,
    // so the new level is visible to every later read in this process.
    product.stock = next;
    return next;
  }

  async getCategoryBySlug(slug: string): Promise<CategoryDTO | null> {
    return getSeedCategoryBySlug(slug) ?? null;
  }

  async getCategoryById(id: string): Promise<CategoryDTO | null> {
    return categories.find((c) => c.id === id) ?? null;
  }

  async listAllCategories(): Promise<CategoryDTO[]> {
    return [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async createCategory(input: {
    parentId: string | null;
    slug: string;
    nameFa: string;
    nameEn: string;
    sortOrder: number;
  }): Promise<CategoryDTO> {
    if (categories.some((c) => c.slug === input.slug)) {
      throw new Error(`Category slug already exists: ${input.slug}`);
    }
    const record: CategoryDTO = { id: `c-${crypto.randomUUID().slice(0, 8)}`, ...input };
    categories.push(record);
    return { ...record };
  }

  async updateCategory(
    id: string,
    patch: {
      parentId?: string | null;
      slug?: string;
      nameFa?: string;
      nameEn?: string;
      sortOrder?: number;
    },
  ): Promise<CategoryDTO | null> {
    const found = categories.find((c) => c.id === id);
    if (!found) return null;
    if (patch.slug && categories.some((c) => c.id !== id && c.slug === patch.slug)) {
      throw new Error(`Category slug already exists: ${patch.slug}`);
    }
    Object.assign(found, patch);
    return { ...found };
  }

  async deleteCategory(id: string): Promise<boolean> {
    const index = categories.findIndex((c) => c.id === id);
    if (index === -1) return false;
    categories.splice(index, 1);
    return true;
  }

  async countProductsByCategory(categoryId: string): Promise<number> {
    return seedProducts.filter((p) => p.categoryId === categoryId).length;
  }

  async reassignProducts(fromCategoryId: string, toCategoryId: string): Promise<number> {
    let moved = 0;
    for (const product of seedProducts) {
      if (product.categoryId === fromCategoryId) {
        product.categoryId = toCategoryId;
        moved += 1;
      }
    }
    return moved;
  }

  async listLowStockProducts(
    threshold: number,
  ): Promise<{ id: string; title: string; stock: number; vendorId: string }[]> {
    return seedProducts
      .filter((p) => p.status !== "ARCHIVED" && p.stock <= threshold)
      .sort((a, b) => a.stock - b.stock)
      .map((p) => ({ id: p.id, title: p.title, stock: p.stock, vendorId: p.vendorId }));
  }

  async getAllProductSlugs(): Promise<string[]> {
    return seedProducts.filter((p) => p.status === "PUBLISHED").map((p) => p.slug);
  }

  async getCategoryTree(): Promise<CategoryNode[]> {
    return buildCategoryTree();
  }

  async getCategoryAncestors(slug: string): Promise<CategoryDTO[]> {
    return ancestorChain(buildCategoryTree(), slug);
  }

  async getVendorById(id: string): Promise<VendorDTO | null> {
    return getSeedVendorById(id) ?? null;
  }

  async getVendors(): Promise<VendorDTO[]> {
    return seedVendors;
  }

  async getRelatedProducts(product: ProductDTO, limit = 4): Promise<ProductDTO[]> {
    return seedProducts
      .filter((p) => p.categoryId === product.categoryId && p.id !== product.id && p.status === "PUBLISHED")
      .slice(0, limit)
      .map(withImages);
  }

  async getReviews(productId: string): Promise<ReviewDTO[]> {
    const product = seedProducts.find((p) => p.id === productId);
    if (!product) return [];
    return getSeedReviews(product.id, product.rating);
  }
}

// ---------------------------------------------------------------------------
// Prisma adapter (real database — DATABASE_URL set)
// ---------------------------------------------------------------------------

function toProductDTO(p: PrismaProduct): ProductDTO {
  return {
    id: p.id,
    vendorId: p.vendorId,
    categoryId: p.categoryId,
    title: p.title,
    slug: p.slug,
    description: p.description,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    stock: p.stock,
    status: p.status,
    organic: p.organic,
    glutenFree: p.glutenFree,
    local: p.local,
    rating: p.rating,
  };
}

type PrismaProductWithImages = PrismaProduct & { images: { url: string }[] };

function toProductDTOWithImages(p: PrismaProductWithImages): ProductDTO {
  const dto = toProductDTO(p);
  const images = p.images.map((i) => i.url);
  return images.length > 0 ? { ...dto, images } : dto;
}

const productImagesInclude = { images: { orderBy: { sortOrder: "asc" } } } as const;

function toVendorDTO(v: {
  id: string;
  shopName: string;
  slug: string;
  city: string;
  rating: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
}): VendorDTO {
  return { id: v.id, shopName: v.shopName, slug: v.slug, city: v.city, rating: v.rating, status: v.status };
}

export class PrismaCatalogRepository implements CatalogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private async resolveCategoryIds(params: FilterParams, scope?: { categoryIds?: string[] }): Promise<string[]> {
    if (scope?.categoryIds) return scope.categoryIds;
    if (!params.category) return [];
    const tree = await this.getCategoryTree();
    return descendantIds(tree, params.category);
  }

  /**
   * Phase 5 full-text search: pg_trgm similarity over title,
   * description and vendor shop name (GIN indexes in migration
   * 0006). Returns product id → relevance rank, best first, or null
   * when the trigram path is unavailable (caller falls back to the
   * contains-based where). Substring hits always match; the `%`
   * operator adds typo-tolerant fuzzy hits.
   */
  private async searchRankedIds(q: string): Promise<Map<string, number> | null> {
    const query = q.trim();
    if (!query) return null;
    try {
      const pattern = `%${query}%`;
      // word_similarity, not similarity: product titles are long
      // ("عسل آویشن — باغ مرکبات شمال"), so whole-string similarity
      // dilutes a short query below the match threshold, while
      // word_similarity compares the query with the best-matching
      // extent of the text — measured 0.44 vs 0.13 on the seed data.
      const rows = await this.prisma.$queryRaw<Array<{ id: string; rank: number }>>(Prisma.sql`
        SELECT p."id" AS id,
          GREATEST(
            word_similarity(${query}, p."title"),
            word_similarity(${query}, p."title" || ' ' || p."description") * 0.85,
            word_similarity(${query}, v."shopName") * 0.9
          ) AS rank
        FROM "Product" p
        JOIN "VendorProfile" v ON v."id" = p."vendorId"
        WHERE p."status" = 'PUBLISHED'
          AND (
            p."title" ILIKE ${pattern}
            OR p."description" ILIKE ${pattern}
            OR v."shopName" ILIKE ${pattern}
            OR word_similarity(${query}, p."title") > 0.3
            OR word_similarity(${query}, p."description") > 0.3
            OR word_similarity(${query}, v."shopName") > 0.3
          )
        ORDER BY rank DESC
        LIMIT 500
      `);
      return new Map(rows.map((r) => [r.id, Number(r.rank)]));
    } catch {
      return null;
    }
  }

  async listProducts(params: FilterParams, scope?: { categoryIds?: string[] }): Promise<CatalogListResult> {
    const categoryIds = await this.resolveCategoryIds(params, scope);
    const ranked = params.q ? await this.searchRankedIds(params.q) : null;
    if (params.q && ranked) {
      // Trigram path: q is resolved to a ranked id set; every other
      // filter still goes through the shared where builder.
      const ids = [...ranked.keys()];
      const where: Prisma.ProductWhereInput = {
        AND: [buildProductWhere({ ...params, q: undefined }, categoryIds), { id: { in: ids } }],
      };
      const total = await this.prisma.product.count({ where });
      const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      const safePage = Math.min(Math.max(params.page ?? 1, 1), totalPages);
      if (params.sort && params.sort !== "newest") {
        const items = await this.prisma.product.findMany({
          where,
          orderBy: buildProductOrderBy(params.sort),
          skip: (safePage - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          include: productImagesInclude,
        });
        return { items: items.map(toProductDTOWithImages), total, page: safePage, pageSize: PAGE_SIZE, totalPages };
      }
      const all = await this.prisma.product.findMany({ where, include: productImagesInclude });
      all.sort((a, b) => (ranked.get(b.id) ?? 0) - (ranked.get(a.id) ?? 0));
      const pageItems = all.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
      return { items: pageItems.map(toProductDTOWithImages), total, page: safePage, pageSize: PAGE_SIZE, totalPages };
    }
    const where = buildProductWhere(params, categoryIds);
    const page = Math.max(params.page ?? 1, 1);
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: buildProductOrderBy(params.sort),
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: productImagesInclude,
      }),
      this.prisma.product.count({ where }),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const safeItems =
      safePage === page
        ? items
        : await this.prisma.product.findMany({
            where,
            orderBy: buildProductOrderBy(params.sort),
            skip: (safePage - 1) * PAGE_SIZE,
            take: PAGE_SIZE,
            include: productImagesInclude,
          });
    return { items: safeItems.map(toProductDTOWithImages), total, page: safePage, pageSize: PAGE_SIZE, totalPages };
  }

  async getFacets(params: FilterParams, scope?: { categoryIds?: string[] }): Promise<FacetCounts> {
    const categoryIds = await this.resolveCategoryIds(params, scope);
    // With a text query, facet counts must cover the same trigram
    // result set as listProducts: strip q from the builders and pin
    // every where to the ranked id set instead.
    const ranked = params.q ? await this.searchRankedIds(params.q) : null;
    const facetParams = ranked ? { ...params, q: undefined } : params;
    const pin = (where: Prisma.ProductWhereInput): Prisma.ProductWhereInput =>
      ranked ? { AND: [where, { id: { in: [...ranked.keys()] } }] } : where;
    const [categoryGroups, vendorGroups, organic, glutenFree, local, inStock, price] = await Promise.all([
      this.prisma.product.groupBy({
        by: ["categoryId"],
        where: pin(buildProductWhere(facetParams, categoryIds)),
        _count: { _all: true },
      }),
      this.prisma.product.groupBy({
        by: ["vendorId"],
        where: pin(buildFacetWhere(facetParams, categoryIds, "vendor")),
        _count: { _all: true },
      }),
      this.prisma.product.count({ where: { ...pin(buildFacetWhere(facetParams, categoryIds, "organic")), organic: true } }),
      this.prisma.product.count({ where: { ...pin(buildFacetWhere(facetParams, categoryIds, "glutenFree")), glutenFree: true } }),
      this.prisma.product.count({ where: { ...pin(buildFacetWhere(facetParams, categoryIds, "local")), local: true } }),
      this.prisma.product.count({ where: { ...pin(buildFacetWhere(facetParams, categoryIds, "inStock")), stock: { gt: 0 } } }),
      this.prisma.product.aggregate({
        where: pin(buildFacetWhere(facetParams, categoryIds, "price")),
        _min: { price: true },
        _max: { price: true },
      }),
    ]);
    return {
      categories: categoryGroups.map((g) => ({ id: g.categoryId, count: g._count._all })),
      vendors: vendorGroups.map((g) => ({ id: g.vendorId, count: g._count._all })),
      attributes: { organic, glutenFree, local, inStock },
      price: { min: price._min.price ?? 0, max: price._max.price ?? 0 },
    };
  }

  async getProductBySlug(slug: string): Promise<ProductDTO | null> {
    // Public page: drafts 404 here just like in the seed adapter.
    const product = await this.prisma.product.findFirst({
      where: { slug, status: "PUBLISHED" },
      include: productImagesInclude,
    });
    return product ? toProductDTOWithImages(product) : null;
  }

  async getProductById(id: string): Promise<ProductDTO | null> {
    // Internal lookup (checkout): status is deliberately NOT filtered.
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: productImagesInclude,
    });
    return product ? toProductDTOWithImages(product) : null;
  }

  async listAllPublishedProducts(): Promise<ProductDTO[]> {
    const items = await this.prisma.product.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { id: "asc" },
      include: productImagesInclude,
    });
    return items.map(toProductDTOWithImages);
  }

  async adjustStock(productId: string, delta: number): Promise<number> {
    // Guarded update: only applies when the result stays >= 0, so two
    // concurrent checkouts cannot oversell the same product.
    const updated = await this.prisma.product.updateMany({
      where: { id: productId, stock: { gte: -delta } },
      data: { stock: { increment: delta } },
    });
    if (updated.count === 0) {
      const product = await this.prisma.product.findUnique({
        where: { id: productId },
        select: { title: true },
      });
      throw new Error(`Insufficient stock for product: ${product?.title ?? productId}`);
    }
    const after = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { stock: true },
    });
    return after?.stock ?? 0;
  }

  async getCategoryBySlug(slug: string): Promise<CategoryDTO | null> {
    const category = await this.prisma.category.findUnique({ where: { slug } });
    return category
      ? {
          id: category.id,
          parentId: category.parentId,
          slug: category.slug,
          nameFa: category.nameFa,
          nameEn: category.nameEn,
          sortOrder: category.sortOrder,
        }
      : null;
  }

  async getCategoryById(id: string): Promise<CategoryDTO | null> {
    const category = await this.prisma.category.findUnique({ where: { id } });
    return category
      ? {
          id: category.id,
          parentId: category.parentId,
          slug: category.slug,
          nameFa: category.nameFa,
          nameEn: category.nameEn,
          sortOrder: category.sortOrder,
        }
      : null;
  }

  private toCategoryDTO(c: {
    id: string;
    parentId: string | null;
    slug: string;
    nameFa: string;
    nameEn: string;
    sortOrder: number;
  }): CategoryDTO {
    return { ...c };
  }

  async listAllCategories(): Promise<CategoryDTO[]> {
    const rows = await this.prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
    return rows.map((c) => this.toCategoryDTO(c));
  }

  async createCategory(input: {
    parentId: string | null;
    slug: string;
    nameFa: string;
    nameEn: string;
    sortOrder: number;
  }): Promise<CategoryDTO> {
    try {
      const row = await this.prisma.category.create({ data: input });
      return this.toCategoryDTO(row);
    } catch {
      throw new Error(`Category slug already exists: ${input.slug}`);
    }
  }

  async updateCategory(
    id: string,
    patch: {
      parentId?: string | null;
      slug?: string;
      nameFa?: string;
      nameEn?: string;
      sortOrder?: number;
    },
  ): Promise<CategoryDTO | null> {
    try {
      const row = await this.prisma.category.update({ where: { id }, data: patch });
      return this.toCategoryDTO(row);
    } catch {
      return null;
    }
  }

  async deleteCategory(id: string): Promise<boolean> {
    try {
      await this.prisma.category.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async countProductsByCategory(categoryId: string): Promise<number> {
    return this.prisma.product.count({ where: { categoryId } });
  }

  async reassignProducts(fromCategoryId: string, toCategoryId: string): Promise<number> {
    const result = await this.prisma.product.updateMany({
      where: { categoryId: fromCategoryId },
      data: { categoryId: toCategoryId },
    });
    return result.count;
  }

  async listLowStockProducts(
    threshold: number,
  ): Promise<{ id: string; title: string; stock: number; vendorId: string }[]> {
    const rows = await this.prisma.product.findMany({
      where: { status: { not: "ARCHIVED" }, stock: { lte: threshold } },
      orderBy: { stock: "asc" },
      select: { id: true, title: true, stock: true, vendorId: true },
    });
    return rows;
  }

  async getAllProductSlugs(): Promise<string[]> {
    const rows = await this.prisma.product.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true },
    });
    return rows.map((r) => r.slug);
  }

  async getCategoryTree(): Promise<CategoryNode[]> {
    const [all, counts] = await Promise.all([
      this.prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
      this.prisma.product.groupBy({ by: ["categoryId"], where: { status: "PUBLISHED" }, _count: { _all: true } }),
    ]);
    const countById = new Map(counts.map((c) => [c.categoryId, c._count._all]));
    const byParent = new Map<string | null, typeof all>();
    for (const category of all) {
      const list = byParent.get(category.parentId) ?? [];
      list.push(category);
      byParent.set(category.parentId, list);
    }
    const countFor = (id: string): number =>
      (countById.get(id) ?? 0) +
      (byParent.get(id) ?? []).reduce((sum, child) => sum + countFor(child.id), 0);
    const build = (parentId: string | null): CategoryNode[] =>
      (byParent.get(parentId) ?? []).map((c) => ({
        id: c.id,
        parentId: c.parentId,
        slug: c.slug,
        nameFa: c.nameFa,
        nameEn: c.nameEn,
        sortOrder: c.sortOrder,
        children: build(c.id),
        productCount: countFor(c.id),
      }));
    return build(null);
  }

  async getCategoryAncestors(slug: string): Promise<CategoryDTO[]> {
    const tree = await this.getCategoryTree();
    return ancestorChain(tree, slug);
  }

  async getVendorById(id: string): Promise<VendorDTO | null> {
    const vendor = await this.prisma.vendorProfile.findUnique({ where: { id } });
    return vendor ? toVendorDTO(vendor) : null;
  }

  async getVendors(): Promise<VendorDTO[]> {
    const vendors = await this.prisma.vendorProfile.findMany({
      where: { status: "APPROVED" },
      orderBy: { shopName: "asc" },
    });
    return vendors.map(toVendorDTO);
  }

  async getRelatedProducts(product: ProductDTO, limit = 4): Promise<ProductDTO[]> {
    const items = await this.prisma.product.findMany({
      where: { categoryId: product.categoryId, status: "PUBLISHED", id: { not: product.id } },
      orderBy: [{ rating: "desc" }],
      take: limit,
      include: productImagesInclude,
    });
    return items.map(toProductDTOWithImages);
  }

  async getReviews(productId: string): Promise<ReviewDTO[]> {
    const reviews = await this.prisma.review.findMany({
      where: { productId, status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    // Review has no author name on the model; the demo seed uses the
    // deterministic generator until real user names exist.
    return reviews.map((r, i) => ({
      id: r.id,
      author: `خریدار ${i + 1}`,
      rating: r.rating,
      text: r.text,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}

// ---------------------------------------------------------------------------
// Factory — the only entry point pages use
// ---------------------------------------------------------------------------

/** Prisma when DATABASE_URL is set, otherwise the seed adapter. */
export function getCatalogRepository(): CatalogRepository {
  const prisma = getPrismaClient();
  if (prisma) return new PrismaCatalogRepository(prisma);
  return new SeedCatalogRepository();
}

/** Which adapter is active — shown in README/docs, never a secret. */
export function getCatalogDataSource(): "prisma" | "seed" {
  return getPrismaClient() ? "prisma" : "seed";
}
