import { useEffect, useState } from 'react';
import { Person } from './types/Person';
import { Character, CrewMember, MarketingStrategy, Movie } from './types/Movie';
import { Deal } from './types/Deal';
import { Studio } from './types/Studio';
import { Franchise } from './types/Franchise';
import { Series } from './types/Series';
import { Contract } from './types/Contract';
import { GameClock } from './types/GameClock';
import { AwardEvent } from './types/Awards';
import { generateIndustry, remapLegacyGender } from './generators/personGenerator';
import { createPlayerStudio, createCpuStudios } from './generators/studioGenerator';
import {
  loadPeople,
  savePeople,
  loadMovies,
  saveMovies,
  loadStudios,
  saveStudios,
  loadFranchises,
  saveFranchises,
  loadSeries,
  saveSeries,
  loadContracts,
  saveContracts,
  loadGameClock,
  saveGameClock,
  loadAwardEvents,
  saveAwardEvents,
  loadSaveSlots,
  addSaveSlot,
  removeSaveSlot,
  previewSaveSlot,
  setActiveSlot,
  SaveSlotMeta
} from './storage/storage';
import { MainMenuPage, SaveSlotPreview } from './components/MainMenuPage';
import { NewGamePage } from './components/NewGamePage';
import { PeopleTab } from './components/PeopleTab';
import { Dashboard } from './components/Dashboard';
import { HubTab, HubDestination } from './components/HubTab';
import { BoxOfficeStatsTab } from './components/BoxOfficeStatsTab';
import { ReviewStatsTab } from './components/ReviewStatsTab';
import { WeeklyChartTab } from './components/WeeklyChartTab';
import { MovieCreator } from './components/MovieCreator';
import { AwardsTab } from './components/AwardsTab';
import { AwardCeremonyPage } from './components/AwardCeremonyPage';
import { FranchisesTab } from './components/FranchisesTab';
import { CastingBrowser } from './components/CastingBrowser';
import { CastingDeal } from './components/CastingDeal';
import { PersonProfilePage } from './components/PersonProfilePage';
import { MoviePage } from './components/MoviePage';
import { FranchisePage } from './components/FranchisePage';
import { ReleaseScheduler } from './components/ReleaseScheduler';
import { VersionBanner } from './components/VersionBanner';
import { ConfirmModalHost } from './components/ConfirmModalHost';
import { ensureUpcomingEvents } from './engine/awards';
import { computeProductionBudget } from './engine/budget';
import { depleteEnergy } from './engine/energy';
import { contractPrepaymentCost } from './engine/contracts';
import { franchisesForMovie } from './engine/franchise';
import { advanceOneWeek, GameState } from './engine/gameTick';
import { startingGameDate, addWeeks, parseGameDate, WEEKS_PER_YEAR, isGameDate } from './utils/date';
import { confirmDialog } from './utils/confirmDialog';
import { uid } from './utils/id';

type RootTab = 'Dashboard' | 'Hub' | 'Create' | 'People' | 'Franchises';

// The top-level navigation is a real push/pop page stack, not a single "current tab" -
// per explicit user request, every multi-step process should open a new page rather than
// toggling an inline panel. Root tabs reset the stack to a single entry; everything else
// (Hub sub-pages, casting, a person's profile, a contract negotiation, release scheduling)
// is pushed on top and popped back off, so "Back" always re-renders the page you came from
// rather than just hiding/showing a boolean. See the UI reference notes memory file for
// the fuller rationale - this is the first (casting + scheduling) slice of a larger,
// still-ongoing generalization (franchise/series creation and the movie-creation wizard
// still use the older inline-toggle style).
type Page =
  | { screen: 'Dashboard' }
  | { screen: 'Hub' }
  | { screen: 'HubSub'; dest: HubDestination }
  | { screen: 'Create' }
  | { screen: 'People' }
  | { screen: 'Franchises' }
  | { screen: 'Casting'; movieId: string }
  | { screen: 'PersonProfile'; personId: string; movieId?: string }
  | { screen: 'Contract'; movieId: string; personId: string }
  | { screen: 'Scheduler'; movieId: string }
  | { screen: 'MovieProfile'; movieId: string }
  | { screen: 'FranchiseProfile'; franchiseId: string }
  | { screen: 'AwardCeremony'; eventId: string };

const TOP_NAV_TABS: RootTab[] = ['Dashboard', 'Hub', 'Create', 'People', 'Franchises'];
const HUB_SUB_TABS: HubDestination[] = ['BoxOffice', 'Reviews', 'WeeklyChart', 'Awards', 'Festivals'];

function tabLabel(tab: RootTab): string {
  if (tab === 'Create') return 'Create Movie';
  return tab;
}

type AppPhase = 'mainMenu' | 'newGame' | 'loadingSlot' | 'playing';

