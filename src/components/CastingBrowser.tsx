import { useMemo, useState } from 'react';
import { Person, PRIMARY_SKILL_OF_ROLE, Role, ROLES } from '../types/Person';
import { Character, CrewMember } from '../types/Movie';
import { Deal } from '../types/Deal';
import { Contract } from '../types/Contract';
import { skillTier, starString } from '../generators/scouting';
import { CastingDeal } from './CastingDeal';
import { hasEnergyForRole } from '../engine/energy';
import { findActiveContractForCharacter } from '../engine/contracts';
import { missingRequirements } from '../engine/production';
import { formatMoney } from '../utils/format';

type CrewRole = CrewMember['role'];
type SortBy = 'fame' | 'fit' | 'energy' | 'salary' | 'name';

// Module-level, not component state - hiring a cast/crew member through the push-navigation
// flow (onSelectPerson) navigates away to a Person/Contract page and back, which unmounts
// and remounts this component via the page stack, so a plain useState here would reset to
// the default every time. Living outside the component survives that remount.
let lastSortBy: SortBy = 'fame';

const SORT_LABELS: Record<SortBy, string> = {
  fame: 'Fame',
  fit: 'Best Fit',
  energy: 'Energy',
  salary: 'Expects',
  name: 'Name'
};

interface CastingBrowserProps {
  people: Person[];
  crew: CrewMember[];
  characters: Character[];
  franchiseId?: string;
  contracts: Contract[];
  // Negotiating a brand-new deal is handled two different ways depending on the caller:
  // MovieCreator (still a single-page wizard) passes onAddCrew/onAssignActor and gets the
  // old inline CastingDeal. Anywhere reached through the top-level page stack instead
  // passes onSelectPerson, which navigates to a Person page (and from there, a separate
  // Contract page) rather than opening CastingDeal in place - see App.tsx.
  onAddCrew?: (personId: string, role: CrewRole, deal: Deal) => void;
  onRemoveCrew: (personId: string, role: CrewRole) => void;
  onAssignActor?: (characterId: string, personId: string, deal: Deal, totalMovies: number) => void;
  onUnassignActor: (characterId: string) => void;
  onFulfillContract: (characterId: string, contractId: string) => void;
  onSelectPerson?: (personId: string) => void;
}

// The skill a person is best suited for, purely as a hint - nothing stops the player
// from casting them against type.
function bestSkillHint(person: Person) {
  return [...ROLES]
    .map((role) => ({ role, tier: skillTier(person, PRIMARY_SKILL_OF_ROLE[role]) }))
    .sort((a, b) => b.tier.stars - a.tier.stars)[0];
}

