import { Test } from '@nestjs/testing';
import { InquiriesController } from './inquiries.controller.js';
import { InquiriesService } from './inquiries.service.js';

describe('InquiriesController', () => {
  let controller: InquiriesController;
  const inquiriesService = {
    findAll: vi.fn(),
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
    const rows = [{ id: 1, name: 'Chair' }];
    inquiriesService.findAll.mockResolvedValue(rows);

    await expect(controller.listInquiries()).resolves.toEqual({
      inquiries: rows,
    });
  });
});
