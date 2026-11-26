import mongoose, { type Document, Schema, type Types } from 'mongoose';

export interface IBookmark extends Document {
  userId: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  bookId: Types.ObjectId;
  savedPage: number;
  note: string;
  createdAt: Date;
  updatedAt: Date;
}

const bookmarkSchema = new Schema<IBookmark>(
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
    savedPage: {
      type: Number,
      default: 1,
      min: 1,
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

bookmarkSchema.index({ userId: 1, bookId: 1 }, { unique: true });

export const BookmarkModel =
  mongoose.models.Bookmark || mongoose.model<IBookmark>('Bookmark', bookmarkSchema);
