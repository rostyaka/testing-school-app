import { test as playwrightTest } from '@playwright/test';
import { Application } from '../app';

type WorkerFixtures = {
//   db: Db;
};

type TestFixtures = {
  unauthenticatedApp: Application;
};

export const test = playwrightTest.extend<TestFixtures, WorkerFixtures>({
    unauthenticatedApp: async ({ page }, use) => {
        const app = new Application(page);
        await use(app);
        // Cleanup code can go here if needed
    },
})