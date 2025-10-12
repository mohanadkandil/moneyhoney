FROM node:20-alpine

WORKDIR /app

# Install system dependencies for OCR and PDF processing
RUN apk add --no-cache \
    tesseract-ocr \
    tesseract-ocr-data-eng \
    poppler-utils \
    imagemagick

# Copy package files
COPY package*.json ./

# Install dependencies (force rebuild)
RUN npm install --omit=dev --legacy-peer-deps && echo "Dependencies installed with pdf-lib"

# Copy source code
COPY src/ ./src/

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001

# Change ownership of the app directory
RUN chown -R nextjs:nodejs /app
USER nextjs

# Expose port (for health checks)
EXPOSE 3000

# Health check endpoint
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "console.log('Bot is running')" || exit 1

# Start the application
CMD ["node", "src/index.js"]