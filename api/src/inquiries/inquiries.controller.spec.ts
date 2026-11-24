import { Test } from '@nestjs/testing';
import { InquiriesController } from './inquiries.controller.js';
import { InquiriesService } from './inquiries.service.js';
import { makeInquiry } from '../../test/factories/inquiry.factory.js';

describe('InquiriesController', () => {
  let controller: InquiriesController;
  const inquiriesService = {
    findAll: vi.fn(),
    findOne: vi.fn(),
    updateStatus: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module = await Test.createTestingModule({
      controllers: [InquiriesController],
      providers: [{ provide: InquiriesService, useValue: inquiriesService }],
    }).compile();

    controller = module.get(InquiriesController);
  });

  it('returns all inquiries', async () => {
    const rows = [makeInquiry({ id: 5 }), makeInquiry({ id: 4 })];
    inquiriesService.findAll.mockResolvedValue(rows);

    await expect(controller.listInquiries()).resolves.toEqual({
      inquiries: rows,
    });
  });

  it('returns one inquiry', async () => {
    const row = makeInquiry({ id: 5 });
    inquiriesService.findOne.mockResolvedValue(row);

    await expect(controller.getInquire(5)).resolves.toEqual({
      inquiry: row,
    });

    expect(inquiriesService.findOne).toHaveBeenCalledWith(5);
  });

  it('update status of inquiry', async () => {
    const row = makeInquiry({ id: 5, status: 'done' });
    inquiriesService.updateStatus.mockResolvedValue(row);

    await expect(
      controller.updateStatus(5, { status: 'done' }),
    ).resolves.toEqual({
      inquiry: row,
    });

    expect(inquiriesService.updateStatus).toHaveBeenCalledWith(5, 'done');
  });
});
