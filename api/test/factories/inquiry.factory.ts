import { Inquiry } from '../../src/generated/prisma/client.js';

export function makeInquiry(overrides: Partial<Inquiry> = {}): Inquiry {
  return {
    id: 1,
    name: 'Jana',
    email: 'jana@example.com',
    phone: null,
    service: 'kuchyne',
    message: 'Nová kuchyň',
    status: 'new',
    createdAt: new Date('2026-11-01'),
    updatedAt: new Date('2026-11-01'),
    ...overrides,
  };
}
