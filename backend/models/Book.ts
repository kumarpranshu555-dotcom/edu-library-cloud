import mongoose, { type Document, Schema, type Types } from 'mongoose';

export interface IBook extends Document {
  tenantId: Types.ObjectId;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  edition: string;
  publicationYear: number;
  department:
    | 'Computer Applications'
    | 'Computer Science'
    | 'Database Systems'
    | 'Cloud Computing'
    | 'Software Engineering'
    | 'Data Science'
    | 'Mathematics'
    | 'Management';
  language: string;
  pages: number;
  fileSizeMb: number;
  format: 'PDF' | 'EPUB';
  availability: 'Available' | 'Reference Only' | 'Archived';
  coverImage: string;
  pdfFileName: string;
  storageProvider: 'supabase-storage' | 'none';
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  pdfUploadedAt: Date | null;
  description: string;
  chapters: string[];
  uploadedBy: Types.ObjectId | null;
  uploadedByName: string;
  readCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const bookSchema = new Schema<IBook>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    isbn: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
    publisher: {
      type: String,
      required: true,
      trim: true,
    },
    edition: {
      type: String,
      default: '1st Edition',
      trim: true,
    },
    publicationYear: {
      type: Number,
      required: true,
      min: 1950,
      max: 2030,
    },
    department: {
      type: String,
      enum: [
        'Computer Applications',
        'Computer Science',
        'Database Systems',
        'Cloud Computing',
        'Software Engineering',
        'Data Science',
        'Mathematics',
        'Management',
      ],
      required: true,
      index: true,
    },
    language: {
      type: String,
      default: 'English',
      trim: true,
    },
    pages: {
      type: Number,
      required: true,
      min: 10,
      max: 5000,
    },
    fileSizeMb: {
      type: Number,
      default: 4.5,
      min: 0.01,
    },
    format: {
      type: String,
      enum: ['PDF', 'EPUB'],
      default: 'PDF',
    },
    availability: {
      type: String,
      enum: ['Available', 'Reference Only', 'Archived'],
      default: 'Available',
      index: true,
    },
    coverImage: {
      type: String,
      default: '/src/assets/images/cover_software_engineering_1795615884437.jpg',
      trim: true,
    },
    pdfFileName: {
      type: String,
      default: '',
      trim: true,
    },
    storageProvider: {
      type: String,
      enum: ['supabase-storage', 'none'],
      default: 'none',
    },
    storagePath: {
      type: String,
      default: '',
      trim: true,
    },
    mimeType: {
      type: String,
      default: '',
      trim: true,
    },
    fileSizeBytes: {
      type: Number,
      default: 0,
      min: 0,
    },
    pdfUploadedAt: {
      type: Date,
      default: null,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    chapters: {
      type: [String],
      default: [],
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    uploadedByName: {
      type: String,
      default: 'Institutional Librarian',
      trim: true,
    },
    readCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

bookSchema.index({ tenantId: 1, isbn: 1 }, { unique: true });
bookSchema.index({ title: 'text', author: 'text', isbn: 'text', department: 'text' });

export const BookModel =
  mongoose.models.Book || mongoose.model<IBook>('Book', bookSchema);
