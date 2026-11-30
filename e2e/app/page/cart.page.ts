import {AppPage} from "../abstract-classes";
import {expect} from "@playwright/test";

export class Cart extends AppPage {
    private readonly heading = this.page.getByRole("heading", { name: "Your cart" });
    async open(): Promise<void> {
        await this.page.goto("/cart");
        await this.expectLoaded();
    }

    async expectLoaded(message?: string): Promise<void> {
        await expect(this.heading).toBeVisible();
    }

    async expectProductVisible(productName: string, price: string): Promise<void> {
        const card = this.page.getByRole("listitem").filter({ hasText: productName });
        await expect(card).toBeVisible();
        await expect(card.getByTestId("cart-line-payable").getByText(price)).toBeVisible();
    }
}   