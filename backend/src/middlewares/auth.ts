import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';
import type { Env } from '../config/env.js';
import type { UserRole } from '../models/schemas.js';
import { AppError } from '../utils/errors.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  department?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  department?: string;
}

export function signAccessToken(user: AuthenticatedUser, env: Env): string {
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    ...(user.department ? { department: user.department } : {}),
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function requireAuth(env: Env) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new AppError(401, 'Authentication required'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError(401, 'Authentication required'));
      return;
    }

    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      if (!decoded.sub || !ObjectId.isValid(decoded.sub)) {
        next(new AppError(401, 'Invalid authentication token'));
        return;
      }

      req.user = {
        id: decoded.sub,
        email: decoded.email,
        role: decoded.role,
        ...(decoded.department ? { department: decoded.department } : {}),
      };
      next();
    } catch {
      next(new AppError(401, 'Invalid or expired authentication token'));
    }
  };
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'Insufficient permissions'));
      return;
    }

    next();
  };
}
