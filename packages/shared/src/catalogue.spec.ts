import {
  addToCartSchema,
  catalogueQuerySchema,
  createProductSchema,
  updateCartLineSchema,
} from "./catalogue";

describe("catalogueQuerySchema", () => {
  it("defaults to the first page sorted by name", () => {
    expect(catalogueQuerySchema.parse({})).toEqual({ sort: "name_asc", page: 1 });
  });

  it("reads the numbers a query string carries as text", () => {
    const query = catalogueQuerySchema.parse({ page: "3", minPrice: "500", maxPrice: "2000" });
    expect(query.page).toBe(3);
    expect(query.minPrice).toBe(500);
    expect(query.maxPrice).toBe(2000);
  });

  it("treats a blank filter as absent rather than as zero", () => {
    const query = catalogueQuerySchema.parse({ q: "", category: "", minPrice: "", page: "" });
    expect(query.q).toBeUndefined();
    expect(query.category).toBeUndefined();
    expect(query.minPrice).toBeUndefined();
    expect(query.page).toBe(1);
  });

  it("rejects a page below 1", () => {
    const result = catalogueQuerySchema.safeParse({ page: "0" });
    expect(result.success).toBe(false);
  });

  it("rejects a sort it does not offer", () => {
    const result = catalogueQuerySchema.safeParse({ sort: "price_sideways" });
    expect(result.success).toBe(false);
  });
});

describe("addToCartSchema", () => {
  it("defaults to one item", () => {
    expect(addToCartSchema.parse({ productId: "prd_1" })).toEqual({ productId: "prd_1", quantity: 1 });
  });

  it("rejects a quantity below 1", () => {
    const result = addToCartSchema.safeParse({ productId: "prd_1", quantity: 0 });
    expect(result.success).toBe(false);
    expect(result.success === false && result.error.issues[0].message).toBe("Quantity must be at least 1");
  });

  it("rejects a fractional quantity", () => {
    expect(addToCartSchema.safeParse({ productId: "prd_1", quantity: 1.5 }).success).toBe(false);
  });
});

describe("updateCartLineSchema", () => {
  it("accepts 0, which empties the line", () => {
    expect(updateCartLineSchema.parse({ quantity: 0 })).toEqual({ quantity: 0 });
  });

  it("rejects a negative quantity", () => {
    expect(updateCartLineSchema.safeParse({ quantity: -1 }).success).toBe(false);
  });
});

describe("createProductSchema", () => {
  const lamp = {
    slug: "desk-lamp",
    name: "Desk lamp",
    description: "A lamp for a desk.",
    priceCents: 3450,
    stock: 25,
  };

  it("defaults to no sale and no categories", () => {
    expect(createProductSchema.parse(lamp)).toEqual({ ...lamp, discountPercent: 0, categories: [] });
  });

  it.each(["Desk-lamp", "desk_lamp", "desk--lamp", "-desk", "desk lamp"])(
    "rejects the slug %p",
    (slug) => {
      expect(createProductSchema.safeParse({ ...lamp, slug }).success).toBe(false);
    },
  );

  it("accepts a price of 1 cent and rejects 0", () => {
    expect(createProductSchema.safeParse({ ...lamp, priceCents: 1 }).success).toBe(true);
    expect(createProductSchema.safeParse({ ...lamp, priceCents: 0 }).success).toBe(false);
  });

  it("rejects a price that is not a whole number of cents, or is text", () => {
    expect(createProductSchema.safeParse({ ...lamp, priceCents: 34.5 }).success).toBe(false);
    expect(createProductSchema.safeParse({ ...lamp, priceCents: "3450" }).success).toBe(false);
  });

  it("accepts a discount from 0 to 99 percent and nothing outside it", () => {
    expect(createProductSchema.safeParse({ ...lamp, discountPercent: 0 }).success).toBe(true);
    expect(createProductSchema.safeParse({ ...lamp, discountPercent: 99 }).success).toBe(true);
    expect(createProductSchema.safeParse({ ...lamp, discountPercent: 100 }).success).toBe(false);
    expect(createProductSchema.safeParse({ ...lamp, discountPercent: -1 }).success).toBe(false);
  });

  it("accepts zero stock and rejects negative stock", () => {
    expect(createProductSchema.safeParse({ ...lamp, stock: 0 }).success).toBe(true);
    expect(createProductSchema.safeParse({ ...lamp, stock: -1 }).success).toBe(false);
  });

  it("rejects a category listed twice", () => {
    const result = createProductSchema.safeParse({ ...lamp, categories: ["books", "books"] });
    expect(result.success).toBe(false);
  });

  it("requires a name, a description, a price and a stock", () => {
    const result = createProductSchema.safeParse({ slug: "desk-lamp", name: "  " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(result.error.flatten().fieldErrors).sort()).toEqual([
        "description",
        "name",
        "priceCents",
        "stock",
      ]);
    }
  });
});
