import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Role } from "@prisma/client";
import { AppError } from "../common/error-response";

/**
 * Lets through only a signed-in administrator. It reads the user that
 * `JwtAuthGuard` put on the request, so it must come after that guard:
 * `@UseGuards(JwtAuthGuard, AdminGuard)`. A visitor with no session is
 * therefore answered 401 by the first guard, and a signed-in non-admin 403
 * by this one.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest().user;

    if (user?.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Only an administrator may do this", 403);
    }
    return true;
  }
}
