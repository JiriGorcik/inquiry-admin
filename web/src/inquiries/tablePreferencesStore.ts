import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ColumnVisibilityState } from '@tanstack/react-table';

type InquiryState = {
  columnVisibility: ColumnVisibilityState;
  density: 'normal' | 'compact';
  setDensity: (density: 'normal' | 'compact') => void;
  toggleColumn: (id: string) => void;
};

export const useInquirySettings = create<InquiryState>()(
  persist(
    (set) => ({
      columnVisibility: {},
      density: 'normal',
      setDensity: (density) => set({ density }),
      toggleColumn: (id) =>
        set((state) => ({
          columnVisibility: {
            ...state.columnVisibility,
            [id]: !(state.columnVisibility[id] ?? true),
          },
        })),
    }),
    { name: 'inquiry-table' },
  ),
);
