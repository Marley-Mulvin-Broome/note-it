export interface PageNode {
	id: string;
	title: string;
	parent_id: string | null;
	children: PageNode[];
}
