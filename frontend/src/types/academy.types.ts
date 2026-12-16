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

export interface StudentRecord {
  id: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  beltLevel: BeltLevel;
  batchName: string;
  admissionDate: string;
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