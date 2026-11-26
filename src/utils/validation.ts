export type ValidationErrors<T extends string> = Partial<Record<T, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISBN_CLEAN_PATTERN = /^(97(8|9))?\d{9}(\d|X)$/i;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function isValidIsbn(isbn: string): boolean {
  const normalized = isbn.replace(/[-\s]/g, '');
  return ISBN_CLEAN_PATTERN.test(normalized);
}

export interface LoginInput {
  email: string;
  password: string;
}

export function validateLogin(input: LoginInput): ValidationErrors<'email' | 'password'> {
  const errors: ValidationErrors<'email' | 'password'> = {};
  if (!input.email.trim()) {
    errors.email = 'Institutional email is required.';
  } else if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address (e.g., student@college.edu.in).';
  }
  if (!input.password.trim()) {
    errors.password = 'Password is required.';
  } else if (input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return errors;
}

export interface RegisterInput {
  fullName: string;
  email: string;
  tenantId: string;
  enrollmentId: string;
  department: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}

export function validateRegister(
  input: RegisterInput
): ValidationErrors<keyof RegisterInput> {
  const errors: ValidationErrors<keyof RegisterInput> = {};
  if (input.fullName.trim().length < 3) {
    errors.fullName = 'Full name must be at least 3 characters.';
  }
  if (!input.email.trim()) {
    errors.email = 'Institutional email is required.';
  } else if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid institutional email address.';
  }
  if (!input.tenantId) {
    errors.tenantId = 'Please select your college or institution.';
  }
  if (input.enrollmentId.trim().length < 4) {
    errors.enrollmentId = 'Enter a valid enrollment or staff ID.';
  }
  if (input.department.trim().length < 2) {
    errors.department = 'Department or course name is required.';
  }
  if (input.password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  if (!input.acceptedTerms) {
    errors.acceptedTerms = 'You must accept the academic library usage guidelines.';
  }
  return errors;
}

export interface BookUploadInput {
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  edition: string;
  publicationYear: string;
  department: string;
  pages: string;
  tenantId: string;
  description: string;
  pdfFileName: string;
  pdfFileSizeMb: number;
}

export function validateBookUpload(
  input: BookUploadInput
): ValidationErrors<keyof BookUploadInput> {
  const errors: ValidationErrors<keyof BookUploadInput> = {};
  if (input.title.trim().length < 3) {
    errors.title = 'Book title must be at least 3 characters.';
  }
  if (input.author.trim().length < 3) {
    errors.author = 'Author name is required.';
  }
  if (!input.isbn.trim()) {
    errors.isbn = 'ISBN-10 or ISBN-13 is required.';
  } else if (!isValidIsbn(input.isbn)) {
    errors.isbn = 'Enter a valid 10- or 13-digit ISBN (hyphens allowed).';
  }
  if (!input.publisher.trim()) {
    errors.publisher = 'Publisher name is required.';
  }
  const year = Number(input.publicationYear);
  if (!Number.isInteger(year) || year < 1950 || year > 2030) {
    errors.publicationYear = 'Enter a valid publication year between 1950 and 2030.';
  }
  if (!input.department) {
    errors.department = 'Select an academic department.';
  }
  const pages = Number(input.pages);
  if (!Number.isInteger(pages) || pages < 10 || pages > 5000) {
    errors.pages = 'Page count must be between 10 and 5000.';
  }
  if (!input.tenantId) {
    errors.tenantId = 'Assign a college/tenant for this book.';
  }
  if (input.description.trim().length < 20) {
    errors.description = 'Provide a brief synopsis of at least 20 characters.';
  }
  if (!input.pdfFileName.trim()) {
    errors.pdfFileName = 'Select a PDF or EPUB e-book file to validate.';
  } else if (!/\.(pdf|epub)$/i.test(input.pdfFileName.trim())) {
    errors.pdfFileName = 'Only .pdf or .epub files are accepted.';
  } else if (input.pdfFileSizeMb > 50) {
    errors.pdfFileName = 'Selected file exceeds the 50 MB size limit.';
  }
  return errors;
}

export interface TenantFormInput {
  code: string;
  name: string;
  city: string;
  domain: string;
  adminName: string;
  adminEmail: string;
  storageLimitGb: string;
}

