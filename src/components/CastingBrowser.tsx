import { useMemo, useState } from 'react';
import { Person, PRIMARY_SKILL_OF_ROLE, ROLES } from '../types/Person';
import { Character, CrewMember } from '../types/Movie';
import { Deal } from '../types/Deal';
import { Contract } from '../types/Contract';
import { skillTier, starString } from '../generators/scouting';
import { CastingDeal } from './CastingDeal';
import { hasEnergyForRole } from '../engine/energy';
import { findActiveContractForCharacter } from '../engine/contracts';
import { formatMoney } from '../utils/format';

type CrewRole = CrewMember['role'];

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
  const [castingPersonId, setCastingPersonId] = useState<string | null>(null);

  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return people.filter((p) => !term || p.name.toLowerCase().includes(term)).sort((a, b) => b.fame - a.fame);
  }, [people, search]);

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
      </div>

      {characters.length > 0 && (
        <ul className="character-list">
          {characters.map((character) => (
            <li key={character.id}>
              <span className="character-name">
                {character.name} <span className="character-billing">({character.billing})</span>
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
        <span className="people-count">{filtered.length} people</span>
      </div>

      <div className="casting-table-wrap">
        <table className="people-table">
          <thead>
            <tr>
              <th>Name</th>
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
