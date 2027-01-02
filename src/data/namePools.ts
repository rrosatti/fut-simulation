interface NamePool {
  first: string[];
  last: string[];
}

const namePools: Record<string, NamePool> = {
  England: {
    first: [
      "Elliot", "Noah", "Callum", "Owen", "Jasper", "Levi", "Harry", "Jack",
      "Alfie", "George", "Charlie", "Finley", "Archie", "Theo", "Mason", "Reece",
    ],
    last: [
      "Ward", "Mercer", "Dale", "Moore", "Fletcher", "Quinn", "Frost", "Reed",
      "Clarke", "Bennett", "Hughes", "Turner", "Parker", "Collins", "Shaw"
    ],
  },
  Spain: {
    first: [
      "Mateo", "Hugo", "Álvaro", "Carlos", "Pablo", "Javier", "Diego", "Martín",
      "Lucas", "Sergio", "Adrián", "Rubén", "Nico", "Iker", "Unai", "Gorka",
    ],
    last: [
      "Reyes", "Navarro", "Morales", "Ortega", "Delgado", "Ramos", "Vargas", "Castillo",
      "Serrano", "Molina", "Romero", "Torres", "Peña", "Cabrera", "Vega"
    ],
  },
  France: {
    first: [
      "Lucas", "Hugo", "Théo", "Enzo", "Mathis", "Noah", "Nathan", "Jules",
      "Gabriel", "Léo", "Antoine", "Maxime", "Kylian", "Ousmane", "Adrien", "Romain",
    ],
    last: [
      "Moreau", "Laurent", "Lefèvre", "Michel", "Garcia", "Roux", "Fontaine", "Chevalier",
      "Dubois", "Bernard", "Petit", "Robert", "Richard", "Mercier", "Blanchard"
    ],
  },
  Germany: {
    first: [
      "Lars", "Jonas", "Leon", "Felix", "Lukas", "Maximilian", "Moritz", "Tim",
      "Niklas", "Florian", "Tobias", "Julian", "Nico", "Jan", "Paul", "Benjamin",
    ],
    last: [
      "Berg", "Lindberg", "Weber", "Meyer", "Wagner", "Becker", "Hoffmann", "Schulz",
      "Koch", "Richter", "Klein", "Wolf", "Neumann", "Brandt", "Krüger"
    ],
  },
  Italy: {
    first: [
      "Marco", "Luca", "Matteo", "Alessandro", "Lorenzo", "Andrea", "Giacomo", "Tommaso",
      "Federico", "Davide", "Simone", "Edoardo", "Riccardo", "Filippo", "Pietro", "Nicolò",
    ],
    last: [
      "Rossi", "Conti", "Moretti", "Barbieri", "Fontana", "Santoro", "Mariani", "Rinaldi",
      "Caruso", "Ferraro", "Gallo", "Martini", "Leone", "Longo", "Mancini"
    ],
  },
  Netherlands: {
    first: [
      "Daan", "Bram", "Sem", "Luuk", "Milan", "Levi", "Thijs", "Stijn",
      "Joris", "Casper", "Joep", "Niels", "Ruben", "Tobias", "Finn", "Guus",
    ],
    last: [
      "de Vries", "van Dijk", "Bakker", "Jansen", "Visser", "Smit", "Meijer", "de Boer",
      "Mulder", "de Groot", "Bos", "Vos", "Peters", "Hendriks", "van Leeuwen"
    ],
  },
  Brazil: {
    first: [
      "Rodrigo", "Luis", "Pedro", "Gabriel", "Lucas", "Matheus", "Rafael", "Diego",
      "Felipe", "Bruno", "Thiago", "Vinícius", "Caio", "Igor", "Gustavo", "João",
      "Éder", "Renato",
    ],
    last: [
      "Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira",
      "Lima", "Gomes", "Costa", "Ribeiro", "Martins", "Araújo", "Carvalho", "Nascimento",
      "Moreira"
    ],
  },
  Portugal: {
    first: [
      "João", "Tiago", "Rafael", "Miguel", "Diogo", "Gonçalo", "Tomás", "Duarte",
      "Rui", "Pedro", "André", "Bruno", "Ricardo", "Filipe", "Nuno", "Vasco",
    ],
    last: [
      "Silva", "Santos", "Ferreira", "Pereira", "Oliveira", "Costa", "Rodrigues", "Martins",
      "Jesus", "Sousa", "Gonçalves", "Gomes", "Lopes", "Marques", "Alves"
    ],
  },
};

export function playerNameFor(
  country: string,
  clubIndex: number,
  playerIndex: number,
): string {
  const pool = namePools[country] ?? namePools.England;
  const first = pool.first[(clubIndex + playerIndex) % pool.first.length];
  const last = pool.last[(clubIndex * 3 + playerIndex) % pool.last.length];
  return `${first} ${last}`;
}

export function youthNameFor(
  country: string,
  index: number,
  clubLevel: number,
): string {
  const pool = namePools[country] ?? namePools.England;
  const first = pool.first[(index + clubLevel) % pool.first.length];
  const last = pool.last[(index + clubLevel * 2) % pool.last.length];
  return `${first} ${last}`;
}
