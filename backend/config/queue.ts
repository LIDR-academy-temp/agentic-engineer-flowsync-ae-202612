import { defineConfig, drivers } from '@adonisjs/queue'

export default defineConfig({
  default: 'database',

  adapters: {
    database: drivers.database(),
  },

  worker: {
    concurrency: 5,
    idleDelay: '2s',
  },

  locations: ['./app/jobs/**/*.{ts,js}'],
})
