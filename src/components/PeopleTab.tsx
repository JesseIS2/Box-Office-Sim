import { useMemo, useState } from 'react';
import { Gender, GENDERS, Person, PRIMARY_SKILL_OF_ROLE, Role, ROLES } from '../types/Person';
import { skillTier, starString } from '../generators/scouting';
import { hasEnergyForRole } from '../engine/energy';
import { initials } from '../utils/format';

interface PeopleTabProps {
  people: Person[];
  onSelectPerson: (personId: string) => void;
}

// The industry is sized in whole pages of people (see generators/personGenerator.ts's
// INDUSTRY_PAGE_COUNT) - this is the page size that multiplies against, so pagination here
// has to match it exactly, not just be "a reasonable page size" picked independently.
const PAGE_SIZE = 25;

function formatSalary(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  return `$${Math.round(amount / 1000)}K`;
}

// The skill a person is best suited for, purely as a hint - nothing stops the player
// from casting them against type. Same logic as CastingBrowser's "Best fit" column.
function bestSkillHint(person: Person) {
  return [...ROLES]
    .map((role) => ({ role, tier: skillTier(person, PRIMARY_SKILL_OF_ROLE[role]) }))
    .sort((a, b) => b.tier.stars - a.tier.stars)[0];
}

export function PeopleTab({ people, onSelectPerson }: PeopleTabProps) {
  const [roleFilter, setRoleFilter] = useState<Role | 'All'>('All');
  const [genderFilter, setGenderFilter] = useState<Gender | 'All'>('All');
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const list = people
      .filter((p) => roleFilter === 'All' || p.roles.includes(roleFilter))
      .filter((p) => genderFilter === 'All' || p.gender === genderFilter);
    return [...list].sort((a, b) => b.fame - a.fame);
  }, [people, roleFilter, genderFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // Clamp rather than reset via effect - filtering down to fewer pages than the one you're
  // on just snaps you to the new last page instead of silently jumping back to page 1.
  const currentPage = Math.min(page, totalPages - 1);
  const pageItems = filtered.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);

  return (
    <div>
      <div className="people-toolbar">
        <label>
          Role:{' '}
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as Role | 'All');
              setPage(0);
            }}
          >
            <option value="All">All</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
        <label>
          Gender:{' '}
          <select
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value as Gender | 'All');
              setPage(0);
            }}
          >
            <option value="All">All</option>
            {GENDERS.map((gender) => (
              <option key={gender} value={gender}>
                {gender}
              </option>
            ))}
          </select>
        </label>
        <span className="people-count">{filtered.length} people</span>
        <div className="people-pagination">
          <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
            ← Prev
          </button>
          <span>
            Page {currentPage + 1} of {totalPages}
          </span>
          <button type="button" disabled={currentPage >= totalPages - 1} onClick={() => setPage(currentPage + 1)}>
            Next →
          </button>
        </div>
      </div>
      <div className="movie-grid">
        {pageItems.map((person) => {
          const hint = bestSkillHint(person);
          const resting = !hasEnergyForRole(person);
          return (
            <div key={person.id} className="movie-card person-roster-card">
              <div className="person-roster-header">
                <div className="avatar-circle">{initials(person.name)}</div>
                <div>
                  <button type="button" className="person-name-link" onClick={() => onSelectPerson(person.id)}>
                    {person.name}
                  </button>
                  <div className="movie-meta">
                    {person.gender} · {person.roles.join(', ')}
                  </div>
                </div>
              </div>
              <div className="movie-meta">Fame: {person.fame}/100</div>
              <div className={resting ? 'movie-meta energy-low' : 'movie-meta'}>
                Energy: {person.energy}/100{resting && ' (resting)'}
              </div>
              <div className="movie-meta">Salary: {formatSalary(person.salaryExpectation)}</div>
              <div className="movie-meta">
                Best fit: {starString(hint.tier.stars)} {hint.role} ({hint.tier.label})
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
