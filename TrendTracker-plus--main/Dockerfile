FROM node:24.12.0-bookworm-slim

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       ffmpeg \
       libgl1 \
       libglib2.0-0 \
       libgomp1 \
       python3 \
       python3-venv \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY requirements.txt ./
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/venv/bin/pip install --no-cache-dir -r requirements.txt

COPY . .

RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV PATH="/opt/venv/bin:${PATH}"
EXPOSE 8080

CMD ["npm", "start"]
