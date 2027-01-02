import cors from 'cors'
import express from 'express'
import { errorHandler } from './middleware/error.middleware.js'
import adminRoutes from './routes/admin.routes.js'
import aiRoutes from './routes/ai.routes.js'
import authRoutes from './routes/auth.routes.js'
import claimsRoutes from './routes/claims.routes.js'
import healthRoutes from './routes/health.routes.js'
import itemsRoutes from './routes/items.routes.js'
import notificationsRoutes from './routes/notifications.routes.js'

const app = express()

app.set('trust proxy', 1)

export function buildAllowedOrigins(env = process.env) {
  const configured = env.CLIENT_URL
    ? env.CLIENT_URL.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : []

  const vercelHosts = [
    env.VERCEL_URL,
    env.VERCEL_BRANCH_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .map((host) => String(host || '').trim())
    .filter(Boolean)
    .map((host) => (host.startsWith('http') ? host : `https://${host}`))

  if (configured.length === 0 && vercelHosts.length === 0) {
    return null
  }

  return new Set([...configured, ...vercelHosts])
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true)
      }
      const allowedSet = buildAllowedOrigins(process.env)
      if (!allowedSet || allowedSet.has(origin)) {
        return callback(null, true)
      }
      return callback(null, false)
    },
    credentials: true,
  }),
)
app.use(express.json({ limit: '4mb' }))

app.get('/', (_req, res) => {
  res.status(200).json({
    name: 'FindIt AI API',
    status: 'running',
  })
})

app.use('/api', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/items', itemsRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/claims', claimsRoutes)
app.use('/api/notifications', notificationsRoutes)

app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    path: req.originalUrl,
  })
})

app.use(errorHandler)

export default app
