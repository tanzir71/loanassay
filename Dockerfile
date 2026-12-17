FROM node:24-bookworm-slim AS ui
WORKDIR /build
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY src ./src
COPY app.html app.vite.ts tsconfig.json ./
RUN npm run build:app

FROM python:3.13-slim-bookworm
WORKDIR /opt/loanassay
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 LOANASSAY_DATA=/data
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-ben libgomp1 && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 10001 --create-home loanassay && install -d -m 700 -o loanassay /data
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server ./server
COPY --from=ui /build/app-dist ./app-dist
USER loanassay
CMD ["python", "-m", "uvicorn", "server.main:app", "--host", "0.0.0.0", "--port", "8090", "--no-access-log"]
