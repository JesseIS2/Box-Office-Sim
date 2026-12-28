export interface Studio {
  id: string;
  name: string;
  isPlayer: boolean;
  cash: number;
  // 1-100, starts at 50. Drifts up or down a little after every one of the studio's own
  // releases based on how well-reviewed it was (see engine/boxOffice.ts's reputationDelta,
  // applied in engine/gameTick.ts) and in turn gives future releases a bigger or smaller
  // opening-weekend draw (reputationBoost) - this is what makes a studio's box office
  // trend upward as the player keeps making good movies, not just a cosmetic number.
  reputation: number;
  movieIds: string[];
  // A separate, earmarked savings pool CPU studios build from a cut of their own box-office
  // revenue (see engine/gameTick.ts), set aside purely to occasionally fund one real
  // blockbuster attempt (engine/cpuStudio.ts's attemptCpuBlockbuster) rather than being spent
  // on the next ordinary production like `cash` is. Undefined/missing means 0 - never set on
  // the player, who has no equivalent auto-saving mechanic.
  blockbusterFund?: number;
}
