import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import openApiDoc from "../../docs/openapi.json" with { type: "json" };

const swaggerRouter = Router();

swaggerRouter.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDoc));

export default swaggerRouter;

