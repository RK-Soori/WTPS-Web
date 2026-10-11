import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user || !user.role) {
      throw new ForbiddenException('User role not assigned.');
    }

    const userRole = (user.role || '').trim();

    // Admin has access to everything
    if (userRole.toLowerCase() === 'admin') {
      return true;
    }

    const hasRole = requiredRoles.some((role) => {
      const target = role.toLowerCase().trim();
      const current = userRole.toLowerCase();
      if (target === 'upper management' || target === 'business owner') {
        return current.includes('upper management') || current.includes('business owner');
      }
      return current === target;
    });

    if (!hasRole) {
      throw new ForbiddenException(`Access denied. Requires one of roles: ${requiredRoles.join(', ')}`);
    }

    return true;
  }
}
