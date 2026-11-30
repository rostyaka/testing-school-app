import { test } from "./fixture/test";

// The product is created for this test alone: 3450 cents, not on sale, so
// the price the catalogue shows, the price the cart shows and the total are
// all $34.50. The fixture deletes it, and the guest cart, afterwards.
const PRICE_CENTS = 3450;
const PRICE = "$34.50";

test("browse the catalogue and put something in the cart", async ({
  createProductViaService,
  unauthenticatedApp: { catalogue, cart },
}) => {
  const product = await createProductViaService({ name: "Laptop", priceCents: PRICE_CENTS });

  await catalogue.open();
  await catalogue.expectLoaded();
  await catalogue.searchForProduct(product.name);

  const card = await catalogue.getProductCard(product.name);

  await catalogue.expectProductCardVisible(card, PRICE);

  await catalogue.addProductToCart(card);

  await cart.open();
  await cart.expectProductVisible(product.name, PRICE);
});
