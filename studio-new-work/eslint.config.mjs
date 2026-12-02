import studio from '@sanity/eslint-config-studio'

const nodeGlobals = {
  console: 'readonly',
  process: 'readonly',
  URL: 'readonly',
}

export default [
  // The editing-guide builder is a local document tool, not Studio code.
  {ignores: ['guide/**']},
  ...studio,
  {
    files: ['scripts/**/*.{js,mjs,cjs}'],
    languageOptions: {globals: nodeGlobals},
  },
]
