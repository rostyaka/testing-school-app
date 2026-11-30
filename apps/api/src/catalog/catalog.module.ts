import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AdminGuard } from "../auth/admin.guard";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";

@Module({
  // For JwtAuthGuard and the JwtService it depends on: adding a product
  // requires a signed-in administrator.
  imports: [AuthModule],
  controllers: [CatalogController],
  providers: [CatalogService, AdminGuard],
})
export class CatalogModule {}
