import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    data: null,
    error: 'Route not found',
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      data: null,
      error: err.message,
      ...(err.details ? { meta: { details: err.details } } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      data: null,
      error: 'Validation failed',
      meta: { details: err.flatten().fieldErrors },
    });
    return;
  }

  if (err instanceof Error && err.name === 'MulterError') {
    res.status(400).json({
      success: false,
      data: null,
      error: err.message,
    });
    return;
  }

  const message =
    err instanceof Error && process.env.NODE_ENV !== 'production'
      ? err.message
      : 'Internal server error';

  res.status(500).json({
    success: false,
    data: null,
    error: message.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[REDACTED_URI]'),
  });
}
