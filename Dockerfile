FROM node:22-bullseye-slim AS build
WORKDIR /app
COPY package*.json ./

# Install build dependencies required to compile native modules (better-sqlite3)
RUN apt-get update \
	&& apt-get install -y --no-install-recommends \
		build-essential \
		python3 \
		pkg-config \
		libsqlite3-dev \
		ca-certificates \
	&& rm -rf /var/lib/apt/lists/*

# Force native modules to be built from source (avoid incompatible prebuilt binaries)
ENV NPM_CONFIG_BUILD_FROM_SOURCE=true

RUN npm ci
COPY . .
ARG DATABASE_URL
ENV DATABASE_URL=$DATABASE_URL
RUN mkdir -p /data
RUN npm run build

FROM node:22-bullseye-slim
WORKDIR /app

# Copy built app and node_modules from the build stage
COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package*.json ./
COPY --from=build /app/drizzle ./drizzle

# Install runtime dependencies (sqlite runtime) and prune dev deps
RUN apt-get update \
	&& apt-get install -y --no-install-recommends \
		libsqlite3-0 \
		ca-certificates \
	&& rm -rf /var/lib/apt/lists/* \
	&& npm prune --production \
	&& mkdir -p /data

ARG DATABASE_URL
ENV DATABASE_URL=$DATABASE_URL
EXPOSE 3000
CMD ["node", "build"]
