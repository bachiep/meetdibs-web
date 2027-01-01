import tseslint from 'typescript-eslint';

/** The other features each feature may use. A new one starts with none. */
const featureUses = {
  booking: ['auth', 'rules'],
  'check-in': ['auth', 'booking'],
  equipment: ['upcoming'],
  invitations: ['auth', 'users'],
  meetings: ['auth', 'booking', 'rules'],
  rooms: ['auth', 'booking', 'rules', 'upcoming'],
  today: ['auth', 'booking', 'meetings'],
  users: ['auth', 'upcoming'],
};

const forbid = (files, regex, message) => ({
  files: [files],
  rules: { 'no-restricted-imports': ['error', { patterns: [{ regex, message }] }] },
});
const forbidFeatures = (files, allowed = []) =>
  forbid(
    files,
    `/app/|^\\.\\./(?!${['\\.\\.', ...allowed].join('|')}/)`,
    'Move what two features need to src/shared, or allow it in featureUses (eslint.config.js).',
  );

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
  // One direction only: app, then features, then shared.
  forbid('src/shared/**', '/(app|features)/', 'src/shared must not know about app or features.'),
  forbidFeatures('src/features/**'),
  ...Object.entries(featureUses).map(([name, allowed]) =>
    forbidFeatures(`src/features/${name}/**`, allowed),
  ),
);
