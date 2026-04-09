import { Router } from "express";
import {
  createResourceHandler,
  deleteResourceHandler,
  getResource,
  getResourceDetail,
  patchResourceHandler,
  replaceResourceHandler,
} from "../controllers/resource.controller.js";
import { requireAdmin, requireAuth } from "../middlewares/auth.middleware.js";

const resourceRouter = Router();

resourceRouter.get("/:resource", getResource);
resourceRouter.get("/:resource/:id", getResourceDetail);
resourceRouter.post("/:resource", requireAuth, createResourceHandler);
resourceRouter.put("/:resource/:id", requireAuth, replaceResourceHandler);
resourceRouter.patch("/:resource/:id", requireAuth, patchResourceHandler);
resourceRouter.delete("/:resource/:id", requireAuth, requireAdmin, deleteResourceHandler);

export default resourceRouter;
