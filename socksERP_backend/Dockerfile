FROM node:22-slim
WORKDIR /app
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
EXPOSE 8100
CMD ["node", "src/index.js"]