export function CastingBrowser({
  people,
  crew,
  characters,
  franchiseId,
  contracts,
  onAddCrew,
  onRemoveCrew,
  onAssignActor,
  onUnassignActor,
  onFulfillContract,
  onSelectPerson
}: CastingBrowserProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | ''>('');
  const [sortBy, setSortByState] = useState<SortBy>(lastSortBy);
  const setSortBy = (next: SortBy) => {
    lastSortBy = next;
    setSortByState(next);
  };
  const [castingPersonId, setCastingPersonId] = useState<string | null>(null);

  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const matches = people.filter(
      (p) => (!term || p.name.toLowerCase().includes(term)) && (!roleFilter || p.roles.includes(roleFilter))
    );

    return matches.sort((a, b) => {
      switch (sortBy) {
        case 'fame':
          return b.fame - a.fame;
        case 'energy':
          return b.energy - a.energy;
        case 'salary':
          return a.salaryExpectation - b.salaryExpectation;
        case 'fit':
          return bestSkillHint(b).tier.stars - bestSkillHint(a).tier.stars;
        case 'name':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });
  }, [people, search, roleFilter, sortBy]);

  const stillNeeded = useMemo(() => missingRequirements({ crew, characters }), [crew, characters]);

  const totalCost = useMemo(() => {
    const crewCost = crew.reduce((sum, c) => sum + (c.deal?.salary ?? 0), 0);
    const castCost = characters.reduce((sum, c) => sum + (c.actorDeal?.salary ?? 0), 0);
    return crewCost + castCost;
  }, [crew, characters]);

  // Push-navigation mode (onSelectPerson) never opens CastingDeal inline - it navigates to
  // a Person page instead, so the old local castingPersonId toggle is simply unused then.
  const castingPerson = !onSelectPerson && castingPersonId ? peopleById.get(castingPersonId) : undefined;

  if (castingPerson && onAddCrew && onAssignActor) {
    return (
      <CastingDeal
        person={castingPerson}
        people={people}
        crew={crew}
        characters={characters}
        franchiseId={franchiseId}
        contracts={contracts}
        onConfirmCrew={(role, deal) => {
          onAddCrew(castingPerson.id, role, deal);
          setCastingPersonId(null);
        }}
        onConfirmActor={(characterId, deal, totalMovies) => {
          onAssignActor(characterId, castingPerson.id, deal, totalMovies);
          setCastingPersonId(null);
        }}
        onCancel={() => setCastingPersonId(null)}
      />
    );
  }

  return (
    <div className="casting-browser">
      <div className="casting-summary">
        <strong>{crew.length}</strong> crew, <strong>{characters.filter((c) => c.actorId).length}</strong>/
        {characters.length} characters cast - committed salary {formatMoney(totalCost)}
        <br />
        {stillNeeded.length > 0 ? (
          <span className="character-unfilled">Still need: {stillNeeded.join(', ')}</span>
        ) : (
          <span>Fully cast ✓</span>
        )}
      </div>

      {characters.length > 0 && (
        <ul className="character-list">
          {characters.map((character) => (
            <li key={character.id}>
              <span className="character-name">
                {character.name}{' '}
                <span className="character-billing">
                  ({character.billing}
                  {character.gender ? `, ${character.gender}` : ''})
                </span>
              </span>
              {character.actorId ? (
                <>
                  <span>
                    {peopleById.get(character.actorId)?.name ?? 'Unknown'}
                    {character.actorDeal
                      ? ` - ${formatMoney(character.actorDeal.salary)}${
                          character.actorDeal.points > 0 ? ` + ${character.actorDeal.points}pts` : ''
                        }`
                      : ''}
                  </span>
                  <button type="button" className="remove-btn" onClick={() => onUnassignActor(character.id)}>
                    Unassign
                  </button>
                </>
              ) : (
                <>
                  <span className="character-unfilled">Unfilled</span>
                  {franchiseId &&
                    (() => {
                      const contract = findActiveContractForCharacter(contracts, franchiseId, character.name);
                      if (!contract) return null;
                      const contractActor = peopleById.get(contract.personId);
                      if (!contractActor) return null;
                      return hasEnergyForRole(contractActor) ? (
                        <button
                          type="button"
                          className="contract-fulfill-btn"
                          onClick={() => onFulfillContract(character.id, contract.id)}
                        >
                          Use contract: {contractActor.name} ({contract.moviesRemaining} left) - Free
                        </button>
                      ) : (
                        <span className="energy-low">{contractActor.name} is too drained to fulfill this week.</span>
                      );
                    })()}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="people-toolbar">
        <input
          type="text"
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label>
          Role:{' '}
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as Role | '')}>
            <option value="">All</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by:{' '}
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)}>
            {(Object.keys(SORT_LABELS) as SortBy[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </select>
        </label>
        <span className="people-count">{filtered.length} people</span>
      </div>

      <div className="casting-table-wrap">
        <table className="people-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Gender</th>
              <th>Fame</th>
              <th>Energy</th>
              <th>Expects</th>
              <th>Best fit</th>
              <th>On this movie</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((person) => {
              const hint = bestSkillHint(person);
              const personCrewRoles = crew.filter((c) => c.personId === person.id);
              const playingCharacter = characters.find((c) => c.actorId === person.id);
              return (
                <tr key={person.id}>
                  <td>
                    {onSelectPerson ? (
                      <button type="button" className="person-name-link" onClick={() => onSelectPerson(person.id)}>
                        {person.name}
                      </button>
                    ) : (
                      person.name
                    )}
                  </td>
                  <td>{person.gender}</td>
                  <td>{person.fame}</td>
                  <td className={hasEnergyForRole(person) ? '' : 'energy-low'}>
                    {person.energy}/100{!hasEnergyForRole(person) && ' (resting)'}
                  </td>
                  <td>{formatMoney(person.salaryExpectation)}</td>
                  <td>
                    <span className="skill-hint">
                      {starString(hint.tier.stars)} {hint.role}
                    </span>
                  </td>
                  <td className="role-actions">
                    {personCrewRoles.map((c) => (
                      <span key={c.role} className="role-action-group">
                        <span className="skill-hint">{c.role}</span>
                        <button type="button" className="remove-btn" onClick={() => onRemoveCrew(person.id, c.role)}>
                          Remove
                        </button>
                      </span>
                    ))}
                    {playingCharacter && <span className="skill-hint">Playing {playingCharacter.name}</span>}
                    {personCrewRoles.length === 0 && !playingCharacter && (
                      <span className="character-unfilled">-</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => (onSelectPerson ? onSelectPerson(person.id) : setCastingPersonId(person.id))}
                    >
                      Cast…
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
