import type { StudentRecord } from '../types/academy.types';

const STUDENTS_STORAGE_KEY = 'legacy_preview_students_v1';

const INITIAL_STUDENTS: StudentRecord[] = [
  {
    id: 'stu-001',
    studentCode: 'LEG-2026-001',
    fullName: 'Aarav Kumar',
    dateOfBirth: '2015-04-12',
    gender: 'Male',
    beltLevel: 'Yellow Belt',
    batchName: 'Evening Batch A (6:00 PM – 7:00 PM)',
    admissionDate: '2026-03-10',
    parentName: 'Ramesh Kumar',
    parentPhone: '9876543210',
    parentEmail: 'parent@legacy.com',
    emergencyContact: '9876543211',
    address: 'Duvvada Road, Visakhapatnam',
    medicalNotes: 'None',
    status: 'ACTIVE',
    feeStatus: 'PAID',
    monthlyAttendancePct: 92,
  },
  {
    id: 'stu-002',
    studentCode: 'LEG-2026-002',
    fullName: 'Ananya Kumar',
    dateOfBirth: '2017-08-22',
    gender: 'Female',
    beltLevel: 'White Belt',
    batchName: 'Evening Batch B (7:00 PM – 8:00 PM)',
    admissionDate: '2026-07-05',
    parentName: 'Ramesh Kumar',
    parentPhone: '9876543210',
    parentEmail: 'parent@legacy.com',
    emergencyContact: '9876543211',
    address: 'Duvvada Road, Visakhapatnam',
    medicalNotes: 'Mild dust allergy',
    status: 'ACTIVE',
    feeStatus: 'PENDING',
    monthlyAttendancePct: 88,
  },
  {
    id: 'stu-003',
    studentCode: 'LEG-2026-003',
    fullName: 'Rohan Varma',
    dateOfBirth: '2014-01-19',
    gender: 'Male',
    beltLevel: 'Green Belt',
    batchName: 'Evening Batch A (6:00 PM – 7:00 PM)',
    admissionDate: '2025-11-15',
    parentName: 'Suresh Varma',
    parentPhone: '9848011223',
    parentEmail: 'suresh.varma@example.com',
    emergencyContact: '9848011224',
    address: 'L.N. Gardens, Visakhapatnam',
    medicalNotes: 'None',
    status: 'ACTIVE',
    feeStatus: 'PAID',
    monthlyAttendancePct: 96,
  },
  {
    id: 'stu-004',
    studentCode: 'LEG-2026-004',
    fullName: 'Sneha Rao',
    dateOfBirth: '2016-06-30',
    gender: 'Female',
    beltLevel: 'White Belt',
    batchName: 'Evening Batch B (7:00 PM – 8:00 PM)',
    admissionDate: '2026-12-09',
    parentName: 'Lakshmi Rao',
    parentPhone: '9123456789',
    parentEmail: 'lakshmi.rao@example.com',
    emergencyContact: '9123456780',
    address: 'Gajuwaka, Visakhapatnam',
    medicalNotes: 'None',
    status: 'ACTIVE',
    feeStatus: 'OVERDUE',
    monthlyAttendancePct: 79,
  },
  {
    id: 'stu-005',
    studentCode: 'LEG-2026-005',
    fullName: 'Karthik Reddy',
    dateOfBirth: '2013-10-04',
    gender: 'Male',
    beltLevel: 'Orange Belt',
    batchName: 'Evening Batch A (6:00 PM – 7:00 PM)',
    admissionDate: '2026-02-01',
    parentName: 'Prakash Reddy',
    parentPhone: '9988776655',
    parentEmail: 'prakash.reddy@example.com',
    emergencyContact: '9988776656',
    address: 'Kurmannapalem, Visakhapatnam',
    medicalNotes: 'None',
    status: 'INACTIVE',
    feeStatus: 'PAID',
    monthlyAttendancePct: 0,
  },
];

export function getPreviewStudents(): StudentRecord[] {
  try {
    const raw = localStorage.getItem(STUDENTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(
        STUDENTS_STORAGE_KEY,
        JSON.stringify(INITIAL_STUDENTS)
      );
      return INITIAL_STUDENTS;
    }
    return JSON.parse(raw) as StudentRecord[];
  } catch {
    return INITIAL_STUDENTS;
  }
}

export function savePreviewStudents(students: StudentRecord[]): void {
  localStorage.setItem(STUDENTS_STORAGE_KEY, JSON.stringify(students));
}

export function generateNextStudentCode(students: StudentRecord[]): string {
  const year = new Date().getFullYear();
  const nextNumber = students.length + 1;
  return `LEG-${year}-${String(nextNumber).padStart(3, '0')}`;
}