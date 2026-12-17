import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';
import { Server } from 'socket.io';
import type { Env } from '../config/env.js';
import type { UserRole } from '../models/schemas.js';

interface SocketJwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  department?: string;
}

let ioInstance: Server | null = null;

export function initRealtimeServer(httpServer: HttpServer, env: Env): Server {
  const allowedOrigins = env.CORS_ORIGINS.split(',').map((o) => o.trim());

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket, next) => {
    const rawToken =
      (socket.handshake.auth?.token as string | undefined) ||
      (typeof socket.handshake.headers.authorization === 'string' &&
      socket.handshake.headers.authorization.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.slice('Bearer '.length).trim()
        : undefined);

    if (!rawToken) {
      next(new Error('Authentication required'));
      return;
    }

    try {
      const decoded = jwt.verify(rawToken, env.JWT_SECRET) as SocketJwtPayload;
      if (!decoded.sub || !ObjectId.isValid(decoded.sub)) {
        next(new Error('Invalid authentication token'));
        return;
      }
      socket.data.user = {
        id: decoded.sub,
        email: decoded.email,
        role: decoded.role,
        department: decoded.department,
      };
      next();
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as {
      id: string;
      role: UserRole;
      department?: string;
    };

    void socket.join(`user:${user.id}`);
    if (user.role === 'admin') {
      void socket.join('role:admin');
    }
    if (user.role === 'officer' && user.department) {
      void socket.join(`dept:${user.department}`);
    }
  });

  ioInstance = io;
  return io;
}

export function emitComplaintEvent(
  event:
    | 'complaint:created'
    | 'complaint:ai_updated'
    | 'complaint:assigned'
    | 'complaint:status_updated'
    | 'notification:new',
  payload: {
    complaintId: string;
    referenceId?: string;
    citizenId?: string;
    department?: string;
    assignedOfficerId?: string;
    status?: string;
  },
): void {
  if (!ioInstance) {
    return;
  }

  const safePayload = {
    complaintId: payload.complaintId,
    referenceId: payload.referenceId ?? null,
    department: payload.department ?? null,
    status: payload.status ?? null,
    timestamp: new Date().toISOString(),
  };

  if (payload.citizenId) {
    ioInstance.to(`user:${payload.citizenId}`).emit(event, safePayload);
  }
  if (payload.assignedOfficerId) {
    ioInstance.to(`user:${payload.assignedOfficerId}`).emit(event, safePayload);
  }
  if (payload.department) {
    ioInstance.to(`dept:${payload.department}`).emit(event, safePayload);
  }
  ioInstance.to('role:admin').emit(event, safePayload);
  ioInstance.to('role:admin').emit('stats:updated', { timestamp: safePayload.timestamp });
}

export function closeRealtimeServer(): Promise<void> {
  if (!ioInstance) {
    return Promise.resolve();
  }
  const io = ioInstance;
  ioInstance = null;
  return new Promise((resolve) => {
    io.close(() => resolve());
  });
}
