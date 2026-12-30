import { traderspost } from '@traderspost/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
    plugins: [react(), traderspost({ port: 8906 })],
    build: { target: 'es2024', chunkSizeWarningLimit: 2_000 },
})
