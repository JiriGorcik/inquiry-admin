import type { Status } from '@inquiry-admin/shared';

export const statusLabels: Record<Status, string> = {
  new: 'Nová',
  done: 'Vyřízená',
};

export function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('cs-CZ');
}
