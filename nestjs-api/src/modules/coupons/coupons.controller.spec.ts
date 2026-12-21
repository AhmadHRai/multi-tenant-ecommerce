import { Test, TestingModule } from '@nestjs/testing';
import { CouponType } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { CouponsController } from './coupons.controller';
import { CouponsService } from './coupons.service';

describe('CouponsController', () => {
  let controller: CouponsController;
  let couponsServiceMock: {
    create: jest.Mock;
    findAll: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(async () => {
    couponsServiceMock = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CouponsController],
      providers: [{ provide: CouponsService, useValue: couponsServiceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(VendorPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<CouponsController>(CouponsController);
  });

  it('delegates create with vendorId and dto', async () => {
    const dto = { code: 'WELCOME10', type: CouponType.percentage, value: 10 };
    couponsServiceMock.create.mockResolvedValue({ id: 'cpn-1', ...dto });

    const res = await controller.create('vendor-1', dto);

    expect(couponsServiceMock.create).toHaveBeenCalledWith('vendor-1', dto);
    expect(res).toEqual({ id: 'cpn-1', ...dto });
  });

  it('delegates findAll with vendorId and pagination query', async () => {
    const query = { page: 2, limit: 10 };
    const expected = {
      data: [],
      meta: { total: 0, page: 2, limit: 10, totalPages: 0 },
    };
    couponsServiceMock.findAll.mockResolvedValue(expected);

    const res = await controller.findAll('vendor-1', query);

    expect(couponsServiceMock.findAll).toHaveBeenCalledWith('vendor-1', query);
    expect(res).toEqual(expected);
  });

  it('delegates findOne with vendorId and id', async () => {
    couponsServiceMock.findOne.mockResolvedValue({ id: 'cpn-1' });

    const res = await controller.findOne('vendor-1', 'cpn-1');

    expect(couponsServiceMock.findOne).toHaveBeenCalledWith(
      'vendor-1',
      'cpn-1',
    );
    expect(res).toEqual({ id: 'cpn-1' });
  });

  it('delegates update with vendorId, id, and dto', async () => {
    const dto = { value: 25 };
    couponsServiceMock.update.mockResolvedValue({ id: 'cpn-1', value: 25 });

    const res = await controller.update('vendor-1', 'cpn-1', dto);

    expect(couponsServiceMock.update).toHaveBeenCalledWith(
      'vendor-1',
      'cpn-1',
      dto,
    );
    expect(res).toEqual({ id: 'cpn-1', value: 25 });
  });

  it('delegates remove with vendorId and id', async () => {
    couponsServiceMock.remove.mockResolvedValue({ id: 'cpn-1' });

    const res = await controller.remove('vendor-1', 'cpn-1');

    expect(couponsServiceMock.remove).toHaveBeenCalledWith('vendor-1', 'cpn-1');
    expect(res).toEqual({ id: 'cpn-1' });
  });
});
