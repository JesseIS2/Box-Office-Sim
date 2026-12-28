import { useMemo, useState } from 'react';
import { Person, PRIMARY_SKILL_OF_ROLE, Role, ROLES } from '../types/Person';
import { Character, CrewMember } from '../types/Movie';
import { Deal } from '../types/Deal';
import { Contract } from '../types/Contract';
import { skillTier, starString } from '../generators/scouting';
import { acceptanceChance, dealValue, recommendedDeal, rollDeal } from '../engine/deals';
import { ENERGY_COST_PER_ROLE, hasEnergyForRole } from '../engine/energy';
import { CONTRACT_MOVIE_OPTIONS, contractPrepaymentCost, findActiveContractForCharacter } from '../engine/contracts';
import { formatMoney } from '../utils/format';
import { MoneyInput } from './MoneyInput';

type CrewRole = CrewMember['role'];

interface CastingDealProps {
  person: Person;
  people: Person[];
  crew: CrewMember[];
  characters: Character[];
  franchiseId?: string;
  contracts: Contract[];
  onConfirmCrew: (role: CrewRole, deal: Deal) => void;
  onConfirmActor: (characterId: string, deal: Deal, totalMovies: number) => void;
  onCancel: () => void;
}

// Highest-skill role first - the "where they'd be best" hint the player sees before
// picking, without anything actually stopping them from casting against type.
function bestRole(person: Person): Role {
  return [...ROLES].sort(
    (a, b) => skillTier(person, PRIMARY_SKILL_OF_ROLE[b]).stars - skillTier(person, PRIMARY_SKILL_OF_ROLE[a]).stars
  )[0];
}

