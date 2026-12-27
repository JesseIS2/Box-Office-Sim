import { useEffect, useMemo, useState } from 'react';
import { Genre, GENRES } from '../types/Genre';
import { Billing, Character, CrewMember, Movie } from '../types/Movie';
import { AwardEvent } from '../types/Awards';
import { Deal } from '../types/Deal';
import { Gender, GENDERS, Person } from '../types/Person';
import { Studio } from '../types/Studio';
import { Franchise } from '../types/Franchise';
import { Series } from '../types/Series';
import { Contract } from '../types/Contract';
import { LOCALES } from '../data/locales';
import { LOCATIONS, matchesAnyLocale } from '../data/locations';
import { computeCastCost, computeProductionBudget } from '../engine/budget';
import { computeWritingWeeks } from '../engine/production';
import { contractPrepaymentCost } from '../engine/contracts';
import { uid } from '../utils/id';
import { CastingBrowser } from './CastingBrowser';
import { CastingDeal } from './CastingDeal';
import { PersonProfilePage } from './PersonProfilePage';
import { MovieThumbnail } from './MovieThumbnail';

const STEPS = ['Pitch', 'Locations', 'Casting', 'Budget'] as const;
type Step = (typeof STEPS)[number];

// The Casting step gets its own small push/pop page stack (same idea as App.tsx's
// top-level one) instead of reusing the global Casting/PersonProfile/Contract pages,
// because there's no committed Movie yet for those to look up by id - everything here
// is still local draft state until Greenlight. See the UI reference notes memory file.
type CastingPage = { screen: 'Browser' } | { screen: 'PersonProfile'; personId: string } | { screen: 'Contract'; personId: string };

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString()}`;
}

interface MovieCreatorProps {
  people: Person[];
  movies: Movie[]; // all movies, for the casting step's person-profile sub-page
  studios: Studio[]; // all studios, for the casting step's person-profile sub-page
  studio: Studio;
  franchises: Franchise[]; // this studio's own franchises only
  series: Series[]; // this studio's own series only
  contracts: Contract[]; // all contracts (for fulfill lookups and to block double-signing)
  awardEvents: AwardEvent[]; // for the casting step's person-profile sub-page
  onCreate: (
    movie: Movie,
    updatedStudio: Studio,
    newFranchises: Franchise[],
    newSeries: Series[],
    newContracts: Contract[],
    usedContractIds: string[]
  ) => void;
}

export function MovieCreator({ people, movies, studios, studio, franchises, series, contracts, awardEvents, onCreate }: MovieCreatorProps) {
  const [step, setStep] = useState<Step>('Pitch');
  const [castingStack, setCastingStack] = useState<CastingPage[]>([{ screen: 'Browser' }]);
  const castingPage = castingStack[castingStack.length - 1];

  // Leaving the Casting step always resets its nested stack - coming back later starts
  // fresh at the browser rather than reopening wherever you last drilled into.
  useEffect(() => {
    if (step !== 'Casting') setCastingStack([{ screen: 'Browser' }]);
  }, [step]);

  function pushCastingPage(page: CastingPage) {
    setCastingStack((prev) => [...prev, page]);
  }
  function popCastingPages(count = 1) {
    setCastingStack((prev) => (prev.length > count ? prev.slice(0, prev.length - count) : prev.slice(0, 1)));
  }
  const [title, setTitle] = useState('');
  const [genres, setGenres] = useState<Genre[]>([]);
  const [locales, setLocales] = useState<string[]>([]);
  // Selected existing + just-created series this movie will belong to - more than one
  // means a crossover (see types/Series.ts).
  const [selectedSeriesIds, setSelectedSeriesIds] = useState<string[]>([]);
  const [pendingNewSeries, setPendingNewSeries] = useState<Series[]>([]);
  const [pendingNewFranchises, setPendingNewFranchises] = useState<Franchise[]>([]);
  const [creatingSeries, setCreatingSeries] = useState(false);
  const [newSeriesName, setNewSeriesName] = useState('');
  const [newSeriesFranchiseChoice, setNewSeriesFranchiseChoice] = useState(''); // '' = unset, 'NEW' = create, else an existing franchise id
  const [newFranchiseNameDraft, setNewFranchiseNameDraft] = useState('');
  const [characters, setCharacters] = useState<Character[]>([]);
  const [newCharacterName, setNewCharacterName] = useState('');
  const [newCharacterBilling, setNewCharacterBilling] = useState<Billing>('Supporting');
  const [newCharacterGender, setNewCharacterGender] = useState<Gender | ''>('');
  const [editingCharacterId, setEditingCharacterId] = useState<string | null>(null);
  const [editCharacterName, setEditCharacterName] = useState('');
  const [editCharacterBilling, setEditCharacterBilling] = useState<Billing>('Supporting');
  const [editCharacterGender, setEditCharacterGender] = useState<Gender | ''>('');
  const [locationIds, setLocationIds] = useState<string[]>([]);
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [runtimeMinutes, setRuntimeMinutes] = useState(110);
  const [error, setError] = useState<string | null>(null);
  const [genreToAdd, setGenreToAdd] = useState<Genre | ''>('');
  const [localeToAdd, setLocaleToAdd] = useState('');
  const [pendingContracts, setPendingContracts] = useState<Contract[]>([]);
  const [usedContractIds, setUsedContractIds] = useState<string[]>([]);

  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const allFranchises = useMemo(() => [...franchises, ...pendingNewFranchises], [franchises, pendingNewFranchises]);
  const allSeries = useMemo(() => [...series, ...pendingNewSeries], [series, pendingNewSeries]);
  const franchiseNameById = useMemo(() => new Map(allFranchises.map((f) => [f.id, f.name])), [allFranchises]);
  const allContracts = useMemo(() => [...contracts, ...pendingContracts], [contracts, pendingContracts]);
  // The first franchise reached through any series this movie is already in - contracts
  // only make sense once the movie actually belongs to a franchise.
  const primaryFranchiseId = useMemo(
    () => selectedSeriesIds.map((id) => allSeries.find((s) => s.id === id)?.franchiseId).find((id): id is string => !!id),
    [selectedSeriesIds, allSeries]
  );

  const castCost = useMemo(() => computeCastCost({ crew, characters }, peopleById), [crew, characters, peopleById]);

  // The budget is never typed in - it's always the real cost of who's hired plus
  // production overhead, so it actually reflects the choices made in earlier steps.
  const budget = useMemo(
    () => computeProductionBudget({ crew, characters, runtimeMinutes, locations: locationIds, locales }, peopleById),
    [crew, characters, runtimeMinutes, locationIds, locales, peopleById]
  );

  function toggleGenre(genre: Genre) {
    setGenres((prev) => {
      if (prev.includes(genre)) return prev.filter((g) => g !== genre);
      if (prev.length >= 3) return prev;
      return [...prev, genre];
    });
  }

  function toggleLocale(localeId: string) {
    setLocales((prev) => (prev.includes(localeId) ? prev.filter((id) => id !== localeId) : [...prev, localeId]));
  }

  function addCharacter() {
    if (!newCharacterName.trim()) return;
    setCharacters((prev) => [
      ...prev,
      {
        id: uid('character'),
        name: newCharacterName.trim(),
        billing: newCharacterBilling,
        gender: newCharacterGender || undefined
      }
    ]);
    setNewCharacterName('');
    setNewCharacterBilling('Supporting');
    setNewCharacterGender('');
  }

  function removeCharacter(characterId: string) {
    setCharacters((prev) => prev.filter((c) => c.id !== characterId));
    if (editingCharacterId === characterId) setEditingCharacterId(null);
  }

  function startEditingCharacter(character: Character) {
    setEditingCharacterId(character.id);
    setEditCharacterName(character.name);
    setEditCharacterBilling(character.billing);
    setEditCharacterGender(character.gender ?? '');
  }

  function saveEditingCharacter() {
    if (!editingCharacterId || !editCharacterName.trim()) return;
    const characterId = editingCharacterId;
    setCharacters((prev) =>
      prev.map((c) =>
        c.id === characterId
          ? { ...c, name: editCharacterName.trim(), billing: editCharacterBilling, gender: editCharacterGender || undefined }
          : c
      )
    );
    setEditingCharacterId(null);
  }

  function toggleSeries(seriesId: string) {
    setSelectedSeriesIds((prev) => (prev.includes(seriesId) ? prev.filter((id) => id !== seriesId) : [...prev, seriesId]));
  }

  function confirmNewSeries() {
    if (!newSeriesName.trim() || !newSeriesFranchiseChoice) return;
    let franchiseId = newSeriesFranchiseChoice;
    if (newSeriesFranchiseChoice === 'NEW') {
      if (!newFranchiseNameDraft.trim()) return;
      const newFranchise: Franchise = {
        id: uid('franchise'),
        name: newFranchiseNameDraft.trim(),
        studioId: studio.id,
        popularity: 50,
        seriesIds: []
      };
      franchiseId = newFranchise.id;
      setPendingNewFranchises((prev) => [...prev, newFranchise]);
    }
    const newSeries: Series = { id: uid('series'), name: newSeriesName.trim(), franchiseId, movieIds: [] };
    setPendingNewSeries((prev) => [...prev, newSeries]);
    setSelectedSeriesIds((prev) => [...prev, newSeries.id]);
    setCreatingSeries(false);
    setNewSeriesName('');
    setNewSeriesFranchiseChoice('');
    setNewFranchiseNameDraft('');
  }

  function toggleLocation(locationId: string) {
    setLocationIds((prev) =>
      prev.includes(locationId) ? prev.filter((id) => id !== locationId) : [...prev, locationId]
    );
  }

  function addCrewMember(personId: string, role: CrewMember['role'], deal: Deal) {
    // Drop whoever currently holds this role (not just this exact person) - a crew role
    // is a single seat, never shared by two people at once.
    setCrew((prev) => [...prev.filter((c) => c.role !== role), { personId, role, deal }]);
  }

  function removeCrewMember(personId: string, role: CrewMember['role']) {
    setCrew((prev) => prev.filter((c) => !(c.personId === personId && c.role === role)));
  }

  function assignActor(characterId: string, personId: string, deal: Deal, totalMovies: number) {
    setCharacters((prev) =>
      prev.map((c) => (c.id === characterId ? { ...c, actorId: personId, actorDeal: deal } : c))
    );
    if (totalMovies > 1 && primaryFranchiseId) {
      const character = characters.find((c) => c.id === characterId);
      if (character) {
        const newContract: Contract = {
          id: uid('contract'),
          personId,
          franchiseId: primaryFranchiseId,
          characterName: character.name,
          moviesRemaining: totalMovies - 1,
          totalMovies,
          deal
        };
        setPendingContracts((prev) => [...prev, newContract]);
      }
    }
  }

  function fulfillContract(characterId: string, contractId: string) {
    const contract = allContracts.find((c) => c.id === contractId);
    if (!contract) return;
    setCharacters((prev) =>
      prev.map((c) => (c.id === characterId ? { ...c, actorId: contract.personId, actorDeal: contract.deal } : c))
    );
    setUsedContractIds((prev) => [...prev, contractId]);
  }

  function unassignActor(characterId: string) {
    setCharacters((prev) =>
      prev.map((c) => (c.id === characterId ? { ...c, actorId: undefined, actorDeal: undefined } : c))
    );
  }

  function goNext() {
    setError(null);
    if (step === 'Pitch') {
      if (!title.trim()) return setError('Give the movie a title.');
      if (genres.length === 0) return setError('Pick at least one genre.');
      if (locales.length === 0) return setError('Pick at least one setting.');
      setStep('Locations');
    } else if (step === 'Locations') {
      if (locationIds.length === 0) return setError('Pick at least one filming location.');
      setStep('Casting');
    } else if (step === 'Casting') {
      setStep('Budget');
    }
  }

  function goBack() {
    setError(null);
    const index = STEPS.indexOf(step);
    if (index > 0) setStep(STEPS[index - 1]);
  }

  function handleGreenlight() {
    setError(null);
    if (!crew.some((c) => c.role === 'Writer')) {
      return setError('A movie needs at least one writer before it can go into production. Everything else can be filled in during filming.');
    }
    // Contract prepayments are a separate upfront cash cost, on top of the production budget.
    const contractPrepayment = pendingContracts.reduce(
      (sum, c) => sum + contractPrepaymentCost(c.totalMovies, c.deal.salary),
      0
    );
    if (budget + contractPrepayment > studio.cash) {
      return setError(
        `${studio.name} only has ${formatMoney(studio.cash)} on hand - this production plus signed contracts would cost ${formatMoney(
          budget + contractPrepayment
        )}.`
      );
    }

    const movieId = uid('movie');

    const movie: Movie = {
      id: movieId,
      title: title.trim(),
      genres,
      locales,
      locations: locationIds,
      characters,
      crew,
      runtimeMinutes,
      budget,
      productionPhase: 'Writing',
      productionWeeksRemaining: computeWritingWeeks({ crew, runtimeMinutes }, peopleById),
      seriesIds: selectedSeriesIds,
      studioId: studio.id,
      status: 'InProduction',
      boxOffice: []
    };

    const updatedStudio: Studio = {
      ...studio,
      cash: studio.cash - budget - contractPrepayment,
      movieIds: [...studio.movieIds, movie.id]
    };

    onCreate(movie, updatedStudio, pendingNewFranchises, pendingNewSeries, pendingContracts, usedContractIds);

    setStep('Pitch');
    setTitle('');
    setGenres([]);
    setLocales([]);
    setCharacters([]);
    setLocationIds([]);
    setCrew([]);
    setRuntimeMinutes(110);
    setSelectedSeriesIds([]);
    setPendingNewSeries([]);
    setPendingNewFranchises([]);
    setCreatingSeries(false);
    setNewSeriesName('');
    setNewSeriesFranchiseChoice('');
    setNewFranchiseNameDraft('');
    setPendingContracts([]);
    setUsedContractIds([]);
  }

  return (
    <div className="movie-creator">
      <div className="studio-cash">{studio.name}: {formatMoney(studio.cash)} on hand</div>

      <div className="wizard-steps">
        {STEPS.map((s) => (
          <span key={s} className={s === step ? 'wizard-step wizard-step-active' : 'wizard-step'}>
            {s}
          </span>
        ))}
      </div>

      {step === 'Pitch' && (
        <div className="profile-grid">
          <div className="card profile-identity-card movie-creator-header">
            <MovieThumbnail movieId="pitch-preview" genres={genres.length > 0 ? genres : ['Drama']} size="large" />
            <input
              className="movie-creator-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Movie title"
            />
          </div>

          <div className="card">
            <h3>Genres ({genres.length}/3)</h3>
            {genres.length > 0 && (
              <ul className="editor-row-list">
                {genres.map((genre, i) => (
                  <li key={genre} className="editor-row">
                    <span>
                      {i === 0 && (
                        <span className="genre-star" title="Primary genre">
                          ★{' '}
                        </span>
                      )}
                      {genre}
                    </span>
                    <button
                      type="button"
                      className="btn-remove-icon"
                      onClick={() => toggleGenre(genre)}
                      aria-label={`Remove ${genre}`}
                    >
                      🗑
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {genres.length < 3 && (
              <div className="editor-add-row">
                <select value={genreToAdd} onChange={(e) => setGenreToAdd(e.target.value as Genre)}>
                  <option value="" disabled>
                    Choose a genre…
                  </option>
                  {GENRES.filter((g) => !genres.includes(g)).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-add"
                  disabled={!genreToAdd}
                  onClick={() => {
                    if (genreToAdd) {
                      toggleGenre(genreToAdd);
                      setGenreToAdd('');
                    }
                  }}
                >
                  Add +
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <h3>Settings</h3>
            {locales.length > 0 && (
              <ul className="editor-row-list">
                {locales.map((localeId) => (
                  <li key={localeId} className="editor-row">
                    <span>{LOCALES.find((l) => l.id === localeId)?.name ?? localeId}</span>
                    <button
                      type="button"
                      className="btn-remove-icon"
                      onClick={() => toggleLocale(localeId)}
                      aria-label="Remove setting"
                    >
                      🗑
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {LOCALES.some((l) => !locales.includes(l.id)) && (
              <div className="editor-add-row">
                <select value={localeToAdd} onChange={(e) => setLocaleToAdd(e.target.value)}>
                  <option value="" disabled>
                    Choose a setting…
                  </option>
                  {LOCALES.filter((l) => !locales.includes(l.id)).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-add"
                  disabled={!localeToAdd}
                  onClick={() => {
                    if (localeToAdd) {
                      toggleLocale(localeToAdd);
                      setLocaleToAdd('');
                    }
                  }}
                >
                  Add +
                </button>
              </div>
            )}
          </div>

          <div className="card profile-filmography-card">
            <h3>Characters</h3>
            {characters.length > 0 && (
              <ul className="editor-row-list">
                {characters.map((c) =>
                  editingCharacterId === c.id ? (
                    <li key={c.id} className="editor-row character-form">
                      <input
                        type="text"
                        placeholder="Character name"
                        value={editCharacterName}
                        onChange={(e) => setEditCharacterName(e.target.value)}
                        autoFocus
                      />
                      <select value={editCharacterBilling} onChange={(e) => setEditCharacterBilling(e.target.value as Billing)}>
                        <option value="Lead">Lead</option>
                        <option value="Supporting">Supporting</option>
                      </select>
                      <select value={editCharacterGender} onChange={(e) => setEditCharacterGender(e.target.value as Gender | '')}>
                        <option value="">Gender (unspecified)</option>
                        {GENDERS.map((gender) => (
                          <option key={gender} value={gender}>
                            {gender}
                          </option>
                        ))}
                      </select>
                      <button type="button" className="btn-add" onClick={saveEditingCharacter}>
                        Save
                      </button>
                      <button type="button" onClick={() => setEditingCharacterId(null)}>
                        Cancel
                      </button>
                    </li>
                  ) : (
                    <li key={c.id} className="editor-row">
                      <span>
                        {c.name}{' '}
                        <span className="character-billing">
                          ({c.billing}
                          {c.gender ? `, ${c.gender}` : ''})
                        </span>
                        {c.actorId && <span className="character-billing"> - cast</span>}
                      </span>
                      <span>
                        <button
                          type="button"
                          className="btn-remove-icon"
                          onClick={() => startEditingCharacter(c)}
                          aria-label={`Edit ${c.name}`}
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          className="btn-remove-icon"
                          onClick={() => removeCharacter(c.id)}
                          aria-label={`Remove ${c.name}`}
                        >
                          🗑
                        </button>
                      </span>
                    </li>
                  )
                )}
              </ul>
            )}
            <div className="character-form">
              <input
                type="text"
                placeholder="Character name"
                value={newCharacterName}
                onChange={(e) => setNewCharacterName(e.target.value)}
              />
              <select value={newCharacterBilling} onChange={(e) => setNewCharacterBilling(e.target.value as Billing)}>
                <option value="Lead">Lead</option>
                <option value="Supporting">Supporting</option>
              </select>
              <select value={newCharacterGender} onChange={(e) => setNewCharacterGender(e.target.value as Gender | '')}>
                <option value="">Gender (unspecified)</option>
                {GENDERS.map((gender) => (
                  <option key={gender} value={gender}>
                    {gender}
                  </option>
                ))}
              </select>
              <button type="button" className="btn-add" onClick={addCharacter}>
                Add +
              </button>
            </div>
          </div>

          <div className="card profile-filmography-card">
            <h3>Series{selectedSeriesIds.length > 1 ? ' (crossover)' : ''}</h3>
            {selectedSeriesIds.length > 0 && (
              <ul className="editor-row-list">
                {selectedSeriesIds.map((id) => {
                  const s = allSeries.find((x) => x.id === id);
                  if (!s) return null;
                  return (
                    <li key={id} className="editor-row">
                      <span>
                        {s.name} ({franchiseNameById.get(s.franchiseId) ?? 'Unknown Franchise'})
                      </span>
                      <button
                        type="button"
                        className="btn-remove-icon"
                        onClick={() => toggleSeries(id)}
                        aria-label={`Remove ${s.name}`}
                      >
                        🗑
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {allSeries.filter((s) => !selectedSeriesIds.includes(s.id)).length > 0 && (
              <div className="chip-row">
                {allSeries
                  .filter((s) => !selectedSeriesIds.includes(s.id))
                  .map((s) => (
                    <button type="button" key={s.id} className="chip" onClick={() => toggleSeries(s.id)}>
                      {s.name} ({franchiseNameById.get(s.franchiseId) ?? 'Unknown Franchise'})
                    </button>
                  ))}
              </div>
            )}
            {!creatingSeries ? (
              <button type="button" className="btn-add" onClick={() => setCreatingSeries(true)}>
                + New Series
              </button>
            ) : (
              <div className="editor-add-row editor-add-row-wrap">
                <input
                  value={newSeriesName}
                  onChange={(e) => setNewSeriesName(e.target.value)}
                  placeholder="Series name"
                />
                <select value={newSeriesFranchiseChoice} onChange={(e) => setNewSeriesFranchiseChoice(e.target.value)}>
                  <option value="" disabled>
                    Franchise…
                  </option>
                  {allFranchises.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                  <option value="NEW">+ New franchise…</option>
                </select>
                {newSeriesFranchiseChoice === 'NEW' && (
                  <input
                    value={newFranchiseNameDraft}
                    onChange={(e) => setNewFranchiseNameDraft(e.target.value)}
                    placeholder="Franchise name"
                  />
                )}
                <button type="button" className="btn-add" onClick={confirmNewSeries}>
                  Add +
                </button>
                <button type="button" onClick={() => setCreatingSeries(false)}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {step === 'Locations' && (
        <div className="wizard-panel">
          <p className="placeholder-note">
            Filming in a location that suits one of your chosen settings costs less and sells the setting better
            than forcing a mismatched one.
          </p>
          <div className="location-grid">
            {LOCATIONS.map((loc) => {
              const matched = matchesAnyLocale(loc, locales);
              return (
                <button
                  type="button"
                  key={loc.id}
                  className={`location-card ${locationIds.includes(loc.id) ? 'location-selected' : ''}`}
                  onClick={() => toggleLocation(loc.id)}
                >
                  <div className="location-name">{loc.name}</div>
                  <div className={matched ? 'location-fit location-fit-good' : 'location-fit location-fit-poor'}>
                    {matched ? 'Great fit' : 'Poor fit'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 'Casting' && (
        <div className="wizard-panel">
          {castingPage.screen === 'Browser' && (
            <>
              <p className="placeholder-note">
                Casting and crewing stay open after you greenlight - only a writer is required to start production.
              </p>
              <CastingBrowser
                people={people}
                crew={crew}
                characters={characters}
                franchiseId={primaryFranchiseId}
                contracts={allContracts}
                onRemoveCrew={removeCrewMember}
                onUnassignActor={unassignActor}
                onFulfillContract={fulfillContract}
                onSelectPerson={(personId) => pushCastingPage({ screen: 'PersonProfile', personId })}
              />
            </>
          )}
          {castingPage.screen === 'PersonProfile' &&
            (() => {
              const person = peopleById.get(castingPage.personId);
              if (!person) return <p className="placeholder-note">That person isn't around anymore.</p>;
              return (
                <PersonProfilePage
                  person={person}
                  movies={movies}
                  studios={studios}
                  contracts={contracts}
                  awardEvents={awardEvents}
                  onBack={() => popCastingPages(1)}
                  onNegotiate={() => pushCastingPage({ screen: 'Contract', personId: person.id })}
                />
              );
            })()}
          {castingPage.screen === 'Contract' &&
            (() => {
              const person = peopleById.get(castingPage.personId);
              if (!person) return <p className="placeholder-note">That person isn't around anymore.</p>;
              return (
                <CastingDeal
                  person={person}
                  people={people}
                  crew={crew}
                  characters={characters}
                  franchiseId={primaryFranchiseId}
                  contracts={allContracts}
                  onConfirmCrew={(role, deal) => {
                    addCrewMember(person.id, role, deal);
                    popCastingPages(2);
                  }}
                  onConfirmActor={(characterId, deal, totalMovies) => {
                    assignActor(characterId, person.id, deal, totalMovies);
                    popCastingPages(2);
                  }}
                  onCancel={() => popCastingPages(1)}
                />
              );
            })()}
        </div>
      )}

      {step === 'Budget' && (
        <div className="profile-grid">
          <div className="card">
            <h3>Runtime</h3>
            <div className="slider-row">
              <input
                type="range"
                min={70}
                max={240}
                value={runtimeMinutes}
                onChange={(e) => setRuntimeMinutes(Number(e.target.value))}
              />
              <span className="slider-value">{runtimeMinutes} min</span>
            </div>
          </div>

          <div className="card">
            <h3>Budget</h3>
            <div className="budget-breakdown">
              <div>Cast/crew cost: {formatMoney(castCost)}</div>
              <div className="budget-total">Production Budget: {formatMoney(budget)}</div>
              <p className="placeholder-note">
                The budget isn't something you set - it's the real cost of who you've hired plus production
                overhead. Change the cast, crew, or runtime to change it.
              </p>
            </div>
          </div>
        </div>
      )}

      {error && <div className="form-error">{error}</div>}

      <div className="wizard-nav">
        {step !== 'Pitch' && (
          <button type="button" onClick={goBack}>
            Back
          </button>
        )}
        {step !== 'Budget' ? (
          <button type="button" className="submit-button" onClick={goNext}>
            Next
          </button>
        ) : (
          <button type="button" className="submit-button" onClick={handleGreenlight}>
            Greenlight Movie
          </button>
        )}
      </div>
    </div>
  );
}
