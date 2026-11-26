import mongoose, { type Document, Schema, type Types } from 'mongoose';
import type { BackendUserRole } from '../utils/jwt';

export interface IUser extends Document {
  enrollmentId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: BackendUserRole;
  tenantId: Types.ObjectId | null;
  department: string;
  phone: string;
  semesterOrDesignation: string;
  status: 'Active' | 'Inactive' | 'Pending';
  notifications: {
    newBooks: boolean;
    libraryEvents: boolean;
    readingReminders: boolean;
    adminNotices: boolean;
  };
  lastActiveAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    enrollmentId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['SUPER_ADMIN', 'TENANT_ADMIN', 'STUDENT'],
      required: true,
      default: 'STUDENT',
      index: true,
    },
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    semesterOrDesignation: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive', 'Pending'],
      default: 'Active',
    },
    notifications: {
      newBooks: { type: Boolean, default: true },
      libraryEvents: { type: Boolean, default: true },
      readingReminders: { type: Boolean, default: true },
      adminNotices: { type: Boolean, default: true },
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

userSchema.index({ tenantId: 1, enrollmentId: 1 }, { unique: true });

export const UserModel =
  mongoose.models.User || mongoose.model<IUser>('User', userSchema);
