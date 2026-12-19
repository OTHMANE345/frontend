export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  reviewerName: string;
  mine: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface ReviewPayload {
  rating: number;
  comment: string | null;
}
