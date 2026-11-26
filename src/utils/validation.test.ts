import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidEmail,
  isValidIsbn,
  validateBookUpload,
  validateEventForm,
  validateLogin,
  validatePasswordChange,
  validateRegister,
  validateTenantForm,
  validateUserForm,
} from './validation';

test('email and ISBN validators accept valid formats and reject malformed values', () => {
  assert.equal(isValidEmail('ananya.sharma@sxit.edu.in'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidIsbn('978-0-262-04630-5'), true);
  assert.equal(isValidIsbn('026204630X'), true);
  assert.equal(isValidIsbn('12345'), false);
});

test('validateLogin reports missing fields and passes valid credentials', () => {
  const emptyErrors = validateLogin({ email: '', password: '' });
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.password);

  const validErrors = validateLogin({
    email: 'librarian@sxit.edu.in',
    password: 'password123',
  });
  assert.deepEqual(validErrors, {});
});

test('validateRegister catches password mismatch and missing terms acceptance', () => {
  const errors = validateRegister({
    fullName: 'Ananya Sharma',
    email: 'ananya@sxit.edu.in',
    tenantId: 'tenant-1',
    enrollmentId: 'MCA-2025-042',
    department: 'MCA',
    password: 'Password123',
    confirmPassword: 'Password456',
    acceptedTerms: false,
  });
  assert.ok(errors.confirmPassword);
  assert.ok(errors.acceptedTerms);
  assert.equal(errors.email, undefined);
});

test('validateBookUpload rejects non-PDF files and invalid ISBN', () => {
  const errors = validateBookUpload({
    title: 'Cloud Systems',
    author: 'Dr. Kumar',
    isbn: 'BAD-ISBN',
    publisher: 'Academic Press',
    edition: '1st Edition',
    publicationYear: '2025',
    department: 'Cloud Computing',
    pages: '320',
    tenantId: 'tenant-1',
    description: 'A comprehensive study of multi-tenant academic libraries in cloud.',
    pdfFileName: 'notes.docx',
    pdfFileSizeMb: 4,
  });
  assert.ok(errors.isbn);
  assert.ok(errors.pdfFileName);
  assert.equal(errors.title, undefined);
});

test('validateTenantForm, validateUserForm, validateEventForm, validatePasswordChange enforce rules', () => {
  const tenantErr = validateTenantForm({
    code: 'A',
    name: 'College',
    city: 'Pune',
    domain: 'invalid',
    adminName: 'Prof. Rao',
    adminEmail: 'bad-email',
    storageLimitGb: '5',
  });
  assert.ok(tenantErr.code);
  assert.ok(tenantErr.domain);
  assert.ok(tenantErr.adminEmail);
  assert.ok(tenantErr.storageLimitGb);

  const userErr = validateUserForm({
    name: 'Rohan Patil',
    email: 'rohan@sxit.edu.in',
    enrollmentId: 'MCA-019',
    department: 'MCA',
    tenantId: 'tenant-1',
  });
  assert.deepEqual(userErr, {});

  const eventErr = validateEventForm({
    title: 'Hi',
    date: '',
    time: '',
    venue: 'A',
    summary: 'Short',
  });
  assert.ok(eventErr.title);
  assert.ok(eventErr.date);
  assert.ok(eventErr.summary);

  const pwErr = validatePasswordChange({
    currentPassword: 'oldpassword',
    newPassword: 'oldpassword',
    confirmPassword: 'oldpassword',
  });
  assert.ok(pwErr.newPassword);
});
