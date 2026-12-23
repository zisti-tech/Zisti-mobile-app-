import { Router } from 'express';
import type { AppConfig } from '../config/env';
import { getDatabasePool, initDatabasePool } from '../database/pool';
import { DeliveryLifecycleService } from '../modules/deliveryLifecycle/deliveryLifecycleService';
import { AdminService } from '../modules/admin/adminService';
import { PartnerAuthService } from '../modules/partnerAuth/partnerAuthService';
import { PartnerDispatchService } from '../modules/partnerDispatch/partnerDispatchService';
import { PartnerEarningsService } from '../modules/partnerEarnings/partnerEarningsService';
import { PartnerNotificationService } from '../modules/partnerNotifications/partnerNotificationService';
import { PartnerOnboardingService } from '../modules/partnerOnboarding/partnerOnboardingService';
import { PartnerSupportService } from '../modules/partnerSupport/partnerSupportService';
import { AdminRepository, PgAdminRepository } from '../repositories/adminRepository';
import {
  DeliveryLifecycleRepository,
  PgDeliveryLifecycleRepository,
} from '../repositories/deliveryLifecycleRepository';
import {
  PartnerAuthRepository,
  PgPartnerAuthRepository,
} from '../repositories/partnerAuthRepository';
import {
  PartnerDispatchRepository,
  PgPartnerDispatchRepository,
} from '../repositories/partnerDispatchRepository';
import {
  PartnerEarningsRepository,
  PgPartnerEarningsRepository,
} from '../repositories/partnerEarningsRepository';
import {
  PartnerNotificationRepository,
  PgPartnerNotificationRepository,
} from '../repositories/partnerNotificationRepository';
import {
  PartnerOnboardingRepository,
  PgPartnerOnboardingRepository,
} from '../repositories/partnerOnboardingRepository';
import {
  PartnerSupportRepository,
  PgPartnerSupportRepository,
} from '../repositories/partnerSupportRepository';
import { createPrivateStorageService } from '../services/privateStorage';
import { createPushProvider } from '../services/pushProvider';
import { createSmsProvider } from '../services/smsProvider';
import { createSosDispatchProvider } from '../services/sosDispatchProvider';
import { AppError } from '../types/errors';
import { createAdminRouter } from './adminRoutes';
import { createDeliveryLifecycleRouter } from './deliveryLifecycleRoutes';
import { createHealthRouter } from './healthRoutes';
import { createPartnerAuthRouter } from './partnerAuthRoutes';
import { createPartnerAvailabilityRouter } from './partnerAvailabilityRoutes';
import { createPartnerDispatchRouter } from './partnerDispatchRoutes';
import { createPartnerEarningsRouter } from './partnerEarningsRoutes';
import { createPartnerNotificationRouter } from './partnerNotificationRoutes';
import { createPartnerOnboardingRouter } from './partnerOnboardingRoutes';
import { createPartnerPayoutRouter } from './partnerPayoutRoutes';
import {
  createAdminSupportRouter,
  createPartnerSupportRouter,
} from './partnerSupportRoutes';

export interface ApiV1Dependencies {
  partnerAuthRepo?: PartnerAuthRepository;
  partnerOnboardingRepo?: PartnerOnboardingRepository;
  partnerDispatchRepo?: PartnerDispatchRepository;
  deliveryLifecycleRepo?: DeliveryLifecycleRepository;
  partnerEarningsRepo?: PartnerEarningsRepository;
  partnerNotificationRepo?: PartnerNotificationRepository;
  partnerSupportRepo?: PartnerSupportRepository;
  adminRepo?: AdminRepository;
  nowProvider?: () => number;
}

const unconfiguredPartnerAuthRepo: PartnerAuthRepository = {
  async findPartnerByPhone() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async findPartnerById() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async createPartner() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async getLatestOtpChallenge() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async countRecentOtpChallenges() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async createOtpChallenge() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async incrementOtpAttempts() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async markOtpVerified() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async createSession() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async findSessionByRefreshHash() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async findSessionById() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async rotateSession() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
  async revokeSession() {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
  },
};

