import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import * as schema from '$lib/server/db/schema';

export async function setup() {
	const dbUrl = process.env.DATABASE_URL || 'postgresql://noteit:noteit_dev_password@localhost:5432/noteit';
	
	const sql = postgres(dbUrl, { max: 1 });
	const db = drizzle(sql, { schema });

	try {
		// Run migrations once before all tests (migrations are idempotent)
		await migrate(db, { migrationsFolder: 'drizzle' });
	} catch (error) {
		// Migrations might already be applied, which is fine
		console.log('Migration info:', error);
	}
	
	await sql.end();
}
