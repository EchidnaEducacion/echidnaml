import { defineConfig } from 'vite';

export default defineConfig({
    root: 'gui',
    optimizeDeps: {
        include: ['./src/hardware/BoardCommands.cjs'],
    },
    build: {
        commonjsOptions: {
            include: [/node_modules/, /BoardCommands\.cjs$/],
        },
    },
});
