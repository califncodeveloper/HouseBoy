export interface ReviewDto {
  id: string;
  bookingId: string;
  bookingReference?: string;
  customerProfileId: string;
  workerProfileId: string;
  rating: number;
  comment: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookingReviewInfoDto {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface WorkerReviewItemDto {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  customerDisplayName: string;
  serviceName?: string;
}

export interface WorkerReviewsResponseDto {
  workerProfileId: string;
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
  reviews: WorkerReviewItemDto[];
}

export interface AdminReviewItemDto {
  id: string;
  bookingId: string;
  bookingReference: string;
  rating: number;
  comment: string | null;
  isPublished: boolean;
  createdAt: string;
  worker: {
    id: string;
    fullName: string;
  };
  customer: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
  };
  service: {
    id: string;
    name: string;
  };
}

export interface BookingReviewEligibilityDto {
  bookingId: string;
  isCompleted: boolean;
  hasAssignedWorker: boolean;
  assignedWorker: {
    id: string;
    fullName: string;
  } | null;
  hasReview: boolean;
  canReview: boolean;
  existingReview: BookingReviewInfoDto | null;
}
