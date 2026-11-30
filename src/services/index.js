import { createAgentService } from './agents.js';
import { createCatalogService } from './catalog.js';
import { createReviewService } from './reviews.js';
import { createSessionService, createUserService } from './users.js';

export function createServices(db) {
  const catalog = createCatalogService(db);
  return {
    users: createUserService(db),
    sessions: createSessionService(db),
    catalog,
    agents: createAgentService(db, catalog),
    reviews: createReviewService(db),
  };
}
