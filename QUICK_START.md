# Quick Start Guide

Guía rápida para empezar a scrapear Steam Market en 5 minutos.

## 1. Instalar Redis

### Opción A: Docker (Recomendado)
```bash
docker-compose up -d
```

### Opción B: Sistema local
```bash
# Ubuntu/Debian
sudo apt install redis-server
sudo systemctl start redis

# macOS
brew install redis
brew services start redis
```

## 2. Instalar dependencias

```bash
npm install
```

## 3. Verificar configuración

El archivo `.env` ya está configurado con valores por defecto:
- 5000 items
- 10 workers
- Delay de 1.5 segundos

Para cambiar la cantidad de items a scrapear, editar `.env`:
```env
TARGET_ITEMS=100  # Para testing rápido
```

## 4. Ejecutar el scraper

**Terminal 1** - Iniciar workers:
```bash
npm run worker
```

**Terminal 2** - Iniciar scraper:
```bash
npm start
```

## 5. Monitorear progreso

El progreso se muestra automáticamente cada 10 segundos:
```
Progress: 1234/5000 (24.68%) | Waiting: 3500 | Active: 10 | Completed: 1234 | Failed: 0
```

También puedes verificar manualmente:
```bash
npm run status
```

## 6. Ver resultados

Los datos se guardan en `data/items.json`

Ejemplo de estructura:
```json
{
  "metadata": {
    "totalItems": 5000,
    "scrapedAt": "2025-10-25T12:00:00.000Z",
    "gameId": "730"
  },
  "items": [
    {
      "name": "AK-47 | Legion of Anubis (Field-Tested)",
      "gameId": "730",
      "itemTypeId": "Rifle",
      "description": "Covert Rifle",
      "imageUrl": "https://...",
      "metadata": {
        "attributes": {
          "wear": "Field-Tested",
          "rarity": "Covert"
        }
      }
    }
  ]
}
```

## Comandos útiles

```bash
# Ver estado de la cola
npm run status

# Limpiar cola de Redis
npm run clear-queue

# Reintentar jobs fallidos
npm run retry-failed

# Limpiar datos y logs
npm run clean
```

## Troubleshooting

**Redis no conecta:**
```bash
# Verificar que Redis esté corriendo
redis-cli ping
# Debe responder: PONG
```

**Demasiados errores 429:**
Aumentar el delay en `.env`:
```env
REQUEST_DELAY_MS=3000
WORKERS_COUNT=5
```

**Detener el scraper:**
Presionar `Ctrl+C` en ambas terminales. Los datos se guardan automáticamente.

## Siguiente paso

Para importar los datos a tu base de datos Prisma, ver el archivo `scripts/import-to-prisma.js`
