import { writable } from 'svelte/store';

export interface User {
	id: string;
	username: string;
}

export interface Workspace {
	id: string;
	name: string;
	description: string | null;
	ownerId: string;
	role: 'owner' | 'member';
}

export interface Page {
	id: string;
	title: string;
	content_json: Record<string, unknown>;
	parent_id: string | null;
	version: number;
	updated_at: Date;
}

export interface PageNode {
	id: string;
	title: string;
	parent_id: string | null;
	children: PageNode[];
}

// Current workspace
export const currentWorkspace = writable<Workspace | null>(null);

// Current page
export const currentPage = writable<Page | null>(null);

// Page tree for navigation
export const pageTree = writable<PageNode[]>([]);

// UI state
export const sidebarCollapsed = writable(false);
export const isDirty = writable(false);
export const isSaving = writable(false);
export const saveStatus = writable<'saved' | 'saving' | 'failed' | 'edited'>('saved');
