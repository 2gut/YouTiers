import type { Config } from 'tailwindcss'
export default { content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'], theme: { extend: { colors: { ink: '#0a0a0a', panel: '#121212', line: '#242424', ember: '#f59e0b' } } }, plugins: [] } satisfies Config
