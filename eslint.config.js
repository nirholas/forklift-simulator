import js from '@eslint/js';
import globals from 'globals';

export default [
	{ ignores: ['dist/', 'node_modules/', 'assets-raw/', 'public/', 'mcp/protocol.mjs', 'worker/generated/', 'worker/.wrangler/'] },
	js.configs.recommended,
	{
		files: ['**/*.{js,mjs}'],
		languageOptions: {
			ecmaVersion: 2024,
			sourceType: 'module',
			globals: { ...globals.browser, ...globals.node },
		},
		rules: {
			'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
			'no-empty': ['error', { allowEmptyCatch: true }],
			'no-constant-condition': ['error', { checkLoops: false }],
		},
	},
];
