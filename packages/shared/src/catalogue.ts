import { z } from "zod";

export const SORT_OPTIONS = ["name_asc", "price_asc", "price_desc"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

/**
 * A query string carries everything as text, and an unset filter arrives as
 * an empty value rather than as a missing key — `?minPrice=&sort=` is what a
 * form with blank fields submits. `Number("")` is 0, not NaN, so a bare
 * `z.coerce.number()` would read a blank minimum price as "at least 0 cents"
 * and quietly change what was asked for. Blank means absent.
 */
const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalText = z.preprocess(blankToUndefined, z.string().trim().min(1).optional());

const optionalCents = z.preprocess(
  blankToUndefined,
  z.coerce
    .number()
    .int("Enter a whole number of cents")
    .min(0, "Prices cannot be negative")
    .optional(),
);

export const catalogueQuerySchema = z.object({
  q: optionalText,
  category: optionalText,
  minPrice: optionalCents,
  maxPrice: optionalCents,
  sort: z.preprocess(blankToUndefined, z.enum(SORT_OPTIONS).default("name_asc")),
  page: z.preprocess(
    blankToUndefined,
    z.coerce.number().int("Page must be a whole number").min(1, "Page must be at least 1").default(1),
  ),
});

export const addToCartSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .default(1),
});

// Unlike an add, an update accepts 0: it is how a line is emptied from the
// cart page's quantity control, and the API removes the line rather than
// storing a line of nothing.
export const updateCartLineSchema = z.object({
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(0, "Quantity cannot be negative"),
});

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * A product an administrator adds to the catalogue. The body is JSON, so
 * numbers arrive as numbers and are not coerced: `"3450"` for a price is a
 * client bug worth hearing about, not something to guess at. The image is
 * not part of it — cover art is drawn from the slug (`/product-image/:slug`).
 */
export const createProductSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required")
    .max(80, "Use at most 80 characters")
    .regex(SLUG_PATTERN, "Use lowercase letters, digits and single hyphens"),
  name: z.string().trim().min(1, "Name is required").max(120, "Use at most 120 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(2000, "Use at most 2000 characters"),
  priceCents: z
    .number({ invalid_type_error: "Enter a whole number of cents" })
    .int("Enter a whole number of cents")
    .min(1, "Price must be at least 1 cent"),
  // 100% off would make the product free, which is not a sale.
  discountPercent: z
    .number({ invalid_type_error: "Enter a whole percentage" })
    .int("Enter a whole percentage")
    .min(0, "A discount cannot be negative")
    .max(99, "A discount is at most 99%")
    .default(0),
  stock: z
    .number({ invalid_type_error: "Enter a whole number" })
    .int("Enter a whole number")
    .min(0, "Stock cannot be negative"),
  // Category slugs, as GET /categories lists them.
  categories: z
    .array(z.string().trim().min(1))
    .default([])
    .refine((slugs) => new Set(slugs).size === slugs.length, "List each category once"),
});

export type CatalogueQuery = z.infer<typeof catalogueQuerySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type AddToCartInput = z.infer<typeof addToCartSchema>;
export type UpdateCartLineInput = z.infer<typeof updateCartLineSchema>;
