import mongoose, { type Document, Schema, type Types } from 'mongoose';

export type ReadingEventType =
  | 'OPEN_BOOK'
  | 'PAGE_TURN'
  | 'COMPLETE_BOOK'
  | 'BOOKMARK_ADDED';

export interface IReadingEvent extends Document {
  userId: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  bookId: Types.ObjectId;
  eventType: ReadingEventType;
  pageNumber?: number;
  durationSeconds?: number;
  createdAt: Date;
}

const readingEventSchema = new Schema<IReadingEvent>(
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
      index: true,
    },
    eventType: {
      type: String,
      enum: ['OPEN_BOOK', 'PAGE_TURN', 'COMPLETE_BOOK', 'BOOKMARK_ADDED'],
      required: true,
      index: true,
    },
    pageNumber: {
      type: Number,
      min: 1,
    },
    durationSeconds: {
      type: Number,
      min: 0,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

readingEventSchema.index({ tenantId: 1, createdAt: -1 });

export const ReadingEventModel =
  mongoose.models.ReadingEvent ||
  mongoose.model<IReadingEvent>('ReadingEvent', readingEventSchema);
