import type { Status } from '@inquiry-admin/shared';

export const statusLabels: Record<Status, string> = {
  new: 'Nová',
  done: 'Vyřízená',
};

export const columnLabels = {
  name: 'Zákazník',
  service: 'Služba',
  createdAt: 'Přijato',
  noteCount: 'Poznámky',
  status: 'Stav',
};

export function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('cs-CZ');
}