export function createApiV1Router(
  config: AppConfig,
  deps: ApiV1Dependencies = {},
): Router {
  const v1 = Router();
  v1.use(createHealthRouter(config));

  const pool =
    getDatabasePool() ??
    (config.databaseUrl ? initDatabasePool(config.databaseUrl) : null);
  const authRepo =
    deps.partnerAuthRepo ??
    (pool ? new PgPartnerAuthRepository(pool) : unconfiguredPartnerAuthRepo);
  const smsProvider = createSmsProvider(config);
  const authService = new PartnerAuthService(
    authRepo,
    smsProvider,
    config,
    deps.nowProvider,
  );

  v1.use('/partner/auth', createPartnerAuthRouter(config, authRepo, authService));

  const unconfiguredOnboardingRepo = new Proxy(
    {},
    {
      get() {
        return async () => {
          throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
        };
      },
    },
  ) as PartnerOnboardingRepository;

  const onboardingRepo =
    deps.partnerOnboardingRepo ??
    (pool ? new PgPartnerOnboardingRepository(pool) : unconfiguredOnboardingRepo);
  const storageService = createPrivateStorageService(config);
  const onboardingService = new PartnerOnboardingService(
    onboardingRepo,
    storageService,
    config,
  );
  v1.use(
    '/partner/onboarding',
    createPartnerOnboardingRouter(config, authRepo, onboardingService),
  );

  const unconfiguredDispatchRepo = new Proxy(
    {},
    {
      get() {
        return async () => {
          throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
        };
      },
    },
  ) as PartnerDispatchRepository;

  const dispatchRepo =
    deps.partnerDispatchRepo ??
    (pool ? new PgPartnerDispatchRepository(pool) : unconfiguredDispatchRepo);
  const dispatchService = new PartnerDispatchService(dispatchRepo, deps.nowProvider);

  v1.use(
    '/partner/availability',
    createPartnerAvailabilityRouter(config, authRepo, dispatchService),
  );
  v1.use(
    '/deliveries',
    createPartnerDispatchRouter(config, authRepo, dispatchService),
  );

  const unconfiguredLifecycleRepo = new Proxy(
    {},
    {
      get() {
        return async () => {
          throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
        };
      },
    },
  ) as DeliveryLifecycleRepository;

  const lifecycleRepo =
    deps.deliveryLifecycleRepo ??
    (pool ? new PgDeliveryLifecycleRepository(pool) : unconfiguredLifecycleRepo);
  const lifecycleService = new DeliveryLifecycleService(lifecycleRepo, deps.nowProvider);

  v1.use(
    '/deliveries',
    createDeliveryLifecycleRouter(config, authRepo, lifecycleService),
  );

  const unconfiguredEarningsRepo = new Proxy(
    {},
    {
      get() {
        return async () => {
          throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
        };
      },
    },
  ) as PartnerEarningsRepository;

  const earningsRepo =
    deps.partnerEarningsRepo ??
    (pool ? new PgPartnerEarningsRepository(pool) : unconfiguredEarningsRepo);
  const earningsService = new PartnerEarningsService(earningsRepo, deps.nowProvider);

  v1.use(
    '/earnings',
    createPartnerEarningsRouter(config, authRepo, earningsService),
  );
  v1.use(
    '/payouts',
    createPartnerPayoutRouter(config, authRepo, earningsService),
  );

  const unconfiguredAdminRepo = new Proxy(
    {},
    {
      get() {
        return async () => {
          throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
        };
      },
    },
  ) as AdminRepository;

  const adminRepo =
    deps.adminRepo ??
    (pool ? new PgAdminRepository(pool) : unconfiguredAdminRepo);
  const adminService = new AdminService(adminRepo, config, deps.nowProvider);

  v1.use('/admin', createAdminRouter(config, adminRepo, adminService));

  const unconfiguredNotificationRepo = new Proxy(
    {},
    {
      get() {
        return async () => {
          throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
        };
      },
    },
  ) as PartnerNotificationRepository;

  const notificationRepo =
    deps.partnerNotificationRepo ??
    (pool ? new PgPartnerNotificationRepository(pool) : unconfiguredNotificationRepo);
  const notificationService = new PartnerNotificationService(
    notificationRepo,
    createPushProvider(config.expoPushAccessToken),
    deps.nowProvider,
  );
  v1.use(
    '/partner/notifications',
    createPartnerNotificationRouter(config, authRepo, notificationService),
  );

  const unconfiguredSupportRepo = new Proxy(
    {},
    {
      get() {
        return async () => {
          throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database connection is not configured.');
        };
      },
    },
  ) as PartnerSupportRepository;

  const supportRepo =
    deps.partnerSupportRepo ??
    (pool ? new PgPartnerSupportRepository(pool) : unconfiguredSupportRepo);
  const supportService = new PartnerSupportService(
    supportRepo,
    createSosDispatchProvider(),
    deps.nowProvider,
  );
  v1.use(
    '/partner/support',
    createPartnerSupportRouter(config, authRepo, supportService),
  );
  v1.use(
    '/admin/support',
    createAdminSupportRouter(config, adminRepo, supportService),
  );
  return v1;
}
