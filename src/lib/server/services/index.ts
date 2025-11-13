import { db } from '../db';
import { createWorkspaceService } from './workspace.service';
import { createUserService } from './user.service';
import { createPageService } from './page.service';

/**
 * Default service instances using the application database
 * These are ready to use in your application code
 */
export const workspaceService = createWorkspaceService({ db });
export const userService = createUserService({ db });
export const pageService = createPageService({ db });

/**
 * Export service factories for testing with custom dependencies
 */
export { createWorkspaceService, createUserService, createPageService };

/**
 * Export types
 */
export type { WorkspaceService } from './workspace.service';
export type { ServiceDependencies, PermissionContext, ServiceResult } from './types';
