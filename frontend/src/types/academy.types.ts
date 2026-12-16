export type StudentStatus = 'ACTIVE' | 'INACTIVE';

export type BeltLevel =
  | 'White Belt'
  | 'Yellow Belt'
  | 'Orange Belt'
  | 'Green Belt'
  | 'Blue Belt'
  | 'Purple Belt'
  | 'Brown Belt'
  | 'Black Belt';

export interface BatchOption {
  id: string;
  name: string;
  timing: string;
  label: string;
}

export interface ExistingParentOption {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
}

export interface StudentRecord {
  id: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  beltLevel: BeltLevel;
  batchId?: string;
  batchName: string;
  admissionDate: string;
  parentId?: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  emergencyContact: string;
  address: string;
  medicalNotes: string;
  photoUrl?: string;
  status: StudentStatus;
  feeStatus: 'PAID' | 'PENDING' | 'OVERDUE';
  monthlyAttendancePct: number;
}

export const BELT_LEVELS: BeltLevel[] = [
  'White Belt',
  'Yellow Belt',
  'Orange Belt',
  'Green Belt',
  'Blue Belt',
  'Purple Belt',
  'Brown Belt',
  'Black Belt',
];

export const ACADEMY_BATCHES = [
  'Evening Batch A (6:00 PM – 7:00 PM)',
  'Evening Batch B (7:00 PM – 8:00 PM)',
];