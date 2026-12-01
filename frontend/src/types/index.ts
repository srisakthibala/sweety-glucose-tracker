export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Reading {
  id: string;
  userId: string;
  date: string;
  slot: Slot;
  value: number;
  createdAt: string;
  updatedAt: string;
  slotLabel?: string;
}

export type Slot = 'MORNING_FASTING' | 'AFTER_BREAKFAST' | 'AFTER_LUNCH' | 'AFTER_DINNER';

export const SLOT_LABELS: Record<Slot, string> = {
  MORNING_FASTING: 'Morning (fasting)',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

export const SLOTS: { value: Slot; label: string }[] = [
  { value: 'MORNING_FASTING', label: 'Morning (fasting)' },
  { value: 'AFTER_BREAKFAST', label: 'After breakfast' },
  { value: 'AFTER_LUNCH', label: 'After lunch' },
  { value: 'AFTER_DINNER', label: 'After dinner' },
];

export interface DailyReport {
  date: string;
  highest: number | null;
  lowest: number | null;
  average: number | null;
  count: number;
  readings: (Reading & { slotLabel: string })[];
}

export interface MonthReport {
  startDate: string;
  endDate: string;
  highest: number | null;
  lowest: number | null;
  average: number | null;
  count: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: { field: string; message: string }[];
}

export interface PaginatedResponse<T> {
  readings: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AuthResponse {
  user: User;
  token: string;
}