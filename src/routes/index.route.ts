import { Router } from 'express';
import { getHome } from '../controllers/health.controller.js';

const indexRouter = Router();

indexRouter.get('/', getHome);

export default indexRouter;
