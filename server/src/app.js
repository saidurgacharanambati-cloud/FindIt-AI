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

const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((origin) => origin.trim())
  : true

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
)
app.use(express.json({ limit: '6mb' }))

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
