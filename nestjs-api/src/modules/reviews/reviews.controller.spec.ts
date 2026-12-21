import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRole, ReviewStatus, User, UserStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/roles.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { AdminReviewsController } from './admin-reviews.controller';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';
import { VendorReviewsController } from './vendor-reviews.controller';

describe('Reviews Controllers', () => {
  let controller: ReviewsController;
  let vendorController: VendorReviewsController;
  let adminController: AdminReviewsController;
  let reviewsServiceMock: {
    upsertReview: jest.Mock;
    findByUser: jest.Mock;
    findByProduct: jest.Mock;
    getAggregates: jest.Mock;
    getEligibility: jest.Mock;
    findByVendor: jest.Mock;
    findAllAdmin: jest.Mock;
    updateStatus: jest.Mock;
  };

  const mockUser = {
    id: 'buyer-1',
    email: 'buyer@example.com',
    name: 'Buyer',
  } as User;

  const mockAdmin: AuthenticatedUser = {
    id: 'admin-1',
    sub: 'admin-1',
    email: 'admin@example.com',
    name: 'Admin',
    role: PlatformRole.platform_admin,
    platformRole: PlatformRole.platform_admin,
    status: UserStatus.active,
  };

  beforeEach(async () => {
    reviewsServiceMock = {
      upsertReview: jest.fn(),
      findByUser: jest.fn(),
      findByProduct: jest.fn(),
      getAggregates: jest.fn(),
      getEligibility: jest.fn(),
      findByVendor: jest.fn(),
      findAllAdmin: jest.fn(),
      updateStatus: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        ReviewsController,
        VendorReviewsController,
        AdminReviewsController,
      ],
      providers: [{ provide: ReviewsService, useValue: reviewsServiceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(VendorPermissionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PlatformRolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ReviewsController>(ReviewsController);
    vendorController = module.get<VendorReviewsController>(
      VendorReviewsController,
    );
    adminController = module.get<AdminReviewsController>(
      AdminReviewsController,
    );
  });

  it('delegates review creation/upsert with user id and dto', async () => {
    const dto = {
      productId: 'prod-1',
      orderItemId: 'oi-1',
      rating: 5,
      title: 'Great',
    };
    reviewsServiceMock.upsertReview.mockResolvedValue({ id: 'rev-1', ...dto });

    const res = await controller.upsertReview(mockUser, dto);

    expect(reviewsServiceMock.upsertReview).toHaveBeenCalledWith(
      'buyer-1',
      dto,
    );
    expect(res).toEqual({ id: 'rev-1', ...dto });
  });

  it('delegates eligibility lookup with user id and productId', async () => {
    reviewsServiceMock.getEligibility.mockResolvedValue({
      isEligible: true,
      orderItemId: 'oi-1',
      existingReview: null,
    });

    const res = await controller.getEligibility(mockUser, 'prod-1');

    expect(reviewsServiceMock.getEligibility).toHaveBeenCalledWith(
      'buyer-1',
      'prod-1',
    );
    expect(res).toEqual({
      isEligible: true,
      orderItemId: 'oi-1',
      existingReview: null,
    });
  });

  it('delegates vendor moderation updateStatus with vendorId', async () => {
    const dto = { status: ReviewStatus.flagged };
    reviewsServiceMock.updateStatus.mockResolvedValue({
      id: 'rev-1',
      status: ReviewStatus.flagged,
    });

    const res = await vendorController.updateStatus('vendor-1', 'rev-1', dto);

    expect(reviewsServiceMock.updateStatus).toHaveBeenCalledWith(
      'rev-1',
      dto,
      'vendor-1',
    );
    expect(res).toEqual({ id: 'rev-1', status: ReviewStatus.flagged });
  });

  it('delegates admin moderation updateStatus with actorId and undefined vendorId', async () => {
    const dto = { status: ReviewStatus.removed, reason: 'Policy violation' };
    reviewsServiceMock.updateStatus.mockResolvedValue({
      id: 'rev-1',
      status: ReviewStatus.removed,
    });

    const res = await adminController.updateStatus(mockAdmin, 'rev-1', dto);

    expect(reviewsServiceMock.updateStatus).toHaveBeenCalledWith(
      'rev-1',
      dto,
      undefined,
      'admin-1',
    );
    expect(res).toEqual({ id: 'rev-1', status: ReviewStatus.removed });
  });
});
