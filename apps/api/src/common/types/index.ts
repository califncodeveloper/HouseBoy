import type { Request } from 'express';
import type admin from 'firebase-admin';
import type { User, UserRole, CustomerProfile, WorkerProfile } from '@prisma/client';

export type UserWithRelations = User & {
  userRoles: UserRole[];
  customerProfile: CustomerProfile | null;
  workerProfile: WorkerProfile | null;
};

export interface AuthenticatedRequest extends Request {
  user?: admin.auth.DecodedIdToken;
  dbUser?: UserWithRelations;
  requestId?: string;
}

export type { Request, Response, NextFunction } from 'express';
