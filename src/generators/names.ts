const FIRST_NAMES = [
  'James', 'Maria', 'Wei', 'Aiko', 'Diego', 'Fatima', 'Liam', 'Olivia', 'Noah', 'Emma',
  'Hiroshi', 'Priya', 'Carlos', 'Sofia', 'Kwame', 'Chidi', 'Amara', 'Luca', 'Giulia', 'Hans',
  'Ingrid', 'Oleg', 'Katarina', 'Yusuf', 'Leila', 'Raj', 'Ananya', 'Mateo', 'Valentina', 'Pierre',
  'Camille', 'Dmitri', 'Elena', 'Sven', 'Astrid', 'Tariq', 'Nadia', 'Kenji', 'Yuki', 'Min-jun',
  'Seo-yeon', 'Arjun', 'Divya', 'Felipe', 'Isabela', 'Omar', 'Zahra', 'Theo', 'Chloe', 'Mason',
  'Harper', 'Ethan', 'Ava', 'Lucas', 'Mia', 'Benjamin', 'Charlotte', 'Daniel', 'Amelia', 'Henry',
  'Grace', 'Samuel', 'Victoria', 'Jack', 'Zoe', 'Adrian', 'Natasha', 'Marcus', 'Rosa', 'Viktor',
  'Lena', 'Rashid', 'Imani', 'Keanu', 'Leilani', 'Soren', 'Freya', 'Niko', 'Petra', 'Malik',
  'Aaliyah', 'Jamal', 'Simone', 'Andre', 'Beatriz'
];

const LAST_NAMES = [
  'Smith', 'Garcia', 'Chen', 'Tanaka', 'Rivera', 'Khan', 'Murphy', 'Bennett', 'Okafor', 'Diallo',
  'Nakamura', 'Patel', 'Silva', 'Santos', 'Mensah', 'Adeyemi', 'Romano', 'Bianchi', 'Weber', 'Fischer',
  'Volkov', 'Novak', 'Ibrahim', 'Hassan', 'Sharma', 'Gupta', 'Moreau', 'Lefevre', 'Kuznetsov', 'Petrova',
  'Lindqvist', 'Bergman', 'Haddad', 'Osei', 'Watanabe', 'Suzuki', 'Kim', 'Park', 'Reyes', 'Cruz',
  'Mahmoud', 'Farouk', 'Johansson', 'Eriksen', 'Wallace', 'Hayes', 'Cohen', 'Levi', 'Novotny', 'Horvat',
  'Dubois', 'Laurent', 'Owusu', 'Boateng', 'Hughes', 'Powell', 'Castillo', 'Vargas', 'Petrov', 'Sokolov',
  'Abara', 'Nwosu', 'Choi', 'Jung', 'Alves', 'Costa', 'Bakker', 'de Vries', 'Rossi', 'Conti',
  'Jensen', 'Larsen', 'Yilmaz', 'Demir', 'Williams', 'Brown', 'Clarke', 'Dawson', 'Delgado', 'Molina',
  'Mwangi', 'Kamau', 'Lindgren', 'Holm'
];

export function randomName(): { firstName: string; lastName: string; fullName: string } {
  const firstName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  return { firstName, lastName, fullName: `${firstName} ${lastName}` };
}

const MIDDLE_INITIALS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// The industry is generated far larger than FIRST_NAMES.length * LAST_NAMES.length (~6,972
// combinations), so plain first+last collisions are not just possible but guaranteed by the
// pigeonhole principle - every name handed out here must be checked against `used` (the
// caller's running set of names already assigned) so no two people in the industry ever end
// up with the same name. A collision is disambiguated with a middle initial first (~26x more
// combinations - "James A. Smith"), and only falls back to a numeric suffix ("James Smith 2")
// if even that runs out, which should never happen in practice.
export function uniqueFullName(used: Set<string>): string {
  const { firstName, lastName, fullName } = randomName();
  if (!used.has(fullName)) {
    used.add(fullName);
    return fullName;
  }

  const shuffledInitials = [...MIDDLE_INITIALS].sort(() => Math.random() - 0.5);
  for (const initial of shuffledInitials) {
    const withInitial = `${firstName} ${initial}. ${lastName}`;
    if (!used.has(withInitial)) {
      used.add(withInitial);
      return withInitial;
    }
  }

  let suffix = 2;
  let withSuffix = `${fullName} ${suffix}`;
  while (used.has(withSuffix)) {
    suffix += 1;
    withSuffix = `${fullName} ${suffix}`;
  }
  used.add(withSuffix);
  return withSuffix;
}
