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

## Deploying (Coolify)

Follow these steps to deploy this repository using Coolify:

1. **Add resource:** In the Coolify dashboard click **Add new resource** and choose **Public repo**.
2. **Link repo:** Enter the repository URL: `https://github.com/Marley-Mulvin-Broome/note-it`.
3. **Buildpack:** For the buildpack/stack choose **Docker Compose**.
3.5 **Branch error:** If you see an error about the git branch, make sure the branch is set to `master` (not `main`) in the repo settings and click **Reload Docker Compose**.
4. **Deploy:** Click **Deploy!** to start the build and deployment.

Optional:
- **Domain:** After a successful deploy you can add or generate a domain in Coolify's domain settings to point at your app.

Notes:
- If your build requires a `DATABASE_URL` build-arg (this project uses `DATABASE_URL` during build in some setups), set the build-arg or environment variable in Coolify's build/deploy settings so the image build receives it. Example build-arg value used in this repo: `/data/local.db`.
- If you prefer smaller images and use Alpine, you may need extra configuration for native modules; this README assumes the provided `Dockerfile` (Debian-slim) which compiles native modules during build.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.
