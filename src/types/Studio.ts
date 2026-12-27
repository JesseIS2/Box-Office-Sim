export interface Studio {
  id: string;
  name: string;
  isPlayer: boolean;
  cash: number;
  reputation: number; // 1-100
  movieIds: string[];
  // A separate, earmarked savings pool CPU studios build from a cut of their own box-office
  // revenue (see engine/gameTick.ts), set aside purely to occasionally fund one real
  // blockbuster attempt (engine/cpuStudio.ts's attemptCpuBlockbuster) rather than being spent
  // on the next ordinary production like `cash` is. Undefined/missing means 0 - never set on
  // the player, who has no equivalent auto-saving mechanic.
  blockbusterFund?: number;
}
