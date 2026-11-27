import type { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { ForbiddenError } from '../../common/errors/app-error.js';
import {
  createReview,
  getAdminReviews,
  getBookingReviewEligibility,
  getWorkerReviews,
} from './reviews.service.js';

export async function createReviewHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customerProfileId = req.dbUser?.customerProfile?.id;
    if (!customerProfileId) {
      throw new ForbiddenError(
        'Only registered customers can submit reviews',
        'CUSTOMER_PROFILE_REQUIRED'
      );
    }

    const review = await createReview(customerProfileId, req.body);
    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: review,
    });
  } catch (error) {
    next(error);
  }
}

export async function getWorkerReviewsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const workerProfileId = req.params.id || req.params.workerId;
    const result = await getWorkerReviews(workerProfileId, req.query as never);
    res.status(200).json({
      success: true,
      message: 'Worker reviews retrieved successfully',
      data: {
        workerProfileId: result.workerProfileId,
        averageRating: result.averageRating,
        totalReviews: result.totalReviews,
        ratingDistribution: result.ratingDistribution,
        reviews: result.reviews,
      },
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function getBookingReviewEligibilityHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bookingId = req.params.bookingId;
    const customerProfileId = req.dbUser?.customerProfile?.id;
    const isAdmin = Boolean(req.dbUser?.userRoles.some((r) => r.role === 'admin'));

    const eligibility = await getBookingReviewEligibility(bookingId, {
      customerProfileId,
      isAdmin,
    });

    res.status(200).json({
      success: true,
      message: 'Booking review eligibility retrieved successfully',
      data: eligibility,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminReviewsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await getAdminReviews(req.query as never);
    res.status(200).json({
      success: true,
      message: 'Reviews retrieved successfully',
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}
