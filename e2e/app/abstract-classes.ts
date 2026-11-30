import { Page } from '@playwright/test';
import { LoadableComponent } from './declaration/loadable-component';
export abstract class PageHolder {
    constructor(protected readonly page: Page) { }
}

export abstract class AppPage extends PageHolder implements LoadableComponent {
    abstract expectLoaded(message?: string): Promise<void>;
}