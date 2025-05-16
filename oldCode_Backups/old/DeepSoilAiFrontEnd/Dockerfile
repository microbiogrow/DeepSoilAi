FROM node:20-alpine

WORKDIR /app

# Install dependencies first (including dev dependencies)
COPY package*.json ./
RUN npm install

# Expose port 3000
EXPOSE 3000

# Start the development server
CMD ["npm", "run", "dev"] 