import { randomUUID } from "node:crypto";
import { APIRequestContext, expect, test as playwrightTest } from "@playwright/test";
import { PrismaClient, Product } from "@prisma/client";
import { CatalogService, ProductView } from "@school/api/src/catalog/catalog.service";
import { PrismaService } from "@school/api/src/prisma/prisma.service";
import { createProductSchema } from "@school/shared";
import { Application } from "../app";

// The database the running API reads — the same default as
// `apps/api/.env.example`, overridable like WEB_URL and MAILDEV_URL are.
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://school:school@localhost:5432/school";

// The API the web app talks to — the same default as `apps/web/lib/api.ts`.
const API_URL = process.env.API_URL ?? "http://localhost:4000";

// The seeded administrator (see `apps/api/prisma/demo-accounts.ts`).
const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "Password123!";

// The cookie the API issues to a signed-out browser once it has a cart
// (see `apps/api/src/cart/cart-cookie.ts`).
const CART_COOKIE = "cart_token";

/**
 * Every field a test asserts on — the name and the price — is passed in, not
 * defaulted, so the expectation in the test is the same number the test put
 * in the database.
 */
export type NewProduct = {
  name: string;
  priceCents: number;
  discountPercent?: number;
  stock?: number;
};

/** What `createProductViaApi` sends on top of `NewProduct`: category slugs. */
export type NewApiProduct = NewProduct & {
  categories?: string[];
};

/** A product as `POST /products` returns it — the shape `GET /products` lists. */
export type ApiProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  discountPercent: number;
  effectivePriceCents: number;
  imageUrl: string;
  stock: number;
  categories: { id: string; slug: string; name: string }[];
};

type WorkerFixtures = {
  db: PrismaClient;
  catalogService: CatalogService;
};

type TestFixtures = {
  unauthenticatedApp: Application;
  createProduct: (input: NewProduct) => Promise<Product>;
  adminApi: APIRequestContext;
  createProductViaApi: (input: NewApiProduct) => Promise<ApiProduct>;
  createProductViaService: (input: NewApiProduct) => Promise<ProductView>;
};

export const test = playwrightTest.extend<TestFixtures, WorkerFixtures>({
  db: [
    async ({}, use) => {
      const db = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });
      await db.$connect();
      await use(db);
      await db.$disconnect();
    },
    { scope: "worker" },
  ],

  /**
   * The API's own `CatalogService`, imported from `@school/api` and built by
   * hand rather than by Nest: it needs nothing but a `PrismaService`, which
   * is a `PrismaClient` pointed at the database the running API reads.
   */
  catalogService: [
    async ({}, use) => {
      const prisma = new PrismaService({ datasources: { db: { url: DATABASE_URL } } });
      await prisma.$connect();
      await use(new CatalogService(prisma));
      await prisma.$disconnect();
    },
    { scope: "worker" },
  ],

  /**
   * A signed-out visitor. Whatever cart the API opened for this browser is
   * removed afterwards, so guest carts do not pile up run after run.
   */
  unauthenticatedApp: async ({ page, context, db }, use) => {
    await use(new Application(page));

    const cartTokens = (await context.cookies())
      .filter((cookie) => cookie.name === CART_COOKIE)
      .map((cookie) => cookie.value);
    if (cartTokens.length > 0) {
      await db.cart.deleteMany({ where: { token: { in: cartTokens } } });
    }
  },

  /**
   * Inserts a product the test owns and deletes it when the test ends, pass
   * or fail. Its id, slug and a suffix on its name are unique per call, so it
   * never collides with the seeded catalogue or with a row an interrupted run
   * left behind. Deleting the product cascades to any cart line holding it.
   */
  createProduct: async ({ db }, use) => {
    const createdIds: string[] = [];

    await use(async (input) => {
      const suffix = randomUUID().slice(0, 8);
      const id = `e2e_${suffix}`;
      const product = await db.product.create({
        data: {
          id,
          slug: id,
          name: `${input.name} ${suffix}`,
          description: `${input.name} created by an end-to-end test`,
          priceCents: input.priceCents,
          discountPercent: input.discountPercent ?? 0,
          imageUrl: "/product-placeholder.svg",
          stock: input.stock ?? 10,
        },
      });
      createdIds.push(product.id);
      return product;
    });

    if (createdIds.length > 0) {
      await db.product.deleteMany({ where: { id: { in: createdIds } } });
    }
  },

  /**
   * An API client signed in as the seeded administrator. Signing in stores
   * the session cookies on this context, so every later request carries the
   * admin's access token. One sign-in per test: the access token lives only
   * 15 minutes, which a whole worker can outlast.
   */
  adminApi: async ({ playwright }, use) => {
    const api = await playwright.request.newContext({ baseURL: API_URL });
    const login = await api.post("/auth/login", {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(login.status(), `signing in as ${ADMIN_EMAIL}`).toBe(200);

    await use(api);
    await api.dispose();
  },

  /**
   * Adds a product through `POST /products` as the administrator, so it goes
   * through the same validation as any product the app accepts, and deletes
   * it when the test ends. There is no endpoint for deleting a product, so
   * that part goes to the database. Slug and name get the same unique suffix
   * as `createProduct`.
   */
  createProductViaApi: async ({ adminApi, db }, use) => {
    const createdIds: string[] = [];

    await use(async (input) => {
      const suffix = randomUUID().slice(0, 8);
      const res = await adminApi.post("/products", {
        data: {
          slug: `e2e-${suffix}`,
          name: `${input.name} ${suffix}`,
          description: `${input.name} created by an end-to-end test`,
          priceCents: input.priceCents,
          discountPercent: input.discountPercent ?? 0,
          stock: input.stock ?? 10,
          categories: input.categories ?? [],
        },
      });
      expect(res.status(), `POST /products: ${await res.text()}`).toBe(201);

      const product = (await res.json()) as ApiProduct;
      createdIds.push(product.id);
      return product;
    });

    if (createdIds.length > 0) {
      await db.product.deleteMany({ where: { id: { in: createdIds } } });
    }
  },

  /**
   * Adds a product by calling `CatalogService.create` in this process — the
   * code `POST /products` runs, without HTTP or a sign-in. The input is parsed
   * with the same `createProductSchema` the controller's pipe applies, so the
   * service sees what it would see behind the endpoint. Deletes the product
   * when the test ends; slug and name get the same unique suffix as the other
   * product fixtures.
   */
  createProductViaService: async ({ catalogService, db }, use) => {
    const createdIds: string[] = [];

    await use(async (input) => {
      const suffix = randomUUID().slice(0, 8);
      const product = await catalogService.create(
        createProductSchema.parse({
          slug: `e2e-${suffix}`,
          name: `${input.name} ${suffix}`,
          description: `${input.name} created by an end-to-end test`,
          priceCents: input.priceCents,
          discountPercent: input.discountPercent,
          stock: input.stock ?? 10,
          categories: input.categories,
        }),
      );
      createdIds.push(product.id);
      return product;
    });

    if (createdIds.length > 0) {
      await db.product.deleteMany({ where: { id: { in: createdIds } } });
    }
  },
});
