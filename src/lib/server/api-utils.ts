import type { ServiceResult } from './services/types';
import { json } from '@sveltejs/kit';

/**
 * Map error type to HTTP status code
 */
export function getStatusCode(errorType: string): number {
	switch (errorType) {
		case 'ValidationError':
			return 400;
		case 'Unauthorized':
			return 401;
		case 'Forbidden':
			return 403;
		case 'NotFound':
			return 404;
		case 'Conflict':
			return 409;
		case 'PayloadTooLarge':
			return 413;
		default:
			return 500;
	}
}

/**
 * Convert service result to JSON response
 */
export function toJsonResponse<T>(result: ServiceResult<T>, successStatus: number = 200) {
	if (result.success) {
		return json(result.data, { status: successStatus });
	}

	return json(
		{ ...result.error, error: result.error.type },
		{ status: getStatusCode(result.error.type) }
	);
}

/**
 * Convert service result to empty response
 */
export function toEmptyResponse(result: ServiceResult<void>) {
	if (result.success) {
		return new Response(null, { status: 204 });
	}

	return json(
		{ ...result.error, error: result.error.type },
		{ status: getStatusCode(result.error.type) }
	);
}