export function validateTenantForm(
  input: TenantFormInput
): ValidationErrors<keyof TenantFormInput> {
  const errors: ValidationErrors<keyof TenantFormInput> = {};
  if (!/^[A-Z0-9-]{3,12}$/.test(input.code.trim().toUpperCase())) {
    errors.code = 'Use 3–12 letters, numbers, or hyphens (e.g., MIT-06).';
  }
  if (input.name.trim().length < 4) {
    errors.name = 'College or institution name is required.';
  }
  if (input.city.trim().length < 2) {
    errors.city = 'City is required.';
  }
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(input.domain.trim())) {
    errors.domain = 'Enter a valid subdomain (e.g., college.edulibrary.edu).';
  }
  if (input.adminName.trim().length < 3) {
    errors.adminName = 'Primary librarian or admin name is required.';
  }
  if (!isValidEmail(input.adminEmail)) {
    errors.adminEmail = 'Enter a valid administrator email address.';
  }
  const limit = Number(input.storageLimitGb);
  if (!Number.isFinite(limit) || limit < 10 || limit > 1000) {
    errors.storageLimitGb = 'Storage quota must be between 10 GB and 1000 GB.';
  }
  return errors;
}

export interface UserFormInput {
  name: string;
  email: string;
  enrollmentId: string;
  department: string;
  tenantId: string;
}

export function validateUserForm(
  input: UserFormInput
): ValidationErrors<keyof UserFormInput> {
  const errors: ValidationErrors<keyof UserFormInput> = {};
  if (input.name.trim().length < 3) {
    errors.name = 'Full name must be at least 3 characters.';
  }
  if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid institutional email.';
  }
  if (input.enrollmentId.trim().length < 4) {
    errors.enrollmentId = 'Enrollment or staff ID must be at least 4 characters.';
  }
  if (input.department.trim().length < 2) {
    errors.department = 'Department is required.';
  }
  if (!input.tenantId) {
    errors.tenantId = 'Select an institution.';
  }
  return errors;
}

export interface EventFormInput {
  title: string;
  date: string;
  time: string;
  venue: string;
  summary: string;
}

export function validateEventForm(
  input: EventFormInput
): ValidationErrors<keyof EventFormInput> {
  const errors: ValidationErrors<keyof EventFormInput> = {};
  if (input.title.trim().length < 5) {
    errors.title = 'Event or notice title must be at least 5 characters.';
  }
  if (!input.date.trim()) {
    errors.date = 'Select a date.';
  }
  if (!input.time.trim()) {
    errors.time = 'Specify the schedule or time window.';
  }
  if (input.venue.trim().length < 3) {
    errors.venue = 'Specify a venue, room, or portal link.';
  }
  if (input.summary.trim().length < 15) {
    errors.summary = 'Provide details of at least 15 characters.';
  }
  return errors;
}

export interface ProfileFormInput {
  name: string;
  email: string;
  department: string;
  phone: string;
}

export function validateProfileForm(
  input: ProfileFormInput
): ValidationErrors<keyof ProfileFormInput> {
  const errors: ValidationErrors<keyof ProfileFormInput> = {};
  if (input.name.trim().length < 3) {
    errors.name = 'Name must be at least 3 characters.';
  }
  if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (input.department.trim().length < 2) {
    errors.department = 'Department cannot be empty.';
  }
  if (input.phone.trim() && input.phone.replace(/\D/g, '').length < 10) {
    errors.phone = 'Enter at least 10 digits for the contact number.';
  }
  return errors;
}

export interface PasswordChangeInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export function validatePasswordChange(
  input: PasswordChangeInput
): ValidationErrors<keyof PasswordChangeInput> {
  const errors: ValidationErrors<keyof PasswordChangeInput> = {};
  if (!input.currentPassword.trim()) {
    errors.currentPassword = 'Enter your current password.';
  }
  if (input.newPassword.length < 8) {
    errors.newPassword = 'New password must be at least 8 characters.';
  } else if (input.newPassword === input.currentPassword) {
    errors.newPassword = 'New password must be different from the current password.';
  }
  if (input.confirmPassword !== input.newPassword) {
    errors.confirmPassword = 'Confirmation password does not match.';
  }
  return errors;
}
