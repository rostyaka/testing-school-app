import { Catalogue } from './page/catalogue.page';
import { Cart } from './page/cart.page';
import { PageHolder } from './abstract-classes'; 

export class Application extends PageHolder {
    catalogue = new Catalogue(this.page);
    cart = new Cart(this.page);
}