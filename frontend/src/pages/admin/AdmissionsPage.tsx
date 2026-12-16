import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { ACADEMY_BATCHES, BELT_LEVELS } from '../../types/academy.types';
import type { BeltLevel, StudentRecord } from '../../types/academy.types';
import {
  generateNextStudentCode,
  getPreviewStudents,
  savePreviewStudents,
} from '../../utils/previewStore';

export default function AdmissionsPage() {
  const [students, setStudents] = useState<StudentRecord[]>(() =>
    getPreviewStudents()
  );

  // Student fields
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [beltLevel, setBeltLevel] = useState<BeltLevel>('White Belt');
  const [batchName, setBatchName] = useState(ACADEMY_BATCHES[0]);
  const [admissionDate, setAdmissionDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string>('');

  // Parent fields
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');

  // Feedback state
  const [error, setError] = useState('');
  const [admittedStudent, setAdmittedStudent] = useState<StudentRecord | null>(
    null
  );

  const nextStudentCode = generateNextStudentCode(students);

  // Extract unique existing parents for one-click sibling linking
  const existingParents = Array.from(
    new Map(
      students.map((s) => [
        s.parentPhone,
        {
          name: s.parentName,
          phone: s.parentPhone,
          email: s.parentEmail,
          address: s.address,
        },
      ])
    ).values()
  );

  const handleSelectExistingParent = (phone: string) => {
    const found = existingParents.find((p) => p.phone === phone);
    if (!found) return;
    setParentName(found.name);
    setParentPhone(found.phone);
    setParentEmail(found.email);
    if (!address) setAddress(found.address);
  };

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Profile photo must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setFullName('');
    setDateOfBirth('');
    setGender('Male');
    setBeltLevel('White Belt');
    setBatchName(ACADEMY_BATCHES[0]);
    setAdmissionDate(new Date().toISOString().split('T')[0]);
    setAddress('');
    setEmergencyContact('');
    setMedicalNotes('');
    setPhotoPreview('');
    setParentName('');
    setParentPhone('');
    setParentEmail('');
    setError('');
    setAdmittedStudent(null);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !dateOfBirth || !parentName.trim() || !parentPhone.trim()) {
      setError(
        'Please complete all required fields: Student Name, DOB, Parent Name, and Parent Mobile.'
      );
      return;
    }

    if (!/^\d{10}$/.test(parentPhone.trim())) {
      setError('Parent mobile number must be exactly 10 digits.');
      return;
    }

    const newRecord: StudentRecord = {
      id: `stu-${Date.now()}`,
      studentCode: nextStudentCode,
      fullName: fullName.trim(),
      dateOfBirth,
      gender,
      beltLevel,
      batchName,
      admissionDate,
      parentName: parentName.trim(),
      parentPhone: parentPhone.trim(),
      parentEmail: parentEmail.trim() || 'Not provided',
      emergencyContact: emergencyContact.trim() || parentPhone.trim(),
      address: address.trim() || 'Visakhapatnam',
      medicalNotes: medicalNotes.trim() || 'None',
      photoUrl: photoPreview || undefined,
      status: 'ACTIVE',
      feeStatus: 'PENDING',
      monthlyAttendancePct: 100,
    };

    const updatedList = [newRecord, ...students];
    savePreviewStudents(updatedList);
    setStudents(updatedList);
    setAdmittedStudent(newRecord);
  };

  if (admittedStudent) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-green-50 border border-green-200 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-green-600" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-legacy-black">
            Student Admission Recorded
          </h2>
          <p className="text-sm text-legacy-muted mt-1">
            <strong>{admittedStudent.fullName}</strong> has been registered with
            Student ID{' '}
            <span className="font-mono font-bold text-legacy-black">
              {admittedStudent.studentCode}
            </span>
            .
          </p>
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-left text-sm space-y-1.5">
          <p>
            <span className="text-legacy-muted">Belt Level:</span>{' '}
            <strong>{admittedStudent.beltLevel}</strong>
          </p>
          <p>
            <span className="text-legacy-muted">Assigned Batch:</span>{' '}
            <strong>{admittedStudent.batchName}</strong>
          </p>
          <p>
            <span className="text-legacy-muted">Linked Parent:</span>{' '}
            <strong>
              {admittedStudent.parentName} ({admittedStudent.parentPhone})
            </strong>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            to="/admin/students"
            className="flex-1 h-11 rounded-lg bg-legacy-black text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-gray-800"
          >
            <Users className="w-4 h-4" />
            <span>View in Student Directory</span>
          </Link>
          <button
            type="button"
            onClick={resetForm}
            className="flex-1 h-11 rounded-lg border border-gray-300 bg-white text-legacy-black text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-gray-50 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Admit Another Student</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            New Student Admission
          </h2>
          <p className="text-sm text-legacy-muted">
            Auto-generated Student ID:{' '}
            <span className="font-mono font-bold text-legacy-black">
              {nextStudentCode}
            </span>
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-legacy-red" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Section 1: Student Details */}
        <section className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-legacy-black border-b border-gray-100 pb-3">
            1. Student Information
          </h3>

          {/* Photo Upload Row */}
          <div className="flex items-center gap-4">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Student preview"
                className="w-16 h-16 rounded-full object-cover border-2 border-legacy-black"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-gray-100 border border-dashed border-gray-300 flex items-center justify-center text-xs text-legacy-muted">
                Photo
              </div>
            )}
            <div>
              <label className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Student Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-legacy-muted mt-1">
                Optional passport photo (JPG/PNG, max 2 MB)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Student Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Sai Pranav"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Date of Birth *
              </label>
              <input
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Gender *
              </label>
              <select
                value={gender}
                onChange={(e) =>
                  setGender(e.target.value as 'Male' | 'Female' | 'Other')
                }
                className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Admission Date *
              </label>
              <input
                type="date"
                required
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Current Belt Level *
              </label>
              <select
                value={beltLevel}
                onChange={(e) => setBeltLevel(e.target.value as BeltLevel)}
                className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
              >
                {BELT_LEVELS.map((belt) => (
                  <option key={belt} value={belt}>
                    {belt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Assigned Batch *
              </label>
              <select
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
              >
                {ACADEMY_BATCHES.map((batch) => (
                  <option key={batch} value={batch}>
                    {batch}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Section 2: Parent / Combined Family Account */}
        <section className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-100 pb-3">
            <h3 className="text-base font-bold text-legacy-black">
              2. Parent / Family Account Linking
            </h3>
            <select
              aria-label="Link to an existing parent account"
              defaultValue=""
              onChange={(e) => handleSelectExistingParent(e.target.value)}
              className="h-9 px-3 rounded-lg border border-gray-300 bg-gray-50 text-xs font-medium text-legacy-black focus:outline-none focus:border-legacy-black"
            >
              <option value="">Link sibling to existing parent (optional)...</option>
              {existingParents.map((parent) => (
                <option key={parent.phone} value={parent.phone}>
                  {parent.name} ({parent.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Parent / Guardian Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Srinivas Rao"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Parent Mobile Number (Login ID) *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="10-digit mobile number"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Parent Email Address
              </label>
              <input
                type="email"
                placeholder="parent@example.com"
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Emergency Contact Number
              </label>
              <input
                type="tel"
                maxLength={10}
                placeholder="Alternate contact number"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Residential Address
              </label>
              <input
                type="text"
                placeholder="Area, street, Visakhapatnam"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Medical Conditions / Allergies (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Asthma, knee injury, allergies, or leave blank if none"
                value={medicalNotes}
                onChange={(e) => setMedicalNotes(e.target.value)}
                className="w-full p-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>
          </div>
        </section>

        {/* Form Actions */}
        <div className="flex flex-col sm:flex-row justify-end gap-3">
          <button
            type="button"
            onClick={resetForm}
            className="h-11 px-5 rounded-lg border border-gray-300 bg-white text-sm font-semibold text-legacy-black inline-flex items-center justify-center gap-2 hover:bg-gray-50 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Form</span>
          </button>
          <button
            type="submit"
            className="h-11 px-6 rounded-lg bg-legacy-red text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-legacy-red-hover transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Complete Admission</span>
          </button>
        </div>
      </form>
    </div>
  );
}