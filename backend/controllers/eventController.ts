import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { EventModel } from '../models/Event';
import { UserModel } from '../models/User';
import { escapeRegex, resolveWriteTenantId } from '../utils/tenantScope';
import { AppError } from '../middleware/errorHandler';

function serializeEvent(doc: any, currentUserId: string) {
  const tenant = doc.tenantId as { _id: string; name: string } | null;
  const rsvpIds: string[] = (doc.rsvpUserIds || []).map((id: any) => String(id));

  return {
    id: String(doc._id),
    title: doc.title,
    category: doc.category,
    date: doc.date,
    time: doc.time,
    venue: doc.venue,
    tenantId: tenant ? String(tenant._id) : 'platform',
    tenantName: tenant?.name || 'All Partner Colleges',
    organizer: doc.organizerName,
    summary: doc.summary,
    rsvpCount: rsvpIds.length,
    isInterested: rsvpIds.includes(currentUserId),
  };
}

export async function listEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const query: Record<string, unknown> = {};
    // Non-super-admins see only their institution's events + platform-wide notices (tenantId: null)
    if (req.auth.role !== 'SUPER_ADMIN') {
      if (!req.auth.tenantId) {
        throw new AppError(403, 'TENANT_SCOPE_ERROR', 'Tenant scope missing from token.');
      }
      query.$or = [
        { tenantId: new mongoose.Types.ObjectId(req.auth.tenantId) },
        { tenantId: null },
      ];
    }

    const category = typeof req.query.category === 'string' ? req.query.category : 'All';
    if (category !== 'All' && ['Workshop', 'Seminar', 'Notice', 'Exam Resource'].includes(category)) {
      query.category = category;
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      const searchCond = {
        $or: [{ title: pattern }, { summary: pattern }, { venue: pattern }],
      };
      if (query.$or) {
        query.$and = [{ $or: query.$or }, searchCond];
        delete query.$or;
      } else {
        Object.assign(query, searchCond);
      }
    }

    const events = await EventModel.find(query)
      .populate('tenantId', 'name')
      .sort({ date: 1, createdAt: -1 })
      .lean();

    res.json({
      events: events.map((evt) => serializeEvent(evt, req.auth!.userId)),
    });
  } catch (error) {
    next(error);
  }
}

export async function createEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const writeScope = resolveWriteTenantId(req.auth, req.body.tenantId, true);
    if (!writeScope.ok) {
      throw new AppError(400, 'TENANT_SCOPE_ERROR', writeScope.error);
    }

    let tenantObjectId: mongoose.Types.ObjectId | null = null;
    if (writeScope.tenantId) {
      if (!mongoose.Types.ObjectId.isValid(writeScope.tenantId)) {
        throw new AppError(400, 'INVALID_TENANT_ID', 'Invalid target college identifier.');
      }
      tenantObjectId = new mongoose.Types.ObjectId(writeScope.tenantId);
    }

    const actor = await UserModel.findById(req.auth.userId).select('name').lean();

    const created = await EventModel.create({
      title: req.body.title,
      category: req.body.category,
      date: req.body.date,
      time: req.body.time,
      venue: req.body.venue,
      summary: req.body.summary,
      tenantId: tenantObjectId,
      organizerId: new mongoose.Types.ObjectId(req.auth.userId),
      organizerName: actor?.name || req.auth.email,
      rsvpUserIds: [],
    });

    const populated = await EventModel.findById(created._id).populate('tenantId', 'name').lean();
    res.status(201).json({ event: serializeEvent(populated, req.auth.userId) });
  } catch (error) {
    next(error);
  }
}

export async function toggleEventRsvp(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_EVENT_ID', 'Invalid event identifier.');
    }

    const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(id) };
    if (req.auth.role !== 'SUPER_ADMIN' && req.auth.tenantId) {
      filter.$or = [
        { tenantId: new mongoose.Types.ObjectId(req.auth.tenantId) },
        { tenantId: null },
      ];
    }

    const event = await EventModel.findOne(filter);
    if (!event) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found in your institutional scope.');
    }

    const userObjId = new mongoose.Types.ObjectId(req.auth.userId);
    const alreadyIn = event.rsvpUserIds.some((uid: mongoose.Types.ObjectId) =>
      uid.equals(userObjId)
    );

    if (alreadyIn) {
      event.rsvpUserIds = event.rsvpUserIds.filter(
        (uid: mongoose.Types.ObjectId) => !uid.equals(userObjId)
      );
    } else {
      event.rsvpUserIds.push(userObjId);
    }

    await event.save();
    const populated = await EventModel.findById(event._id).populate('tenantId', 'name').lean();
    res.json({ event: serializeEvent(populated, req.auth.userId) });
  } catch (error) {
    next(error);
  }
}
