import { test } from "./fixture/test";

// Seeded: "Desk lamp" costs 3450 cents and is not on sale, so the price the
// catalogue shows, the price the cart shows and the total are all $34.50.
const PRODUCT = "Desk lamp";
const PRICE = "$34.50";


test("browse the catalogue and put something in the cart", async ({ unauthenticatedApp: { catalogue, cart } }) => {
  await catalogue.open();
  await catalogue.expectLoaded();
  await catalogue.searchForProduct(PRODUCT);

  const card = await catalogue.getProductCard(PRODUCT);

  await catalogue.expectProductCardVisible(card, PRICE);

  await catalogue.addProductToCart(card);

  await cart.open();
  await cart.expectProductVisible(PRODUCT, PRICE);
});
