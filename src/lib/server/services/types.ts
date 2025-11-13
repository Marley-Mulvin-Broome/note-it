import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '../db/schema';

/**
 * Service dependencies that can be injected for testing
 * Supports both PostgreSQL (production) and SQLite (testing)
 */
export interface ServiceDependencies {
	db: PostgresJsDatabase<typeof schema>;
}

/**
 * Permission context for service operations
 */
export interface PermissionContext {
	userId: string;
	workspaceId?: string;
}

/**
 * Permission error types
 */
export type PermissionError =
	| { type: 'Unauthorized'; message: string }
	| { type: 'Forbidden'; message: string }
	| { type: 'NotFound'; message: string };

/**
 * Service operation result
 */
export type ServiceResult<T> =
	| { success: true; data: T }
	| {
			success: false;
			error:
				| PermissionError
				| {
						type: 'ValidationError' | 'Conflict' | 'PayloadTooLarge';
						message: string;
						[key: string]: unknown;
				  };
	  };
