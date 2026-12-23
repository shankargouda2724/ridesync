import { NextFunction, Request, RequestHandler, Response, Router } from 'express';

function wrapHandler(fn: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function createAsyncRouter(): Router {
  const router = Router();
  const methods = ['get', 'post', 'put', 'patch', 'delete'] as const;

  for (const method of methods) {
    const orig = router[method].bind(router);
    (router as unknown as Record<string, unknown>)[method] = (
      path: string,
      ...handlers: RequestHandler[]
    ) => orig(path, ...handlers.map(wrapHandler));
  }

  return router;
}
