import type { NextFunction, Request, Response } from "express";
import {
  createResource,
  deleteResource,
  getResourceById,
  getResourceList,
  patchResource,
  replaceResource,
} from "../services/resource.service.js";

function readResourceParam(req: Request) {
  const resourceParam = req.params.resource;
  const resource = Array.isArray(resourceParam) ? resourceParam[0] : resourceParam;
  if (!resource) {
    throw new Error("Resource param is required");
  }
  return resource;
}

function readIdParam(req: Request) {
  const idParam = req.params.id;
  const id = Array.isArray(idParam) ? idParam[0] : idParam;
  if (!id) {
    throw new Error("Id param is required");
  }
  return id;
}

export async function getResource(req: Request, res: Response, next: NextFunction) {
  try {
    const resource = readResourceParam(req);

    const query = {
      ...(typeof req.query._fields === "string" ? { _fields: req.query._fields } : {}),
      ...(typeof req.query._page === "string" ? { _page: req.query._page } : {}),
      ...(typeof req.query._limit === "string" ? { _limit: req.query._limit } : {}),
      ...(typeof req.query._sort === "string" ? { _sort: req.query._sort } : {}),
      ...(typeof req.query._order === "string" ? { _order: req.query._order } : {}),
      ...(typeof req.query._expand === "string" ? { _expand: req.query._expand } : {}),
      ...(typeof req.query._embed === "string" ? { _embed: req.query._embed } : {}),
      ...(typeof req.query.q === "string" ? { q: req.query.q } : {}),
      ...Object.fromEntries(
        Object.entries(req.query).filter(([k, v]) => typeof v === "string" && !k.startsWith("_") && k !== "q"),
      ),
    };

    const result = await getResourceList(resource, query);
    res.setHeader("X-Total-Count", String(result.totalCount));
    res.json(result.data);
  } catch (error) {
    next(error);
  }
}

export async function getResourceDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const resource = readResourceParam(req);
    const data = await getResourceById(resource, readIdParam(req));
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function createResourceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const resource = readResourceParam(req);
    const created = await createResource(resource, req.body);
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
}

export async function replaceResourceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const resource = readResourceParam(req);
    const updated = await replaceResource(resource, readIdParam(req), req.body);
    res.json(updated);
  } catch (error) {
    next(error);
  }
}

export async function patchResourceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const resource = readResourceParam(req);
    const updated = await patchResource(resource, readIdParam(req), req.body);
    res.json(updated);
  } catch (error) {
    next(error);
  }
}

export async function deleteResourceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const resource = readResourceParam(req);
    await deleteResource(resource, readIdParam(req));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
