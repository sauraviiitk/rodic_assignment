FROM node:20-slim

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY seed.js ./

EXPOSE 3000
CMD ["npm", "start"]
