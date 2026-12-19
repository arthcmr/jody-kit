import path from 'node:path';
const root = path.dirname(new URL(import.meta.url).pathname);
export default { plugins: { tailwindcss: { config: path.join(root, 'tailwind.config.js') }, autoprefixer: {} } };
