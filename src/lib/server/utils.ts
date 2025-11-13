import { encodeBase32LowerCase } from '@oslojs/encoding';

/**
 * Generate a unique ID using base32 encoding
 */
export function generateId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(15));
	return encodeBase32LowerCase(bytes);
}

/**
 * Generate a unique user ID
 */
export function generateUserId(): string {
	return generateId();
}

/**
 * Generate a unique workspace ID
 */
export function generateWorkspaceId(): string {
	return generateId();
}

/**
 * Generate a unique page ID
 */
export function generatePageId(): string {
	return generateId();
}

/**
 * Generate a unique membership ID
 */
export function generateMembershipId(): string {
	return generateId();
}

/**
 * Generate a unique version ID
 */
export function generateVersionId(): string {
	return generateId();
}

/**
 * Validate username format
 */
export function validateUsername(username: unknown): username is string {
	return (
		typeof username === 'string' &&
		username.length >= 3 &&
		username.length <= 32 &&
		/^[a-z0-9_-]+$/.test(username)
	);
}

/**
 * Validate password strength
 * @param requireComplexity - If true, requires uppercase, lowercase, and number
 */
export function validatePassword(password: unknown, requireComplexity = false): password is string {
	if (typeof password !== 'string' || password.length < 8 || password.length > 255) {
		return false;
	}

	if (requireComplexity) {
		return /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password);
	}

	return true;
}

/**
 * Validate workspace name
 */
export function validateWorkspaceName(name: unknown): name is string {
	return typeof name === 'string' && name.trim().length > 0 && name.length <= 100;
}

/**
 * Validate page title
 */
export function validatePageTitle(title: unknown): title is string {
	return typeof title === 'string' && title.trim().length > 0 && title.length <= 500;
}

/**
 * Password hashing configuration constants
 */
export const PASSWORD_HASH_CONFIG = {
	memoryCost: 19456,
	timeCost: 2,
	outputLen: 32,
	parallelism: 1
} as const;

/**
 * Validation error messages
 */
export const VALIDATION_MESSAGES = {
	username: 'Username must be 3-32 characters, lowercase alphanumeric with dashes/underscores',
	password: 'Password must be at least 8 characters',
	passwordComplex:
		'Password must be at least 8 characters and contain uppercase, lowercase, and number',
	workspaceName: 'Workspace name must be 1-100 characters',
	pageTitle: 'Page title must be 1-500 characters'
} as const;

/**
 * Content size limits
 */
export const CONTENT_LIMITS = {
	maxPageContentSize: 1048576 // 1MB in bytes
} as const;
