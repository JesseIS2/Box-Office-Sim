// A negotiated hire: upfront cash plus a share of box-office gross. Stored per crew
// assignment and per cast character, since the same person can be hired on different
// terms for different roles (or different movies).
export interface Deal {
  salary: number;
  points: number; // percentage of box-office gross, 0-100
}
