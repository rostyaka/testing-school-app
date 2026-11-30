import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from "@nestjs/common";
import {
  catalogueQuerySchema,
  CatalogueQuery,
  createProductSchema,
  CreateProductInput,
} from "@school/shared";
import { AdminGuard } from "../auth/admin.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { CataloguePage, CategoryView, CatalogService, ProductView } from "./catalog.service";

// The catalogue is public: a visitor browses it before they have an account,
// and their cart is waiting for them if they make one. Changing it is not:
// only an administrator adds products.
@Controller()
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get("products")
  list(
    @Query(new ZodValidationPipe(catalogueQuerySchema)) query: CatalogueQuery,
  ): Promise<CataloguePage> {
    return this.catalogService.list(query);
  }

  @Post("products")
  @HttpCode(201)
  @UseGuards(JwtAuthGuard, AdminGuard)
  create(
    @Body(new ZodValidationPipe(createProductSchema)) body: CreateProductInput,
  ): Promise<ProductView> {
    return this.catalogService.create(body);
  }

  @Get("categories")
  listCategories(): Promise<CategoryView[]> {
    return this.catalogService.listCategories();
  }
}
