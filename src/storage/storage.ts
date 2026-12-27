import { Person } from '../types/Person';
import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { Contract } from '../types/Contract';
import { GameClock } from '../types/GameClock';
import { AwardEvent } from '../types/Awards';

// Everything about one playthrough (people/movies/studios/etc.) is saved as its own set of
// per-slot JSON files (see electron/main.ts - one file per key), namespaced by save slot id
// so multiple playthroughs can be kept side by side instead of one global save overwriting
// itself. The slot registry itself (name/budget/created-at - just enough to list slots in
// the main menu) lives at a fixed, non-namespaced key, since it has to be readable before
// any slot is "active".
const SAVE_SLOTS_KEY = 'saveSlots';

export interface SaveSlotMeta {
  id: string;
  studioName: string;
  startingBudget: number;
  createdAt: string; // real-world ISO date the slot was created, for display/sort only
}

let activeSlotId: string | null = null;

export function setActiveSlot(id: string | null): void {
  activeSlotId = id;
}

export function getActiveSlot(): string | null {
  return activeSlotId;
}

function slotKey(name: string): string {
  if (!activeSlotId) throw new Error(`storage.${name} called with no active save slot`);
  return `slot_${activeSlotId}_${name}`;
}

export async function savePeople(people: Person[]): Promise<void> {
  await window.storage.save(slotKey('people'), people);
}

export async function loadPeople(): Promise<Person[] | null> {
  const data = await window.storage.load(slotKey('people'));
  return (data as Person[]) ?? null;
}

export async function saveMovies(movies: Movie[]): Promise<void> {
  await window.storage.save(slotKey('movies'), movies);
}

export async function loadMovies(): Promise<Movie[] | null> {
  const data = await window.storage.load(slotKey('movies'));
  return (data as Movie[]) ?? null;
}

export async function saveStudios(studios: Studio[]): Promise<void> {
  await window.storage.save(slotKey('studios'), studios);
}

export async function loadStudios(): Promise<Studio[] | null> {
  const data = await window.storage.load(slotKey('studios'));
  return (data as Studio[]) ?? null;
}

export async function saveFranchises(franchises: Franchise[]): Promise<void> {
  await window.storage.save(slotKey('franchises'), franchises);
}

export async function loadFranchises(): Promise<Franchise[] | null> {
  const data = await window.storage.load(slotKey('franchises'));
  return (data as Franchise[]) ?? null;
}

export async function saveSeries(series: Series[]): Promise<void> {
  await window.storage.save(slotKey('series'), series);
}

export async function loadSeries(): Promise<Series[] | null> {
  const data = await window.storage.load(slotKey('series'));
  return (data as Series[]) ?? null;
}

export async function saveContracts(contracts: Contract[]): Promise<void> {
  await window.storage.save(slotKey('contracts'), contracts);
}

export async function loadContracts(): Promise<Contract[] | null> {
  const data = await window.storage.load(slotKey('contracts'));
  return (data as Contract[]) ?? null;
}

export async function saveGameClock(clock: GameClock): Promise<void> {
  await window.storage.save(slotKey('gameClock'), clock);
}

export async function loadGameClock(): Promise<GameClock | null> {
  const data = await window.storage.load(slotKey('gameClock'));
  return (data as GameClock) ?? null;
}

export async function saveAwardEvents(events: AwardEvent[]): Promise<void> {
  await window.storage.save(slotKey('awardEvents'), events);
}

export async function loadAwardEvents(): Promise<AwardEvent[] | null> {
  const data = await window.storage.load(slotKey('awardEvents'));
  return (data as AwardEvent[]) ?? null;
}

export async function loadSaveSlots(): Promise<SaveSlotMeta[]> {
  const data = await window.storage.load(SAVE_SLOTS_KEY);
  return (data as SaveSlotMeta[]) ?? [];
}

export async function addSaveSlot(meta: SaveSlotMeta): Promise<SaveSlotMeta[]> {
  const slots = [...(await loadSaveSlots()), meta];
  await window.storage.save(SAVE_SLOTS_KEY, slots);
  return slots;
}

export async function removeSaveSlot(id: string): Promise<SaveSlotMeta[]> {
  const slots = (await loadSaveSlots()).filter((s) => s.id !== id);
  await window.storage.save(SAVE_SLOTS_KEY, slots);
  return slots;
}

// Reads just enough of a slot's own data to show it in the main menu (current in-game date,
// player cash) without disturbing the active slot - bypasses slotKey()/activeSlotId
// entirely so this can run for every listed slot regardless of which one (if any) is active.
export async function previewSaveSlot(id: string): Promise<{ currentDate: string; cash: number } | null> {
  const [clock, studios] = await Promise.all([
    window.storage.load(`slot_${id}_gameClock`) as Promise<GameClock | null>,
    window.storage.load(`slot_${id}_studios`) as Promise<Studio[] | null>
  ]);
  if (!clock) return null;
  const player = (studios ?? []).find((s) => s.isPlayer);
  return { currentDate: clock.currentDate, cash: player?.cash ?? 0 };
}
