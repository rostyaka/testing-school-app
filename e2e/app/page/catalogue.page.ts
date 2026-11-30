import { AppPage } from "../abstract-classes";
import { expect, Locator } from "@playwright/test";

export class Catalogue extends AppPage {

    private readonly searchInput = this.page.getByTestId("catalogue-search");
    private readonly heading = this.page.getByRole("heading", { name: "Catalogue" });

    async open(): Promise<void> {
        await this.page.goto("/catalogue");
    }

    async searchForProduct(productName: string): Promise<void> {
        await this.searchInput.fill(productName);
    }

    async expectLoaded(message?: string): Promise<void> {
        await expect(this.heading).toBeVisible();
    }

    async searchProduct(productName: string): Promise<void> {
        await this.searchInput.fill(productName);
    }

    async getProductCard(productName: string): Promise<Locator> {
        return this.page.getByRole("listitem").filter({ hasText: productName });
    }

    async expectProductCardVisible(card: Locator, price: string): Promise<void> {
        await expect(card).toBeVisible();
        await expect(card.getByText(price)).toBeVisible();
    }   

    async addProductToCart(card: Locator): Promise<void> {
        await card.getByRole("button", { name: "Add to cart" }).click();
        await expect(card.getByText("In your cart: 1")).toBeVisible();
        await expect(this.page.getByRole("link", { name: "Cart (1)" })).toBeVisible();
    }
}