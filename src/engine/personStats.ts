import { Movie } from '../types/Movie';
import { Contract } from '../types/Contract';
import { Person } from '../types/Person';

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
