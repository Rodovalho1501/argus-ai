import { createAgentService } from './agents.js';
import { createCatalogService } from './catalog.js';
import { createReviewService } from './reviews.js';
import { createUserService } from './users.js';

/** Regras de negócio. Recebe qualquer banco com a API exec/prepare (node:sqlite ou sql.js adaptado). */
export function createServices(db) {
  const catalog = createCatalogService(db);
  return {
    users: createUserService(db),
    catalog,
    agents: createAgentService(db, catalog),
    reviews: createReviewService(db),
  };
}
