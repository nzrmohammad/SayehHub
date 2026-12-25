import type { FastifyInstance } from 'fastify';
import type { Bot } from 'grammy';
import { registerAdminConfigRoutes } from './routes/admin-config.routes.js';
import { registerAdminCoreRoutes } from './routes/admin-core.routes.js';
import { registerMessageRoutes } from './routes/messages.routes.js';
import { registerPublicRoutes } from './routes/public.routes.js';
import { registerUserAccountRoutes } from './routes/user-account.routes.js';
import { registerUserLinkRoutes } from './routes/user-links.routes.js';

export function registerWebAppRoutes(server: FastifyInstance, bot: Bot): void {
  server.addHook('onSend', async (_req, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    return payload;
  });

  registerPublicRoutes(server, bot);
  registerUserAccountRoutes(server, bot);
  registerUserLinkRoutes(server);
  registerMessageRoutes(server, bot);
  registerAdminCoreRoutes(server, bot);
  registerAdminConfigRoutes(server);
}
