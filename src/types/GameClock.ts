export interface GameClock {
  currentDate: string; // "<year>-W<week>" (52 weeks/year, see utils/date.ts) - advances a week at a time
}
