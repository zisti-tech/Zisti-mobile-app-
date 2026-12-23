import type { NextFunction, Request, Response } from 'express';
import type { AppConfig } from '../config/env';
import type { AdminRepository } from '../repositories/adminRepository';
import { AppError } from '../types/errors';
import { verifyAccessToken } from '../utils/partnerCrypto';

export interface AuthenticatedAdminContext {
  adminId: string;
  sessionId: string;
  email: string;
  fullName: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    adminAuth?: AuthenticatedAdminContext;
  }
}

export function createAdminAuthMiddleware(
  config: Pick<AppConfig, 'jwtSecret'>,
  adminRepo: AdminRepository,
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        await adminRepo.recordAuditLog({
          actorId: null,
          actorRole: 'ANONYMOUS',
          action: 'UNAUTHORIZED_ADMIN_ACCESS',
          metadata: { method: req.method, path: req.originalUrl },
        });
        throw new AppError(401, 'UNAUTHORIZED', 'Admin authentication token is required.');
      }

      const token = authHeader.slice('Bearer '.length).trim();
      const claims = verifyAccessToken(token, config.jwtSecret);

      if (claims.role !== 'ADMIN') {
        await adminRepo.recordAuditLog({
          actorId: claims.sub,
          actorRole: 'PARTNER',
          action: 'UNAUTHORIZED_ADMIN_ACCESS',
          metadata: { method: req.method, path: req.originalUrl },
        });
        throw new AppError(
          403,
          'ADMIN_REQUIRED',
          'Administrator privileges are required for this resource.',
        );
      }

      const session = await adminRepo.findAdminSessionById(claims.sessionId);
      if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
        throw new AppError(401, 'UNAUTHORIZED', 'Admin session has expired or been revoked.');
      }

      const admin = await adminRepo.findAdminById(claims.sub);
      if (!admin || !admin.isActive) {
        throw new AppError(403, 'ADMIN_DISABLED', 'Administrator account is inactive.');
      }

      req.adminAuth = {
        adminId: admin.id,
        sessionId: session.id,
        email: admin.email,
        fullName: admin.fullName,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
