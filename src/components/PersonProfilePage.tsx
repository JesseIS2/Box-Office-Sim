import { Person, SKILLS } from '../types/Person';
import { Movie } from '../types/Movie';
import { Studio } from '../types/Studio';
import { Contract } from '../types/Contract';
import { AwardEvent, AWARD_CATEGORY_LABELS } from '../types/Awards';
import { skillTier, starString } from '../generators/scouting';
import { hasEnergyForRole } from '../engine/energy';
import { computePersonStats, computePersonAwardStats } from '../engine/personStats';
import { Gauge } from './Gauge';
import { formatMoney, initials } from '../utils/format';

interface PersonProfilePageProps {
  person: Person;
  movies: Movie[];
  studios: Studio[];
  contracts: Contract[];
  awardEvents: AwardEvent[];
  onBack: () => void;
  // Present only when this profile was opened from a specific movie's casting flow -
  // that's the only context in which "negotiate a deal" means anything.
  onNegotiate?: () => void;
  // Absent from MovieCreator's local casting stack (no committed Movie page to open yet).
  onSelectMovie?: (movieId: string) => void;
}

function barColor(stars: number): string {
  if (stars >= 4) return '#6fbf73';
  if (stars === 3) return '#e0c25c';
  if (stars === 2) return '#e0a35c';
  return '#e05c5c';
}

export function PersonProfilePage({
  person,
  movies,
  studios,
  contracts,
  awardEvents,
  onBack,
  onNegotiate,
  onSelectMovie
}: PersonProfilePageProps) {
  const studioById = new Map(studios.map((s) => [s.id, s]));
  const movieById = new Map(movies.map((m) => [m.id, m]));
  const { filmography, earnings, totalGross, activeContracts } = computePersonStats(person, movies, contracts);
  const { wins, nominations, entries: awardEntries } = computePersonAwardStats(person, awardEvents);
  const available = hasEnergyForRole(person);

  return (
    <div className="person-profile-page hub-page">
      <button type="button" className="hub-back" onClick={onBack}>
        ← Back
      </button>

      <div className="profile-grid">
        <div className="card profile-identity-card">
          <div className="avatar-circle avatar-large">{initials(person.name)}</div>
          <h2>{person.name}</h2>
          <div className="movie-meta">
            {person.gender} · {person.roles.join(', ')}
          </div>
        </div>

        <div className="card">
          <div className="gauge-row">
            <Gauge label="Energy" value={person.energy} />
            <Gauge label="Fame" value={person.fame} />
          </div>
          <div className="movie-meta">Recovers {person.energyRecoveryRate}/week</div>
        </div>

        <div className="card profile-skills-card">
          <h3>Skills</h3>
          <div className="skill-bars">
            {SKILLS.map((skill) => {
              const tier = skillTier(person, skill);
              return (
                <div key={skill} className="skill-bar-row">
                  <span className="skill-bar-label">{skill}</span>
                  <div className="skill-bar-track">
                    <div className="skill-bar-fill" style={{ width: `${tier.stars * 20}%`, background: barColor(tier.stars) }} />
                  </div>
                  <span className="skill-bar-value">
                    {starString(tier.stars)} {tier.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="stat-card-row">
          <div className="stat-card">
            <div className="stat-card-value">{formatMoney(earnings)}</div>
            <div className="stat-card-label">Earnings</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-value">{formatMoney(totalGross)}</div>
            <div className="stat-card-label">Total Gross</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-value">{activeContracts}</div>
            <div className="stat-card-label">Long Contracts</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-value">🏆 {wins}</div>
            <div className="stat-card-label">Award Wins</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-value">{nominations}</div>
            <div className="stat-card-label">Nominations</div>
          </div>
        </div>

        {awardEntries.length > 0 && (
          <div className="card profile-awards-card">
            <h3>Awards</h3>
            <ul className="box-office-weeks">
              {awardEntries.map((entry, i) => (
                <li key={`${entry.eventId}-${entry.category}-${i}`}>
                  {entry.won ? '🏆 Won' : 'Nominated'} - {AWARD_CATEGORY_LABELS[entry.category]}, {entry.eventName}
                  {' for '}
                  {onSelectMovie ? (
                    <button type="button" className="person-name-link" onClick={() => onSelectMovie(entry.movieId)}>
                      {movieById.get(entry.movieId)?.title ?? 'Unknown Film'}
                    </button>
                  ) : (
                    movieById.get(entry.movieId)?.title ?? 'Unknown Film'
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {onNegotiate && (
          <div className="card">
            <button type="button" className="submit-button" onClick={onNegotiate} disabled={!available}>
              Negotiate a Deal
            </button>
            {!available && (
              <div className="movie-meta energy-low">Too drained to take on a new role right now.</div>
            )}
          </div>
        )}

        <div className="card profile-filmography-card">
          <h3>Filmography ({filmography.length})</h3>
          {filmography.length === 0 ? (
            <p className="placeholder-note">No credits yet.</p>
          ) : (
            <ul className="box-office-weeks">
              {filmography.map(({ movie, roleLabel }) => (
                <li key={movie.id}>
                  {onSelectMovie ? (
                    <button type="button" className="person-name-link" onClick={() => onSelectMovie(movie.id)}>
                      {movie.title}
                    </button>
                  ) : (
                    movie.title
                  )}{' '}
                  - {roleLabel} ({studioById.get(movie.studioId)?.name ?? 'Unknown Studio'})
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
