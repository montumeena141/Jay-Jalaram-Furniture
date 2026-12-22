import js from '@eslint/js';
const readonly = values => Object.fromEntries(values.split(' ').map(key=>[key,'readonly']));
export default [
  {ignores:['data/**','node_modules/**']},
  js.configs.recommended,
  {files:['*.mjs','api/*.mjs','lib/*.mjs','test/*.mjs','scripts/*.mjs'],languageOptions:{globals:readonly('Buffer console fetch process Response URL URLSearchParams setTimeout clearTimeout structuredClone')}},
  {files:['public/*.mjs'],languageOptions:{globals:readonly('document window navigator location localStorage fetch crypto globalThis structuredClone setTimeout clearTimeout FormData FileReader matchMedia confirm prompt')}},
  {files:['public/sw.js'],languageOptions:{globals:readonly('self caches Response fetch')}},
  {files:['scripts/smoke-browser.mjs'],languageOptions:{globals:readonly('document innerWidth')}}
];
