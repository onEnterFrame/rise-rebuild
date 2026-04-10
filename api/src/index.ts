import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { uploadRouter } from './routes/upload.js';
import { coursesRouter } from './routes/courses.js';
import { paymentRouter } from './routes/payment.js';

const app = express();
const port = process.env.PORT || 3032;

// CORS
const allowedOrigins = [
  'http://localhost:5177',
  'https://riserebuild.com',
  'https://www.riserebuild.com'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, true); // Allow all in dev, tighten in prod
    }
  },
  credentials: true
}));

app.use(cookieParser());

// Stripe webhook needs raw body - must be before express.json()
app.use('/api/webhook/stripe', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '100mb' }));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api', uploadRouter);
app.use('/api', coursesRouter);
app.use('/api', paymentRouter);

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(Number(port), '0.0.0.0', () => {
  console.log(`Rise Rebuild API running on port ${port}`);
});

export default app;
