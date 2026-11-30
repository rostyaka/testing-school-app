import request from "supertest";
import { Role } from "@prisma/client";
import { createTestApp, TestApp } from "./setup";
import { createCategory, createProduct, createUser, loginAs } from "./factories";

describe("adding a product", () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    await app.prisma.product.deleteMany();
    await app.prisma.category.deleteMany();
    await app.prisma.user.deleteMany();
    await createCategory(app.prisma, { id: "cat_tools", slug: "tools", name: "Tools" });
    await createCategory(app.prisma, { id: "cat_paper", slug: "paper", name: "Paper" });
    await createUser(app.prisma, { id: "usr_admin", email: "admin@example.com", role: Role.ADMIN });
    await createUser(app.prisma, { id: "usr_sam", email: "sam@example.com", role: Role.USER });
  });

  const lamp = {
    slug: "desk-lamp",
    name: "Desk lamp",
    description: "A lamp for a desk.",
    priceCents: 3450,
    discountPercent: 20,
    stock: 25,
    categories: ["tools", "paper"],
  };

  const asAdmin = async () => (await loginAs(app, "admin@example.com", "Password123!")).cookies;

  it("lets an administrator add a product, which the catalogue then lists", async () => {
    const cookies = await asAdmin();

    const res = await request(app.server).post("/products").set("Cookie", cookies).send(lamp).expect(201);

    expect(res.body).toMatchObject({
      id: "prd_desk_lamp",
      slug: "desk-lamp",
      name: "Desk lamp",
      description: "A lamp for a desk.",
      priceCents: 3450,
      discountPercent: 20,
      // 3450 cents less 20% (690 cents) — worked out by hand.
      effectivePriceCents: 2760,
      imageUrl: "/product-image/desk-lamp",
      stock: 25,
    });
    expect(res.body.categories).toEqual(
      expect.arrayContaining([
        { id: "cat_tools", slug: "tools", name: "Tools" },
        { id: "cat_paper", slug: "paper", name: "Paper" },
      ]),
    );

    const listed = await request(app.server).get("/products?q=desk").expect(200);
    expect(listed.body.items).toEqual([res.body]);
  });

  it("defaults to no sale and no categories", async () => {
    const cookies = await asAdmin();
    const { discountPercent: _sale, categories: _categories, ...plain } = lamp;

    const res = await request(app.server).post("/products").set("Cookie", cookies).send(plain).expect(201);

    expect(res.body.discountPercent).toBe(0);
    expect(res.body.effectivePriceCents).toBe(3450);
    expect(res.body.categories).toEqual([]);
  });

  it("answers 401 to a visitor who is not signed in, and adds nothing", async () => {
    const res = await request(app.server).post("/products").send(lamp).expect(401);

    expect(res.body.code).toBe("UNAUTHENTICATED");
    expect(await app.prisma.product.count()).toBe(0);
  });

  it("answers 403 to a signed-in user who is not an administrator, and adds nothing", async () => {
    const { cookies } = await loginAs(app, "sam@example.com", "Password123!");

    const res = await request(app.server).post("/products").set("Cookie", cookies).send(lamp).expect(403);

    expect(res.body.code).toBe("FORBIDDEN");
    expect(await app.prisma.product.count()).toBe(0);
  });

  it("answers 409 on a slug that is already taken, and keeps the existing product", async () => {
    await createProduct(app.prisma, { id: "prd_old_lamp", slug: "desk-lamp", name: "Old lamp", priceCents: 999 });
    const cookies = await asAdmin();

    const res = await request(app.server).post("/products").set("Cookie", cookies).send(lamp).expect(409);

    expect(res.body).toMatchObject({ code: "SLUG_TAKEN", fieldErrors: { slug: expect.any(Array) } });
    const existing = await app.prisma.product.findUniqueOrThrow({ where: { slug: "desk-lamp" } });
    expect(existing).toMatchObject({ name: "Old lamp", priceCents: 999 });
  });

  it("answers 400 naming the category that does not exist, and adds nothing", async () => {
    const cookies = await asAdmin();

    const res = await request(app.server)
      .post("/products")
      .set("Cookie", cookies)
      .send({ ...lamp, categories: ["tools", "garden"] })
      .expect(400);

    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(res.body.fieldErrors.categories[0]).toContain("garden");
    expect(await app.prisma.product.count()).toBe(0);
  });

  it("answers 400 with the field at fault when the body is invalid", async () => {
    const cookies = await asAdmin();

    const res = await request(app.server)
      .post("/products")
      .set("Cookie", cookies)
      .send({ ...lamp, priceCents: 0 })
      .expect(400);

    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(Object.keys(res.body.fieldErrors)).toEqual(["priceCents"]);
  });
});
