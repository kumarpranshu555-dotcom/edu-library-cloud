import mongoose, { type Document, Schema, type Types } from 'mongoose';

export interface IReadingHistory extends Document {
  userId: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  bookId: Types.ObjectId;
  currentPage: number;
  totalPages: number;
  minutesSpent: number;
  status: 'In Progress' | 'Completed';
  lastReadAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const readingHistorySchema = new Schema<IReadingHistory>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true,
    },
    bookId: {
      type: Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    currentPage: {
      type: Number,
      required: true,
      min: 1,
    },
    totalPages: {
      type: Number,
      required: true,
      min: 1,
    },
    minutesSpent: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['In Progress', 'Completed'],
      default: 'In Progress',
    },
    lastReadAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

readingHistorySchema.index({ userId: 1, bookId: 1 }, { unique: true });

export const ReadingHistoryModel =
  mongoose.models.ReadingHistory ||
  mongoose.model<IReadingHistory>('ReadingHistory', readingHistorySchema);
