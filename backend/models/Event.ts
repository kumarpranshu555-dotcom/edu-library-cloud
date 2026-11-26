import mongoose, { type Document, Schema, type Types } from 'mongoose';

export interface IEvent extends Document {
  title: string;
  category: 'Workshop' | 'Seminar' | 'Notice' | 'Exam Resource';
  date: string;
  time: string;
  venue: string;
  tenantId: Types.ObjectId | null;
  organizerId: Types.ObjectId | null;
  organizerName: string;
  summary: string;
  rsvpUserIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['Workshop', 'Seminar', 'Notice', 'Exam Resource'],
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    time: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    // null represents a platform-wide announcement visible to all colleges
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true,
    },
    organizerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    organizerName: {
      type: String,
      required: true,
      trim: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    rsvpUserIds: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
  },
  { timestamps: true }
);

export const EventModel =
  mongoose.models.Event || mongoose.model<IEvent>('Event', eventSchema);
