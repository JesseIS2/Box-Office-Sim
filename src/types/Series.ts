// A named run of movies within a Franchise (e.g. a trilogy, a spin-off line). A Franchise
// is the overarching IP; a Series is one thread of releases inside it. A movie can belong
// to more than one Series at once - that's how a crossover works (see Movie.seriesIds) -
// and since each Series points at exactly one Franchise, a crossover movie can span
// multiple Franchises too.
export interface Series {
  id: string;
  name: string;
  franchiseId: string;
  movieIds: string[];
}
