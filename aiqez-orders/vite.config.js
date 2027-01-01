import { defineConfig, loadEnv } from 'vite';

// Գաղտնի (service_role / secret) բանալին շրջանցում է RLS-ը։ Եթե այն սխալմամբ
// դրվի, հրապարակումը կանգնում է, որ բանալին երբեք չհայտնվի կայքում։
function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'service_role';
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  for (const [name, value] of Object.entries(env)) {
    if (isSecretKey(value.trim())) {
      throw new Error(`${name}. սա ԳԱՂՏՆԻ բանալի է։ Դրեք «publishable» (կամ «anon») բանալին։`);
    }
  }
  return {
    build: { rollupOptions: { input: ['index.html', 'patver/index.html', 'works/index.html', 'vcharel/index.html'] } },
    css: { postcss: {} }, // որ պահոցի արմատի postcss.config.mjs-ը չկիրառվի
  };
});
