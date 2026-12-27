import { Role } from './Person';

export interface PersonReview {
  personId: string;
  role: Role;
  score: number; // 1-100 performance score for this person on this movie
  blurb: string; // one-sentence explanation of the score
  // True on the exceedingly rare roll where someone well below their usual level
  // suddenly turns in a standout performance - see BREAKOUT_CHANCE in engine/reviews.ts.
  breakout: boolean;
}

export interface MovieReview {
  overallScore: number; // 1-100, weighted aggregate of personReviews
  blurb: string; // one-sentence overall verdict
  personReviews: PersonReview[];
}