function App() {
  const [appPhase, setAppPhase] = useState<AppPhase>('mainMenu');
  const [saveSlots, setSaveSlots] = useState<SaveSlotPreview[]>([]);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [studios, setStudios] = useState<Studio[]>([]);
  const [franchises, setFranchises] = useState<Franchise[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [gameClock, setGameClock] = useState<GameClock | null>(null);
  const [awardEvents, setAwardEvents] = useState<AwardEvent[]>([]);
  const [stack, setStack] = useState<Page[]>([{ screen: 'Dashboard' }]);
  const [jumpWeeks, setJumpWeeks] = useState('');

  const current = stack[stack.length - 1];

  // The Create Movie wizard never saves anything until the movie is actually greenlit -
  // everything typed into it lives only in that component's own local state, so navigating
  // away mid-wizard silently loses it. Warn before letting either navigation path (a
  // different top nav tab, or Main Menu) leave while still on that screen.
  async function confirmLeaveCreateMovie(): Promise<boolean> {
    if (current.screen !== 'Create') return true;
    return confirmDialog("Leave Create Movie now? This movie hasn't been greenlit yet, so it won't be saved.");
  }

  // Root tabs replace the whole stack (switching top-level tabs abandons wherever you were
  // nested); everything else pushes/pops on top of whatever's there.
  async function goToRoot(page: Page) {
    if (page.screen !== 'Create' && !(await confirmLeaveCreateMovie())) return;
    setStack([page]);
  }
  function pushPage(page: Page) {
    setStack((prev) => [...prev, page]);
  }
  function popPages(count = 1) {
    setStack((prev) => (prev.length > count ? prev.slice(0, prev.length - count) : prev.slice(0, 1)));
  }

  function refreshMainMenu() {
    loadSaveSlots()
      .catch((err) => {
        console.error('Failed to load save slots:', err);
        return [] as SaveSlotMeta[];
      })
      .then(async (slots) => {
        const withPreviews = await Promise.all(
          slots.map(async (slot) => {
            const preview = await previewSaveSlot(slot.id).catch(() => null);
            return { ...slot, ...preview } as SaveSlotPreview;
          })
        );
        setSaveSlots(withPreviews);
      });
  }

  useEffect(() => {
    refreshMainMenu();
  }, []);

  async function returnToMainMenu() {
    if (!(await confirmLeaveCreateMovie())) return;
    setActiveSlot(null);
    setPeople(null);
    setMovies([]);
    setStudios([]);
    setFranchises([]);
    setSeries([]);
    setContracts([]);
    setGameClock(null);
    setAwardEvents([]);
    setStack([{ screen: 'Dashboard' }]);
    refreshMainMenu();
    setAppPhase('mainMenu');
  }

  async function startNewGame(studioName: string, startingBudget: number) {
    setAppPhase('loadingSlot');
    const slotId = uid('save');
    setActiveSlot(slotId);

    // A fresh game doesn't start from a dead stop - per explicit user request, CPU studios
    // have already been producing/releasing movies for the past year by the time the
    // player ever sees the industry. Simulated from Week 1 of the year before the game's
    // own start year (see utils/date.ts's START_YEAR), so 52 ticks lands exactly on
    // Week 1 of START_YEAR once the pre-sim is done.
    let state: GameState = {
      movies: [],
      studios: [createPlayerStudio(studioName, startingBudget), ...createCpuStudios()],
      franchises: [],
      series: [],
      people: generateIndustry(),
      gameClock: { currentDate: addWeeks(startingGameDate(), -WEEKS_PER_YEAR) },
      awardEvents: []
    };
    for (let week = 0; week < 52; week++) state = advanceOneWeek(state);

    setPeople(state.people);
    setMovies(state.movies);
    setFranchises(state.franchises);
    setSeries(state.series);
    setContracts([]);
    setStudios(state.studios);
    setGameClock(state.gameClock);
    setAwardEvents(state.awardEvents);

    // Fire-and-forget, same as every other save in this file - a save failure must never
    // block the phase transition below (the player's already looking at the new state).
    savePeople(state.people);
    saveMovies(state.movies);
    saveFranchises(state.franchises);
    saveSeries(state.series);
    saveContracts([]);
    saveStudios(state.studios);
    saveGameClock(state.gameClock);
    saveAwardEvents(state.awardEvents);
    addSaveSlot({ id: slotId, studioName, startingBudget, createdAt: new Date().toISOString() }).catch((err) =>
      console.error('Failed to register save slot:', err)
    );

    setAppPhase('playing');
  }

  async function continueSlot(slotId: string) {
    setAppPhase('loadingSlot');
    setActiveSlot(slotId);

    // Every branch here must settle people/studios/gameClock - even a failed load - or the
    // "Loading the industry…" screen below has no way to ever clear.
    const [savedPeople, savedMovies, savedFranchises, savedContracts, savedStudios, savedClock, savedEvents] = await Promise.all([
      loadPeople().catch((err) => {
        console.error('Failed to load people, regenerating:', err);
        return null;
      }),
      loadMovies().catch((err) => {
        console.error('Failed to load movies, starting empty:', err);
        return null;
      }),
      loadFranchises().catch((err) => {
        console.error('Failed to load franchises, starting empty:', err);
        return null;
      }),
      loadContracts().catch((err) => {
        console.error('Failed to load contracts, starting empty:', err);
        return null;
      }),
      loadStudios().catch((err) => {
        console.error('Failed to load studios, regenerating:', err);
        return null;
      }),
      loadGameClock().catch((err) => {
        console.error('Failed to load game clock, resetting:', err);
        return null;
      }),
      loadAwardEvents().catch((err) => {
        console.error('Failed to load award events, resetting:', err);
        return null;
      })
    ]);

    if (savedPeople && savedPeople.length > 0) {
      // Older saves predate the energy system and/or gender field, or may still carry the
      // removed 'Non-Binary' gender value - default everyone to fully rested with a
      // mid-range recovery rate, and a deterministic (not re-randomized every load) gender,
      // rather than losing the save.
      setPeople(
        savedPeople.map((p) => ({
          ...p,
          energy: p.energy ?? 100,
          energyRecoveryRate: p.energyRecoveryRate ?? 12,
          gender: remapLegacyGender(p.id, p.gender)
        }))
      );
    } else {
      const generated = generateIndustry();
      savePeople(generated);
      setPeople(generated);
    }

    // Movies and franchises are migrated together: older saves had Movie.franchiseId and
    // Franchise.movieIds directly, with no Series in between. A legacy franchise (no
    // seriesIds) gets one synthetic Series created for it (carrying over its old
    // movieIds, same name as the franchise); any movie that pointed at that franchise is
    // repointed at the new series. This runs once - new saves already have seriesIds.
    // Characters may still carry the removed 'Non-Binary' gender value - remap those too,
    // same deterministic approach as Person.gender above. Character.gender is optional, so
    // only touch it when present.
    // A save from before the numbered-week calendar (2026-12-28) has releaseDate in the old
    // ISO format, which no longer compares meaningfully against the new week-format clock -
    // an Announced movie's scheduled release is cleared (and its status reverted to
    // InProduction, so it gets rescheduled normally) rather than left stuck on a date that
    // can never arrive. A Released movie's releaseDate is left as-is - it's a historical
    // record now, not something the sim schedules against.
    const legacyMovies = ((savedMovies ?? []) as (Movie & { franchiseId?: string })[]).map((m) => {
      const needsReleaseDateReset = m.status === 'Announced' && !isGameDate(m.releaseDate);
      return {
        ...m,
        status: needsReleaseDateReset ? 'InProduction' : m.status,
        releaseDate: needsReleaseDateReset ? undefined : m.releaseDate,
        characters: m.characters.map((c) => (c.gender ? { ...c, gender: remapLegacyGender(c.id, c.gender) } : c))
      };
    });
    const legacyFranchises = (savedFranchises ?? []) as (Franchise & { movieIds?: string[] })[];
    const needsMigration = legacyFranchises.some((f) => !f.seriesIds);

    if (!needsMigration) {
      setMovies(legacyMovies.map((m) => ({ ...m, seriesIds: m.seriesIds ?? [] })));
      setFranchises(legacyFranchises);
      loadSeries()
        .catch((err) => {
          console.error('Failed to load series, starting empty:', err);
          return null;
        })
        .then((saved) => setSeries(saved ?? []));
    } else {
      const migratedSeries: Series[] = [];
      const seriesIdByOldFranchiseId = new Map<string, string>();
      const migratedFranchises: Franchise[] = legacyFranchises.map((f) => {
        if (f.seriesIds) return f as Franchise;
        const newSeries: Series = { id: uid('series'), name: f.name, franchiseId: f.id, movieIds: f.movieIds ?? [] };
        migratedSeries.push(newSeries);
        seriesIdByOldFranchiseId.set(f.id, newSeries.id);
        return { id: f.id, name: f.name, studioId: f.studioId, popularity: f.popularity, seriesIds: [newSeries.id] };
      });
      const migratedMovies: Movie[] = legacyMovies.map((m) => {
        if (m.seriesIds) return m as Movie;
        const seriesId = m.franchiseId ? seriesIdByOldFranchiseId.get(m.franchiseId) : undefined;
        const { franchiseId: _drop, ...rest } = m;
        return { ...rest, seriesIds: seriesId ? [seriesId] : [] };
      });

      setMovies(migratedMovies);
      setFranchises(migratedFranchises);
      setSeries(migratedSeries);
      saveMovies(migratedMovies);
      saveFranchises(migratedFranchises);
      saveSeries(migratedSeries);
    }

    setContracts(savedContracts ?? []);

    if (savedStudios && savedStudios.length > 0) {
      // Older saves may predate CPU studios - add them in rather than losing the save.
      const list = savedStudios.some((s) => !s.isPlayer) ? savedStudios : [...savedStudios, ...createCpuStudios()];
      if (list !== savedStudios) saveStudios(list);
      setStudios(list);
    } else {
      const list = [createPlayerStudio(), ...createCpuStudios()];
      saveStudios(list);
      setStudios(list);
    }

    // A save from before the numbered-week calendar predates isGameDate - reset the clock to
    // the new calendar's start rather than keep comparing an ISO date against week-format
    // dates everywhere (see the movie releaseDate comment above for the same reasoning).
    const calendarNeedsReset = !!savedClock && !isGameDate(savedClock.currentDate);
    const clock = savedClock && !calendarNeedsReset ? savedClock : { currentDate: startingGameDate() };
    if (!savedClock || calendarNeedsReset) saveGameClock(clock);
    setGameClock(clock);

    // Award events are seeded once the current date is known, so the very first
    // instance of each festival/awards show lands on the right year. A pre-migration
    // event's own dates are just as stale as the clock was, so start fresh rather than try
    // to reuse them.
    const seeded = ensureUpcomingEvents(calendarNeedsReset ? [] : savedEvents ?? [], clock.currentDate);
    setAwardEvents(seeded);
    saveAwardEvents(seeded);

    setAppPhase('playing');
  }

  function deleteSlot(slotId: string) {
    removeSaveSlot(slotId)
      .catch((err) => {
        console.error('Failed to delete save slot:', err);
        return null;
      })
      .then(() => refreshMainMenu());
  }

  const playerStudio = studios.find((s) => s.isPlayer);

  function handleCreateMovie(
    movie: Movie,
    updatedStudio: Studio,
    newFranchises: Franchise[],
    newSeries: Series[],
    newContracts: Contract[],
    usedContractIds: string[]
  ) {
    const nextMovies = [...movies, movie];
    const nextStudios = studios.map((s) => (s.id === updatedStudio.id ? updatedStudio : s));

    if (people) {
      const hiredIds = [
        ...movie.crew.map((c) => c.personId),
        ...movie.characters.filter((c) => c.actorId).map((c) => c.actorId!)
      ];
      const nextPeople = depleteEnergy(people, hiredIds);
      setPeople(nextPeople);
      savePeople(nextPeople);
    }

    // A new series's franchise is either one just created (already has seriesIds set) or
    // an existing one (needs this series appended) - checking seriesIds already covers it.
    const nextFranchises = [...franchises, ...newFranchises].map((f) => {
      const toAdd = newSeries.filter((s) => s.franchiseId === f.id && !f.seriesIds.includes(s.id));
      return toAdd.length > 0 ? { ...f, seriesIds: [...f.seriesIds, ...toAdd.map((s) => s.id)] } : f;
    });
    // Attach the movie to every series it's in (new or pre-existing) - more than one is a crossover.
    const nextSeries = [...series, ...newSeries].map((s) =>
      movie.seriesIds.includes(s.id) && !s.movieIds.includes(movie.id) ? { ...s, movieIds: [...s.movieIds, movie.id] } : s
    );

    const nextContracts = [...contracts, ...newContracts]
      .map((c) => (usedContractIds.includes(c.id) ? { ...c, moviesRemaining: c.moviesRemaining - 1 } : c))
      .filter((c) => c.moviesRemaining > 0);

    setMovies(nextMovies);
    setStudios(nextStudios);
    setFranchises(nextFranchises);
    setSeries(nextSeries);
    setContracts(nextContracts);
    saveMovies(nextMovies);
    saveStudios(nextStudios);
    saveFranchises(nextFranchises);
    saveSeries(nextSeries);
    saveContracts(nextContracts);
    goToRoot({ screen: 'Dashboard' });
  }

  // Retroactively adds an in-production or released movie to a series it's not already in
  // - the same crossover rule applies: this never removes it from any series it's already in.
  function handleAddToSeries(movieId: string, seriesId: string) {
    const movie = movies.find((m) => m.id === movieId);
    if (!movie || movie.seriesIds.includes(seriesId)) return;

    const nextMovies = movies.map((m) => (m.id === movieId ? { ...m, seriesIds: [...m.seriesIds, seriesId] } : m));
    const nextSeries = series.map((s) =>
      s.id === seriesId && !s.movieIds.includes(movieId) ? { ...s, movieIds: [...s.movieIds, movieId] } : s
    );

    setMovies(nextMovies);
    setSeries(nextSeries);
    saveMovies(nextMovies);
    saveSeries(nextSeries);
  }

  function handleCreateSeriesForMovie(movieId: string, seriesName: string, franchiseChoice: string, newFranchiseName?: string) {
    const movie = movies.find((m) => m.id === movieId);
    if (!movie || !seriesName.trim()) return;

    let franchiseId = franchiseChoice;
    let nextFranchises = franchises;
    if (franchiseChoice === 'NEW' && newFranchiseName?.trim()) {
      const newFranchise: Franchise = {
        id: uid('franchise'),
        name: newFranchiseName.trim(),
        studioId: movie.studioId,
        popularity: 50,
        seriesIds: []
      };
      nextFranchises = [...franchises, newFranchise];
      franchiseId = newFranchise.id;
    }
    if (!franchiseId || franchiseId === 'NEW') return;

    const newSeries: Series = { id: uid('series'), name: seriesName.trim(), franchiseId, movieIds: [movieId] };
    nextFranchises = nextFranchises.map((f) => (f.id === franchiseId ? { ...f, seriesIds: [...f.seriesIds, newSeries.id] } : f));
    const nextSeries = [...series, newSeries];
    const nextMovies = movies.map((m) => (m.id === movieId ? { ...m, seriesIds: [...m.seriesIds, newSeries.id] } : m));

    setMovies(nextMovies);
    setFranchises(nextFranchises);
    setSeries(nextSeries);
    saveMovies(nextMovies);
    saveFranchises(nextFranchises);
    saveSeries(nextSeries);
  }

  function handleScheduleRelease(
    movieId: string,
    marketingStrategy: MarketingStrategy,
    marketingSpend: number,
    releaseDate: string
  ) {
    const movie = movies.find((m) => m.id === movieId);
    if (!movie) return;
    const studio = studios.find((s) => s.id === movie.studioId);
    if (!studio) return;

    // Re-scheduling an already-Announced movie only charges/refunds the delta from what
    // was already committed at the original scheduling - never the full spend again.
    const additionalCost = marketingSpend - (movie.marketingSpend ?? 0);

    const nextMovies = movies.map((m) =>
      m.id === movieId ? { ...m, marketingStrategy, marketingSpend, releaseDate, status: 'Announced' as const } : m
    );
    const nextStudios = studios.map((s) => (s.id === studio.id ? { ...s, cash: s.cash - additionalCost } : s));

    setMovies(nextMovies);
    setStudios(nextStudios);
    saveMovies(nextMovies);
    saveStudios(nextStudios);
  }

  function handleUpdateCast(movieId: string, crew: CrewMember[], characters: Character[]) {
    if (!people) return;
    const peopleById = new Map(people.map((p) => [p.id, p]));
    const prevMovie = movies.find((m) => m.id === movieId);

    // Only someone newly added spends energy - renegotiating an existing assignment's deal
    // (same personId+role, or same character still played by the same actor) doesn't re-hire them.
    const prevCrewKeys = new Set((prevMovie?.crew ?? []).map((c) => `${c.personId}:${c.role}`));
    const prevCastIds = new Set((prevMovie?.characters ?? []).filter((c) => c.actorId).map((c) => c.actorId));
    const newlyHiredIds = [
      ...crew.filter((c) => !prevCrewKeys.has(`${c.personId}:${c.role}`)).map((c) => c.personId),
      ...characters.filter((c) => c.actorId && !prevCastIds.has(c.actorId)).map((c) => c.actorId!)
    ];
    const nextPeople = depleteEnergy(people, newlyHiredIds);
    setPeople(nextPeople);
    savePeople(nextPeople);

    const nextMovies = movies.map((m) => {
      if (m.id !== movieId) return m;
      // The budget keeps tracking who's actually hired - recasting after greenlight
      // changes it too, not just the number set at creation.
      const budget = computeProductionBudget(
        { crew, characters, runtimeMinutes: m.runtimeMinutes, locations: m.locations, locales: m.locales },
        peopleById
      );
      return { ...m, crew, characters, budget };
    });

    setMovies(nextMovies);
    saveMovies(nextMovies);
  }

  // Casting an actor with totalMovies > 1 signs a new long-term contract alongside the
  // normal hire: this movie pays the usual deal.salary (tracked in its own budget like any
  // cast member), plus an immediate, separate cash prepayment covering every movie beyond
  // this one - see engine/contracts.ts.
  function handleSignContract(
    movieId: string,
    characterId: string,
    personId: string,
    deal: Deal,
    totalMovies: number,
    franchiseId: string
  ) {
    const movie = movies.find((m) => m.id === movieId);
    if (!movie || !people) return;
    const character = movie.characters.find((c) => c.id === characterId);
    if (!character) return;
    const studio = studios.find((s) => s.id === movie.studioId);
    if (!studio) return;

    const nextPeople = depleteEnergy(people, [personId]);
    setPeople(nextPeople);
    savePeople(nextPeople);

    const peopleById = new Map(nextPeople.map((p) => [p.id, p]));
    const nextMovies = movies.map((m) => {
      if (m.id !== movieId) return m;
      const nextCharacters = m.characters.map((c) => (c.id === characterId ? { ...c, actorId: personId, actorDeal: deal } : c));
      const budget = computeProductionBudget(
        { crew: m.crew, characters: nextCharacters, runtimeMinutes: m.runtimeMinutes, locations: m.locations, locales: m.locales },
        peopleById
      );
      return { ...m, characters: nextCharacters, budget };
    });

    const prepayment = contractPrepaymentCost(totalMovies, deal.salary);
    const nextStudios = studios.map((s) => (s.id === studio.id ? { ...s, cash: s.cash - prepayment } : s));

    let nextContracts = contracts;
    if (totalMovies > 1) {
      const newContract: Contract = {
        id: uid('contract'),
        personId,
        franchiseId,
        characterName: character.name,
        moviesRemaining: totalMovies - 1,
        totalMovies,
        deal
      };
      nextContracts = [...contracts, newContract];
    }

    setMovies(nextMovies);
    setStudios(nextStudios);
    setContracts(nextContracts);
    saveMovies(nextMovies);
    saveStudios(nextStudios);
    saveContracts(nextContracts);
  }

  // Uses up one movie of an existing contract - free (no cash, no negotiation), but the
  // actor still has to actually be available: this still spends their energy like any hire.
  function handleFulfillContract(movieId: string, characterId: string, contractId: string) {
    const contract = contracts.find((c) => c.id === contractId);
    const movie = movies.find((m) => m.id === movieId);
    if (!contract || !movie || !people) return;

    const nextPeople = depleteEnergy(people, [contract.personId]);
    setPeople(nextPeople);
    savePeople(nextPeople);

    const peopleById = new Map(nextPeople.map((p) => [p.id, p]));
    const nextMovies = movies.map((m) => {
      if (m.id !== movieId) return m;
      const nextCharacters = m.characters.map((c) =>
        c.id === characterId ? { ...c, actorId: contract.personId, actorDeal: contract.deal } : c
      );
      const budget = computeProductionBudget(
        { crew: m.crew, characters: nextCharacters, runtimeMinutes: m.runtimeMinutes, locations: m.locations, locales: m.locales },
        peopleById
      );
      return { ...m, characters: nextCharacters, budget };
    });

    const nextContracts = contracts
      .map((c) => (c.id === contractId ? { ...c, moviesRemaining: c.moviesRemaining - 1 } : c))
      .filter((c) => c.moviesRemaining > 0);

    setMovies(nextMovies);
    setContracts(nextContracts);
    saveMovies(nextMovies);
    saveContracts(nextContracts);
  }

  // These two mirror exactly what used to be inlined into Dashboard's onAddCrew/onAssignActor
  // wiring - now shared, since the Contract page is a top-level page rather than something
  // Dashboard renders directly.
  function handleCastCrewFromContract(movieId: string, personId: string, role: CrewMember['role'], deal: Deal) {
    const movie = movies.find((m) => m.id === movieId);
    if (!movie) return;
    handleUpdateCast(
      movieId,
      // Drop whoever currently holds this role (not just this exact person) - a crew role
      // is a single seat, never shared by two people at once.
      [...movie.crew.filter((c) => c.role !== role), { personId, role, deal }],
      movie.characters
    );
  }

  function handleCastActorFromContract(
    movieId: string,
    personId: string,
    characterId: string,
    deal: Deal,
    totalMovies: number,
    franchiseId?: string
  ) {
    const movie = movies.find((m) => m.id === movieId);
    if (!movie) return;
    if (totalMovies > 1 && franchiseId) {
      handleSignContract(movieId, characterId, personId, deal, totalMovies, franchiseId);
    } else {
      handleUpdateCast(
        movieId,
        movie.crew,
        movie.characters.map((c) => (c.id === characterId ? { ...c, actorId: personId, actorDeal: deal } : c))
      );
    }
  }

  function commitGameState(next: GameState) {
    setMovies(next.movies);
    setStudios(next.studios);
    setFranchises(next.franchises);
    setSeries(next.series);
    setPeople(next.people);
    setGameClock(next.gameClock);
    setAwardEvents(next.awardEvents);
    saveMovies(next.movies);
    saveStudios(next.studios);
    saveFranchises(next.franchises);
    saveSeries(next.series);
    savePeople(next.people);
    saveGameClock(next.gameClock);
    saveAwardEvents(next.awardEvents);
  }

  function handleAdvanceWeek() {
    if (!gameClock || !people) return;
    commitGameState(advanceOneWeek({ movies, studios, franchises, series, people, gameClock, awardEvents }));
  }

  function handleJumpAhead(weeks: number) {
    if (!gameClock || !people || weeks < 1) return;

    let state: GameState = { movies, studios, franchises, series, people, gameClock, awardEvents };
    for (let i = 0; i < weeks; i++) {
      state = advanceOneWeek(state);
    }
    commitGameState(state);
  }

  function handleSubmitToAward(eventId: string, movieId: string) {
    const event = awardEvents.find((e) => e.id === eventId);
    const movie = movies.find((m) => m.id === movieId);
    if (!event || !movie) return;

    const nextEvents = awardEvents.map((e) =>
      e.id === eventId && !e.submittedMovieIds.includes(movieId)
        ? { ...e, submittedMovieIds: [...e.submittedMovieIds, movieId] }
        : e
    );
    setAwardEvents(nextEvents);
    saveAwardEvents(nextEvents);

    // Submitting an unreleased film to a festival books it to premiere there - its review
    // comes from that showing instead of from the eventual wide release.
    const isPremiere = event.type === 'Festival' && movie.status !== 'Released';
    if (isPremiere) {
      const nextMovies = movies.map((m) =>
        m.id === movieId ? { ...m, premiereEventId: event.id, premiereEventName: event.name } : m
      );
      setMovies(nextMovies);
      saveMovies(nextMovies);
    }
  }

  function handleUnsubmitFromAward(eventId: string, movieId: string) {
    const nextEvents = awardEvents.map((e) =>
      e.id === eventId ? { ...e, submittedMovieIds: e.submittedMovieIds.filter((id) => id !== movieId) } : e
    );
    setAwardEvents(nextEvents);
    saveAwardEvents(nextEvents);

    // Unsubmitting a booked-but-not-yet-shown festival premiere releases the movie to book
    // elsewhere - but only if it hasn't already been reviewed from that showing.
    const movie = movies.find((m) => m.id === movieId);
    if (movie?.premiereEventId === eventId && !movie.review) {
      const nextMovies = movies.map((m) =>
        m.id === movieId ? { ...m, premiereEventId: undefined, premiereEventName: undefined } : m
      );
      setMovies(nextMovies);
      saveMovies(nextMovies);
    }
  }

  function renderCastingPage(movieId: string) {
    const movie = movies.find((m) => m.id === movieId);
    if (!movie) return <p className="placeholder-note">That movie isn't around anymore.</p>;
    const franchiseById = new Map(franchises.map((f) => [f.id, f]));
    const seriesById = new Map(series.map((s) => [s.id, s]));
    const movieFranchiseId = franchisesForMovie(movie, seriesById, franchiseById)[0]?.id;

    return (
      <div className="hub-page">
        <button type="button" className="hub-back" onClick={() => popPages(1)}>
          ← Back
        </button>
        <h2>Cast &amp; Crew - {movie.title}</h2>
        <CastingBrowser
          people={people!}
          crew={movie.crew}
          characters={movie.characters}
          franchiseId={movieFranchiseId}
          contracts={contracts}
          onRemoveCrew={(personId, role) =>
            handleUpdateCast(movie.id, movie.crew.filter((c) => !(c.personId === personId && c.role === role)), movie.characters)
          }
          onUnassignActor={(characterId) =>
            handleUpdateCast(
              movie.id,
              movie.crew,
              movie.characters.map((c) => (c.id === characterId ? { ...c, actorId: undefined, actorDeal: undefined } : c))
            )
          }
          onFulfillContract={(characterId, contractId) => handleFulfillContract(movie.id, characterId, contractId)}
          onSelectPerson={(personId) => pushPage({ screen: 'PersonProfile', personId, movieId: movie.id })}
        />
      </div>
    );
  }

  function renderPersonProfilePage(personId: string, movieId?: string) {
    const person = people!.find((p) => p.id === personId);
    if (!person) return <p className="placeholder-note">That person isn't around anymore.</p>;

    return (
      <PersonProfilePage
        person={person}
        movies={movies}
        studios={studios}
        contracts={contracts}
        awardEvents={awardEvents}
        onBack={() => popPages(1)}
        onNegotiate={movieId ? () => pushPage({ screen: 'Contract', movieId, personId }) : undefined}
        onSelectMovie={(selectedMovieId) => pushPage({ screen: 'MovieProfile', movieId: selectedMovieId })}
      />
    );
  }

  function renderContractPage(movieId: string, personId: string) {
    const movie = movies.find((m) => m.id === movieId);
    const person = people!.find((p) => p.id === personId);
    if (!movie || !person) return <p className="placeholder-note">That movie or person isn't around anymore.</p>;
    const franchiseById = new Map(franchises.map((f) => [f.id, f]));
    const seriesById = new Map(series.map((s) => [s.id, s]));
    const movieFranchiseId = franchisesForMovie(movie, seriesById, franchiseById)[0]?.id;

    return (
      <div className="hub-page">
        <CastingDeal
          person={person}
          people={people!}
          crew={movie.crew}
          characters={movie.characters}
          franchiseId={movieFranchiseId}
          contracts={contracts}
          onConfirmCrew={(role, deal) => {
            handleCastCrewFromContract(movie.id, person.id, role, deal);
            popPages(2);
          }}
          onConfirmActor={(characterId, deal, totalMovies) => {
            handleCastActorFromContract(movie.id, person.id, characterId, deal, totalMovies, movieFranchiseId);
            popPages(2);
          }}
          onCancel={() => popPages(1)}
        />
      </div>
    );
  }

  function renderSchedulerPage(movieId: string) {
    const movie = movies.find((m) => m.id === movieId);
    const studio = movie ? studios.find((s) => s.id === movie.studioId) : undefined;
    if (!movie || !studio) return <p className="placeholder-note">That movie isn't around anymore.</p>;

    return (
      <div className="hub-page">
        <ReleaseScheduler
          movie={movie}
          studio={studio}
          currentDate={gameClock!.currentDate}
          onSchedule={(id, strategy, spend, date) => {
            handleScheduleRelease(id, strategy, spend, date);
            popPages(1);
          }}
          onCancel={() => popPages(1)}
        />
      </div>
    );
  }

  function renderMoviePage(movieId: string) {
    const movie = movies.find((m) => m.id === movieId);
    if (!movie) return <p className="placeholder-note">That movie isn't around anymore.</p>;
    const isOwnMovie = movie.studioId === playerStudio!.id;
    const isOwnInProduction = isOwnMovie && movie.status === 'InProduction';
    // A movie booked to premiere at a festival (see Movie.premiereEventId) can't also have
    // its release scheduled until that premiere has actually happened (movie.review gets
    // set then, see engine/awards.ts's processPremieres) - otherwise the player could
    // schedule a wide release that lands before, or clashes with, the festival showing it's
    // still waiting on.
    const awaitingFestivalPremiere = !!movie.premiereEventId && !movie.review;
    // Once scheduled, a movie leaves 'InProduction' for 'Announced' but its release date
    // should still be changeable right up until it actually releases.
    const canOpenScheduler =
      isOwnMovie && !awaitingFestivalPremiere && (movie.status === 'InProduction' || movie.status === 'Announced');

    return (
      <MoviePage
        movie={movie}
        studios={studios}
        series={series}
        franchises={franchises}
        people={people!}
        onBack={() => popPages(1)}
        onSelectPerson={(personId) => pushPage({ screen: 'PersonProfile', personId })}
        onSelectFranchise={(franchiseId) => pushPage({ screen: 'FranchiseProfile', franchiseId })}
        onOpenCasting={isOwnInProduction ? () => pushPage({ screen: 'Casting', movieId: movie.id }) : undefined}
        onOpenScheduler={canOpenScheduler ? () => pushPage({ screen: 'Scheduler', movieId: movie.id }) : undefined}
        awaitingFestivalPremiere={isOwnMovie && awaitingFestivalPremiere}
      />
    );
  }

  function renderFranchisePage(franchiseId: string) {
    const franchise = franchises.find((f) => f.id === franchiseId);
    if (!franchise) return <p className="placeholder-note">That franchise isn't around anymore.</p>;

    return (
      <FranchisePage
        franchise={franchise}
        series={series}
        movies={movies}
        studios={studios}
        contracts={contracts}
        people={people!}
        onBack={() => popPages(1)}
        onSelectMovie={(movieId) => pushPage({ screen: 'MovieProfile', movieId })}
        onSelectPerson={(personId) => pushPage({ screen: 'PersonProfile', personId })}
      />
    );
  }

  function renderAwardCeremonyPage(eventId: string) {
    const event = awardEvents.find((e) => e.id === eventId);
    if (!event) return <p className="placeholder-note">That event isn't around anymore.</p>;

    return <AwardCeremonyPage event={event} movies={movies} people={people!} onBack={() => popPages(1)} />;
  }

  if (appPhase === 'mainMenu') {
    return (
      <>
        <MainMenuPage slots={saveSlots} onNewGame={() => setAppPhase('newGame')} onContinue={continueSlot} onDelete={deleteSlot} />
        <VersionBanner />
        <ConfirmModalHost />
      </>
    );
  }

  if (appPhase === 'newGame') {
    return (
      <>
        <NewGamePage onBack={() => setAppPhase('mainMenu')} onBegin={startNewGame} />
        <VersionBanner />
        <ConfirmModalHost />
      </>
    );
  }

  if (appPhase === 'loadingSlot') {
    return (
      <div className="main-menu">
        <p className="placeholder-note">Loading the industry…</p>
        <VersionBanner />
        <ConfirmModalHost />
      </div>
    );
  }

  return (
    <div>
      <VersionBanner />
      <ConfirmModalHost />
      <header className="app-header">
        <h1>Box Office Sim</h1>
        <nav className="tab-nav">
          {TOP_NAV_TABS.map((t) => (
            <button
              key={t}
              className={
                current.screen === t || (t === 'Hub' && current.screen === 'HubSub') ? 'tab-active' : ''
              }
              onClick={() => goToRoot(t === 'Hub' ? { screen: 'Hub' } : ({ screen: t } as Page))}
            >
              {tabLabel(t)}
            </button>
          ))}
          <button type="button" className="main-menu-return-button" onClick={returnToMainMenu}>
            Main Menu
          </button>
        </nav>
        {gameClock && (
          <div className="game-clock">
            <span>
              Year {parseGameDate(gameClock.currentDate).year}, Week {parseGameDate(gameClock.currentDate).week}
            </span>
            <button type="button" onClick={handleAdvanceWeek}>
              Advance Week
            </button>
            <input
              type="number"
              min={1}
              placeholder="Weeks"
              value={jumpWeeks}
              onChange={(e) => setJumpWeeks(e.target.value)}
            />
            <button
              type="button"
              onClick={() => {
                const weeks = Number(jumpWeeks);
                if (weeks > 0) handleJumpAhead(weeks);
                setJumpWeeks('');
              }}
            >
              Jump Ahead
            </button>
          </div>
        )}
      </header>
      <main className="app-main">
        {!people || !playerStudio || !gameClock ? (
          <p className="placeholder-note">Loading the industry…</p>
        ) : current.screen === 'People' ? (
          <PeopleTab people={people} onSelectPerson={(personId) => pushPage({ screen: 'PersonProfile', personId })} />
        ) : current.screen === 'Dashboard' ? (
          <Dashboard
            movies={movies}
            studios={studios}
            franchises={franchises}
            series={series}
            people={people}
            awardEvents={awardEvents}
            currentDate={gameClock.currentDate}
            playerStudioId={playerStudio.id}
            onAddToSeries={handleAddToSeries}
            onCreateSeries={handleCreateSeriesForMovie}
            onOpenCasting={(movieId) => pushPage({ screen: 'Casting', movieId })}
            onOpenScheduler={(movieId) => pushPage({ screen: 'Scheduler', movieId })}
            onNavigate={(dest) => pushPage({ screen: 'HubSub', dest })}
            onSelectMovie={(movieId) => pushPage({ screen: 'MovieProfile', movieId })}
            onSelectFranchise={(franchiseId) => pushPage({ screen: 'FranchiseProfile', franchiseId })}
          />
        ) : current.screen === 'Hub' ? (
          <HubTab onNavigate={(dest) => pushPage({ screen: 'HubSub', dest })} />
        ) : current.screen === 'HubSub' ? (
          <div className="hub-page">
            <button type="button" className="hub-back" onClick={() => popPages(1)}>
              ← Back to Hub
            </button>
            {current.dest === 'BoxOffice' && (
              <BoxOfficeStatsTab
                movies={movies}
                studios={studios}
                playerStudioId={playerStudio.id}
                onSelectMovie={(movieId) => pushPage({ screen: 'MovieProfile', movieId })}
              />
            )}
            {current.dest === 'Reviews' && (
              <ReviewStatsTab
                movies={movies}
                studios={studios}
                playerStudioId={playerStudio.id}
                onSelectMovie={(movieId) => pushPage({ screen: 'MovieProfile', movieId })}
              />
            )}
            {current.dest === 'WeeklyChart' && (
              <WeeklyChartTab
                movies={movies}
                studios={studios}
                playerStudioId={playerStudio.id}
                onSelectMovie={(movieId) => pushPage({ screen: 'MovieProfile', movieId })}
              />
            )}
            {current.dest === 'Awards' && (
              <AwardsTab
                events={awardEvents.filter((e) => e.type === 'AwardsShow')}
                movies={movies}
                currentDate={gameClock.currentDate}
                playerStudioId={playerStudio.id}
                onSubmit={handleSubmitToAward}
                onUnsubmit={handleUnsubmitFromAward}
                onSelectEvent={(eventId) => pushPage({ screen: 'AwardCeremony', eventId })}
              />
            )}
            {current.dest === 'Festivals' && (
              <AwardsTab
                events={awardEvents.filter((e) => e.type === 'Festival')}
                movies={movies}
                currentDate={gameClock.currentDate}
                playerStudioId={playerStudio.id}
                onSubmit={handleSubmitToAward}
                onUnsubmit={handleUnsubmitFromAward}
                onSelectEvent={(eventId) => pushPage({ screen: 'AwardCeremony', eventId })}
              />
            )}
          </div>
        ) : current.screen === 'Create' ? (
          <MovieCreator
            people={people}
            movies={movies}
            studios={studios}
            studio={playerStudio}
            franchises={franchises.filter((f) => f.studioId === playerStudio.id)}
            series={series.filter((s) => franchises.find((f) => f.id === s.franchiseId)?.studioId === playerStudio.id)}
            contracts={contracts}
            awardEvents={awardEvents}
            onCreate={handleCreateMovie}
          />
        ) : current.screen === 'Franchises' ? (
          <FranchisesTab
            franchises={franchises}
            series={series}
            contracts={contracts}
            people={people}
            movies={movies}
            studios={studios}
            playerStudioId={playerStudio.id}
            onSelectFranchise={(franchiseId) => pushPage({ screen: 'FranchiseProfile', franchiseId })}
            onSelectMovie={(movieId) => pushPage({ screen: 'MovieProfile', movieId })}
          />
        ) : current.screen === 'Casting' ? (
          renderCastingPage(current.movieId)
        ) : current.screen === 'PersonProfile' ? (
          renderPersonProfilePage(current.personId, current.movieId)
        ) : current.screen === 'Contract' ? (
          renderContractPage(current.movieId, current.personId)
        ) : current.screen === 'Scheduler' ? (
          renderSchedulerPage(current.movieId)
        ) : current.screen === 'MovieProfile' ? (
          renderMoviePage(current.movieId)
        ) : current.screen === 'FranchiseProfile' ? (
          renderFranchisePage(current.franchiseId)
        ) : (
          renderAwardCeremonyPage(current.eventId)
        )}
      </main>
    </div>
  );
}

export default App;
