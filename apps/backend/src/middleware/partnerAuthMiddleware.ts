import type { NextFunction, Request, Response } from 'express';
import type { AppConfig } from '../config/env';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';
import { AppError } from '../types/errors';
import { PartnerAccountStatus, verifyAccessToken } from '../utils/partnerCrypto';

export interface AuthenticatedPartnerContext {
  partnerId: string;
  sessionId: string;
  role: 'PARTNER' | 'ADMIN';
  accountStatus: PartnerAccountStatus;
}

declare module 'express-serve-static-core' {
  interface Request {
    partnerAuth?: AuthenticatedPartnerContext;
  }
}

export function createPartnerAuthMiddleware(
  config: Pick<AppConfig, 'jwtSecret'>,
  repo: PartnerAuthRepository,
  options: { allowRejected?: boolean } = {},
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.');
      }

      const token = authHeader.slice('Bearer '.length).trim();
      const claims = verifyAccessToken(token, config.jwtSecret);

      const session = await repo.findSessionById(claims.sessionId);
      if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
        throw new AppError(401, 'UNAUTHORIZED', 'Session has expired or been revoked.');
      }

      const partner = await repo.findPartnerById(claims.sub);
      if (!partner) {
        throw new AppError(401, 'UNAUTHORIZED', 'Partner account not found.');
      }
      if (
        partner.accountStatus === 'SUSPENDED' ||
        (!options.allowRejected && partner.accountStatus === 'REJECTED')
      ) {
        throw new AppError(403, 'ACCOUNT_RESTRICTED', 'Partner account is not permitted to access this resource.');
      }

      req.partnerAuth = {
        partnerId: partner.id,
        sessionId: session.id,
        role: claims.role,
        accountStatus: partner.accountStatus,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireApprovedPartner(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.partnerAuth) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
  }
  if (req.partnerAuth.accountStatus !== 'APPROVED') {
    return next(
      new AppError(
        403,
        'PARTNER_NOT_APPROVED',
        'Only approved delivery partners can access operational delivery features.',
      ),
    );
  }
  next();
}

export function requireAdminRole(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.partnerAuth) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
  }
  if (req.partnerAuth.role !== 'ADMIN') {
    return next(
      new AppError(
        403,
        'ADMIN_REQUIRED',
        'Administrator privileges are required for this action.',
      ),
    );
  }
  next();
}
