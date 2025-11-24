import { error } from '@sveltejs/kit';

/**
 * Parse JSON body from request with error handling
 */
export async function parseJsonBody<T = unknown>(request: Request): Promise<T> {
	try {
		return await request.json();
	} catch {
		throw error(400, 'Invalid JSON');
	}
}

/**
 * Validate Content-Type header
 */
export function validateContentType(request: Request): void {
	const contentType = request.headers.get('content-type');
	if (!contentType?.includes('application/json')) {
		throw error(415, 'Content-Type must be application/json');
	}
}

/**
 * Parse and validate JSON body with Content-Type check
 */
export async function parseAndValidateJson<T = unknown>(request: Request): Promise<T> {
	validateContentType(request);
	return parseJsonBody<T>(request);
}
