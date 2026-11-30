import { randomUUID } from "node:crypto";
import { test as playwrightTest } from "@playwright/test";
import { PrismaClient, Product } from "@prisma/client";
import { Application } from "../app";

// The database the running API reads — the same default as
// `apps/api/.env.example`, overridable like WEB_URL and MAILDEV_URL are.
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://school:school@localhost:5432/school";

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

type WorkerFixtures = {
  db: PrismaClient;
};

type TestFixtures = {
  unauthenticatedApp: Application;
  createProduct: (input: NewProduct) => Promise<Product>;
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
});
