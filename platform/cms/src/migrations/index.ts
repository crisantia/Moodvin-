import * as migration_20261212_192346_initial from './20261212_192346_initial';

export const migrations = [
  {
    up: migration_20261212_192346_initial.up,
    down: migration_20261212_192346_initial.down,
    name: '20261212_192346_initial'
  },
];
