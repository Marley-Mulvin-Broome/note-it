---
applyTo: '**/*.test.ts, **/*.spec.ts'
---

# Testing Instructions

This document outlines the testing standards and practices for this project.

## General Principles

### Database Testing

- **Use in-memory SQLite**: All database tests should use an isolated in-memory SQLite instance
- **No shared state**: Never rely on or affect persistent database files used for development
- **Isolation**: Each test should be independent and not rely on other tests' data

### Test Parallelization

- **Design for parallel execution**: All tests must be able to run in parallel without conflicts
- **Random unique values**: Use randomized values for fields with unique constraints (e.g., usernames, emails)
- **No cleanup required**: Tests should not depend on database cleanup between runs
- **Avoid global state**: Each test should create its own data without assuming initial state

### Test Structure

- **Domain-based organization**: Use nested `describe` blocks to organize tests hierarchically:
  - Outer `describe`: Service/module name (e.g., "User Service")
  - Middle `describe`: Function name (e.g., "createUser()")
  - Inner `describe` (optional): Specific test scenarios (e.g., "validation")
  - `it`: Individual test cases (e.g., "rejects username shorter than 3 characters")

### Test Cases

- **One assertion per test**: Each `it` block should test one specific case or behavior
- **Clear test names**: Use descriptive names that explain what is being tested
- **Use loops for repetition**: For logic that needs multiple iterations, use `for` loops and call the test function again

### Example Structure

```typescript
describe('User Service', () => {
	describe('createUser()', () => {
		it('creates user with valid input', async () => {
			// Test implementation
		});

		it('rejects invalid username', async () => {
			// Test implementation
		});
	});

	describe('getUserById()', () => {
		it('returns user when found', async () => {
			// Test implementation
		});

		it('returns null when not found', async () => {
			// Test implementation
		});
	});
});
```

### Best Practices

- **Setup per test**: Create necessary test data within each test
- **Use factories/helpers**: Create reusable helper functions for common test data creation
- **Random data**: Generate random values using utilities like `crypto.randomUUID()` or timestamp-based strings
- **Clean assertions**: Use clear, specific assertions that make test failures obvious
- **Test edge cases**: Include tests for boundary conditions, errors, and invalid inputs