export function CastingDeal({
  person,
  people,
  crew,
  characters,
  franchiseId,
  contracts,
  onConfirmCrew,
  onConfirmActor,
  onCancel
}: CastingDealProps) {
  // A character with a gender set can only be played by an actor of that gender; one with
  // no gender set (the player left it unspecified) can be cast by anyone.
  const unfilledCharacters = characters.filter((c) => !c.actorId && (!c.gender || c.gender === person.gender));
  const [role, setRole] = useState<Role>(bestRole(person));
  const [characterId, setCharacterId] = useState<string>(unfilledCharacters[0]?.id ?? '');
  const [deal, setDeal] = useState<Deal>(recommendedDeal(person));
  const [rejected, setRejected] = useState(false);
  const [signContract, setSignContract] = useState(false);
  const [contractMovies, setContractMovies] = useState(CONTRACT_MOVIE_OPTIONS[0]);

  const tier = skillTier(person, PRIMARY_SKILL_OF_ROLE[role]);
  const value = dealValue(deal, person);
  const chance = acceptanceChance(deal, person);
  const guaranteed = chance >= 1;

  const currentRoles = crew.filter((c) => c.personId === person.id).map((c) => c.role);
  const playingCharacter = characters.find((c) => c.actorId === person.id);
  const incumbent = crew.find((c) => c.role === role && c.personId !== person.id);
  const incumbentName = incumbent ? people.find((p) => p.id === incumbent.personId)?.name ?? 'Unknown' : undefined;

  // Renegotiating a role they already hold doesn't cost fresh energy - only a brand-new
  // hire does, and the Actor picker only ever offers unfilled characters, so it's always new.
  const isNewHire = role === 'Actor' || !currentRoles.includes(role as CrewRole);
  const restingBlock = isNewHire && !hasEnergyForRole(person);

  const selectedCharacter = role === 'Actor' ? unfilledCharacters.find((c) => c.id === characterId) : undefined;
  const blockingContract =
    selectedCharacter && franchiseId ? findActiveContractForCharacter(contracts, franchiseId, selectedCharacter.name) : undefined;
  const canSignContract = role === 'Actor' && !!selectedCharacter && !!franchiseId && !blockingContract;
  const prepayment = signContract ? contractPrepaymentCost(contractMovies, deal.salary) : 0;

  const canOffer = (role === 'Actor' ? unfilledCharacters.length > 0 && characterId !== '' : true) && !restingBlock;

  function handleOffer() {
    const accepted = guaranteed || rollDeal(deal, person);
    if (!accepted) {
      setRejected(true);
      return;
    }
    setRejected(false);
    if (role === 'Actor') {
      onConfirmActor(characterId, deal, canSignContract && signContract ? contractMovies : 1);
    } else {
      onConfirmCrew(role as CrewRole, deal);
    }
  }

  function updateDeal(patch: Partial<Deal>) {
    setRejected(false);
    setDeal((d) => ({ ...d, ...patch }));
  }

  return (
    <div className="casting-deal">
      <div className="casting-deal-header">
        <h3>Negotiate with {person.name}</h3>
        <button type="button" className="hub-back" onClick={onCancel}>
          ← Back to list
        </button>
      </div>

      <div className="movie-meta">Fame: {person.fame}/100</div>
      <div className={person.energy < ENERGY_COST_PER_ROLE ? 'movie-meta energy-low' : 'movie-meta'}>
        Energy: {person.energy}/100 (recovers {person.energyRecoveryRate}/week)
      </div>
      {currentRoles.length > 0 && (
        <div className="movie-meta">Already crewed as: {currentRoles.join(', ')}</div>
      )}
      {playingCharacter && <div className="movie-meta">Already playing: {playingCharacter.name}</div>}

      <div className="casting-deal-section">
        <label>
          Cast as:{' '}
          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value as Role);
              setSignContract(false);
            }}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
                {r === bestRole(person) ? ' (suggested)' : ''}
              </option>
            ))}
          </select>
        </label>
        <span className="skill-hint">
          {starString(tier.stars)} {tier.label} {PRIMARY_SKILL_OF_ROLE[role]}
        </span>
        {incumbentName && (
          <div className="movie-meta">
            Replaces {incumbentName}, currently crewed as {role} on this movie.
          </div>
        )}
      </div>

      {role === 'Actor' && (
        <div className="casting-deal-section">
          {unfilledCharacters.length === 0 ? (
            <span className="character-unfilled">
              {characters.some((c) => !c.actorId)
                ? `No open characters matching ${person.name}'s gender (${person.gender}) - the remaining unfilled roles are written for the other gender.`
                : 'No open characters to cast - add one, or unassign someone first.'}
            </span>
          ) : (
            <label>
              As character:{' '}
              <select
                value={characterId}
                onChange={(e) => {
                  setCharacterId(e.target.value);
                  setSignContract(false);
                }}
              >
                {unfilledCharacters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.billing})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {blockingContract && (
        <div className="movie-meta">
          {selectedCharacter?.name} is already under contract elsewhere in this franchise - use "Fulfill contract"
          from the character list instead of negotiating a new one.
        </div>
      )}

      {canSignContract && (
        <div className="casting-deal-section casting-deal-contract">
          <label>
            <input type="checkbox" checked={signContract} onChange={(e) => setSignContract(e.target.checked)} />
            Sign a long-term contract as {selectedCharacter?.name}
          </label>
          {signContract && (
            <>
              <label>
                Movies
                <select value={contractMovies} onChange={(e) => setContractMovies(Number(e.target.value))}>
                  {CONTRACT_MOVIE_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <div className="movie-meta">
                This movie pays the usual {formatMoney(deal.salary)}; signing also prepays{' '}
                {formatMoney(prepayment)} now to cover {contractMovies - 1} more free castings as{' '}
                {selectedCharacter?.name} in this franchise (points still apply each time).
              </div>
            </>
          )}
        </div>
      )}

      <div className="casting-deal-section casting-deal-terms">
        <label>
          Salary
          <MoneyInput value={deal.salary} onChange={(salary) => updateDeal({ salary })} />
        </label>
        <label>
          Points (% of box-office gross)
          <input
            type="number"
            min={0}
            max={20}
            step={1}
            value={deal.points}
            onChange={(e) => updateDeal({ points: Math.min(20, Math.max(0, Number(e.target.value) || 0)) })}
          />
        </label>
        <button type="button" onClick={() => updateDeal(recommendedDeal(person))}>
          Use recommended deal ({formatMoney(recommendedDeal(person).salary)}, 0 pts)
        </button>
      </div>

      <div className="casting-deal-summary">
        <div className="movie-meta">Deal value: {formatMoney(value)} (expects {formatMoney(person.salaryExpectation)})</div>
        <div className={guaranteed ? 'deal-chance deal-chance-sure' : 'deal-chance'}>
          {guaranteed ? 'Guaranteed to accept' : `~${Math.round(chance * 100)}% chance they say yes`}
        </div>
      </div>

      {rejected && <div className="deal-rejected">They turned down that offer. Try sweetening the deal.</div>}
      {restingBlock && (
        <div className="deal-rejected">
          Too drained to take this on right now - recovers {person.energyRecoveryRate}/week, needs {ENERGY_COST_PER_ROLE}.
        </div>
      )}

      <div className="casting-deal-actions">
        <button type="button" onClick={handleOffer} disabled={!canOffer}>
          {signContract && canSignContract ? `Sign Contract (${formatMoney(deal.salary + prepayment)})` : 'Offer Deal'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
