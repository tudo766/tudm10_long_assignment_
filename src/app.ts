import express from 'express';
import healthRouter from './routes/health.route.js';
import indexRouter from './routes/index.route.js';
import resourceRouter from './routes/resource.route.js';
import authRouter from './routes/auth.route.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { rateLimit } from './middlewares/rate-limit.middleware.js';
import swaggerRouter from './routes/swagger.route.js';

const app = express();

app.use(express.json());
app.use(rateLimit);
app.use(indexRouter);
app.use(healthRouter);
app.use('/auth', authRouter);
app.use(swaggerRouter);
app.use(resourceRouter);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
