# Note It - Notion Clone

A collaborative note-taking application built with SvelteKit, TailwindCSS, Lucia auth, Drizzle ORM, and TipTap editor.

## Features

- **Authentication**: Username/password authentication with Lucia and rate limiting
- **Workspaces**: Create and manage multiple workspaces with owner/member roles
- **Collaborative Pages**: Create hierarchical pages with rich-text editing
- **Autosave**: Automatic saving with optimistic locking and conflict detection
- **Version History**: Track changes with version control
- **Search**: Find pages across your workspace
- **Security**: CSRF protection, input validation, IDOR prevention, audit logging

## Quick Start

### Installation

````sh
# Install dependencies
npm install

# Set up database
echo "DATABASE_URL=file:./local.db" > .env
npm run db:push

# Start development server

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
````

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.
