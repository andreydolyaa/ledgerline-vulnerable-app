import { Router } from 'express';
import { authenticate } from './middleware/authenticate.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { clientsRouter } from './modules/clients/clients.routes.js';
import { importsRouter } from './modules/imports/imports.routes.js';
import { invoicesRouter } from './modules/invoices/invoices.routes.js';
import { meRouter } from './modules/me/me.routes.js';
import { projectsRouter } from './modules/projects/projects.routes.js';
import { publicApiRouter } from './modules/public/public.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { tenantRouter } from './modules/tenant/tenant.routes.js';
import { usersRouter } from './modules/users/users.routes.js';

export const apiRouter = Router();

// Unauthenticated
apiRouter.use('/auth', authRouter);
apiRouter.use('/public', publicApiRouter);

// Authenticated
apiRouter.use('/me', authenticate, meRouter);
apiRouter.use('/tenant', authenticate, tenantRouter);
apiRouter.use('/users', authenticate, usersRouter);
apiRouter.use('/clients', authenticate, clientsRouter);
apiRouter.use('/projects', authenticate, projectsRouter);
apiRouter.use('/invoices', authenticate, invoicesRouter);
apiRouter.use('/imports', authenticate, importsRouter);
apiRouter.use('/reports', authenticate, reportsRouter);
apiRouter.use('/admin', authenticate, adminRouter);
