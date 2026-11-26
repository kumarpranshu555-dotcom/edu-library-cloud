import mongoose, { type Document, Schema } from 'mongoose';

export interface ITenant extends Document {
  code: string;
  name: string;
  city: string;
  domain: string;
  adminName: string;
  adminEmail: string;
  plan: 'Standard' | 'Institutional' | 'University';
  status: 'Active' | 'Trial' | 'Suspended';
  storageUsedGb: number;
  storageLimitGb: number;
  createdAt: Date;
  updatedAt: Date;
}

const tenantSchema = new Schema<ITenant>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    domain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    adminName: {
      type: String,
      required: true,
      trim: true,
    },
    adminEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    plan: {
      type: String,
      enum: ['Standard', 'Institutional', 'University'],
      default: 'Institutional',
    },
    status: {
      type: String,
      enum: ['Active', 'Trial', 'Suspended'],
      default: 'Active',
    },
    storageUsedGb: {
      type: Number,
      default: 0,
      min: 0,
    },
    storageLimitGb: {
      type: Number,
      default: 50,
      min: 10,
      max: 1000,
    },
  },
  { timestamps: true }
);

export const TenantModel =
  mongoose.models.Tenant || mongoose.model<ITenant>('Tenant', tenantSchema);
