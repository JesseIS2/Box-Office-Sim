export interface Franchise {
  id: string;
  name: string;
  studioId: string;
  popularity: number; // 1-100, moves up/down based on each entry's success
  seriesIds: string[];
}
