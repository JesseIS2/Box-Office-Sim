import { Movie } from '../types/Movie';
import { Contract } from '../types/Contract';
import { Person } from '../types/Person';
import { AwardCategory, AwardEvent } from '../types/Awards';

export interface FilmographyEntry {
  movie: Movie;
  roleLabel: string;
}

function totalGross(movie: Movie): number {
  return movie.boxOffice.reduce((sum, w) => sum + w.gross, 0);
}

export interface PersonStats {
  filmography: FilmographyEntry[];
  earnings: number;
  totalGross: number;
  activeContracts: number;
}

// Derived purely from the movies/contracts arrays - nothing about a person's career is
// stored on the Person itself, so this is recomputed wherever a profile is shown.
export function computePersonStats(person: Person, movies: Movie[], contracts: Contract[]): PersonStats {
  const filmography: FilmographyEntry[] = [];
  let earnings = 0;
  let gross = 0;

  for (const movie of movies) {
    const crewRoles = movie.crew.filter((c) => c.personId === person.id);
    const character = movie.characters.find((c) => c.actorId === person.id);
    if (crewRoles.length === 0 && !character) continue;

    const roleLabels = [...crewRoles.map((c) => c.role), ...(character ? [`Actor (${character.name})`] : [])];
    filmography.push({ movie, roleLabel: roleLabels.join(', ') });

    earnings += crewRoles.reduce((sum, c) => sum + c.deal.salary, 0);
    if (character?.actorDeal) earnings += character.actorDeal.salary;
    if (movie.status === 'Released') gross += totalGross(movie);
  }

  const activeContracts = contracts.filter((c) => c.personId === person.id).length;

  return { filmography, earnings, totalGross: gross, activeContracts };
}

export interface PersonAwardEntry {
  eventId: string;
  eventName: string;
  category: AwardCategory;
  movieId: string;
  won: boolean;
}

export interface PersonAwardStats {
  wins: number;
  nominations: number;
  entries: PersonAwardEntry[];
}

// Movie-level categories (Best Picture) never carry a personId, so they never show up here
// even for a person who produced/directed the nominated film - this is purely "awards this
// person themself was nominated/won for", same data the ceremony page already tracks.
export function computePersonAwardStats(person: Person, awardEvents: AwardEvent[]): PersonAwardStats {
  const entries: PersonAwardEntry[] = [];

  for (const event of awardEvents) {
    if (!event.nominationsAnnounced) continue;
    for (const category of event.categories) {
      const nominee = event.nominees[category]?.find((n) => n.personId === person.id);
      if (!nominee) continue;
      const winner = event.winners[category];
      const won = winner?.personId === person.id && winner.movieId === nominee.movieId;
      entries.push({ eventId: event.id, eventName: event.name, category, movieId: nominee.movieId, won });
    }
  }

  entries.sort((a, b) => (a.won === b.won ? 0 : a.won ? -1 : 1));
  return { wins: entries.filter((e) => e.won).length, nominations: entries.length, entries };
}
