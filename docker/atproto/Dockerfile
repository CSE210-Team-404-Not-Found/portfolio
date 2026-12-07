# Bluesky's local network for client development, as one process.
FROM node:24-bookworm-slim
RUN npm install -g --allow-scripts=sharp,better-sqlite3,protobufjs @atproto/dev-env@0.7.13
# The package's own bin, with the ports taken from the environment.
COPY start.mjs /start.mjs
CMD ["node", "/start.mjs"]
