# Steam Market Scraper

High-performance scraper para Steam Community Market utilizando BullMQ y Redis para procesamiento paralelo.

## Características

- **Scraping en paralelo** con BullMQ y Redis
- **Rate limiting** inteligente para evitar bans
- **Reintentos automáticos** en caso de errores
- **Guardado incremental** para no perder progreso
- **Extracción completa** de detalles de cada item (tipo, descripción, imágenes)
- **Compatible** con schema Prisma
- **Logging** detallado con Winston
- **Procesamiento rápido**: ~1-2 horas para 5000 items (vs 16+ horas sin paralelización)

## Requisitos

- Node.js v18 o superior
- Redis (local o remoto)
- Conexión a internet estable

## Instalación

### 1. Instalar Redis

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install redis-server
sudo systemctl start redis
sudo systemctl enable redis
```

**macOS:**
```bash
brew install redis
brew services start redis
```

**Windows:**
Descargar desde https://github.com/microsoftarchive/redis/releases

**Docker:**
```bash
docker run -d -p 6379:6379 redis:latest
```

### 2. Instalar dependencias del proyecto

```bash
npm install
```

### 3. Configurar variables de entorno

Copiar `.env.example` a `.env` y ajustar según necesites:

```bash
cp .env.example .env
```

Configuración por defecto (`.env`):
```env
# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Scraper Configuration
TARGET_ITEMS=5000
WORKERS_COUNT=10
REQUEST_DELAY_MS=1500
MAX_RETRIES=3

# Steam Market Configuration
STEAM_APPID=730
STEAM_LANGUAGE=latam
ITEMS_PER_PAGE=100

# Output
OUTPUT_FILE=data/items.json
LOG_LEVEL=info
```

## Uso

### Método 1: Proceso completo (Recomendado)

**Terminal 1 - Iniciar Workers:**
```bash
npm run worker
```

**Terminal 2 - Iniciar Scraper:**
```bash
npm start
```

Los workers procesarán los items automáticamente a medida que se agregan a la cola.

### Método 2: Proceso único (Desarrollo)

```bash
npm run dev
```

Luego en otra terminal:
```bash
npm run worker
```

## Arquitectura

```
┌─────────────────┐
│  index.js       │  Obtiene listado de items desde API
│  (Principal)    │  y los encola en Redis
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Redis Queue    │  Cola de jobs con BullMQ
│  (BullMQ)       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Workers (x10)  │  Procesan items en paralelo
│  (worker.js)    │  Visitan cada página individual
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Storage        │  Guarda resultados en JSON
│  (data/items.json)
└─────────────────┘
```

## Flujo de Trabajo

1. **Fetch inicial**: El script principal obtiene 5000 items del API de Steam
   - Endpoint: `https://steamcommunity.com/market/search/render/`
   - Paginación: 50 páginas × 100 items/página

2. **Encolado**: Cada item se convierte en un job de BullMQ

3. **Procesamiento paralelo**: 10 workers procesan items simultáneamente
   - Cada worker visita la página individual del item
   - Extrae: tipo, descripción, atributos adicionales
   - Rate limiting: 1.5 segundos entre requests

4. **Guardado**: Datos se guardan incrementalmente cada 60 segundos

5. **Output final**: `data/items.json` con todos los items procesados

## Formato de Salida

El archivo JSON es compatible con el schema Prisma:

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
      "imageUrl": "https://community.cloudflare.steamstatic.com/economy/image/...",
      "metadata": {
        "hashName": "AK-47 | Legion of Anubis (Field-Tested)",
        "sellListings": 1234,
        "sellPrice": "$12.34",
        "attributes": {
          "wear": "Field-Tested",
          "rarity": "Covert",
          "rarityColor": "#eb4b4b",
          "collection": "The Anubis Collection"
        }
      }
    }
  ]
}
```

## Monitoreo

### Logs

Los logs se guardan en:
- `logs/combined.log` - Todos los logs
- `logs/error.log` - Solo errores

### Progreso en tiempo real

El script principal muestra progreso cada 10 segundos:
```
Progress: 1234/5000 (24.68%) | Waiting: 3500 | Active: 10 | Completed: 1234 | Failed: 0
```

### Redis CLI (Monitoreo manual)

```bash
redis-cli

# Ver cantidad de jobs en cola
LLEN bull:item-details:waiting

# Ver jobs activos
LLEN bull:item-details:active

# Ver jobs completados
ZCARD bull:item-details:completed
```

## Configuración Avanzada

### Ajustar velocidad

**Más rápido** (mayor riesgo de ban):
```env
WORKERS_COUNT=15
REQUEST_DELAY_MS=1000
```

**Más lento** (más seguro):
```env
WORKERS_COUNT=5
REQUEST_DELAY_MS=2500
```

### Cambiar juego

Para scrapear otro juego de Steam:
```env
STEAM_APPID=440  # Team Fortress 2
STEAM_APPID=570  # Dota 2
STEAM_APPID=252490  # Rust
```

### Scrapear menos items (testing)

```env
TARGET_ITEMS=100
```

## Troubleshooting

### Error: "Redis connection refused"

Verificar que Redis esté corriendo:
```bash
redis-cli ping
# Debe responder: PONG
```

### Error: "HTTP 429 Too Many Requests"

Steam está limitando las requests. Aumentar el delay:
```env
REQUEST_DELAY_MS=3000
WORKERS_COUNT=5
```

### Items con tipo "Unknown"

Algunos items pueden no tener un tipo reconocible. Esto es normal y se marca como "Unknown".

### El proceso se detiene

Si el proceso principal se detiene pero quedan jobs en cola, simplemente volver a iniciar los workers:
```bash
npm run worker
```

Los workers continuarán procesando desde donde se quedaron.

## Limpieza

Para limpiar datos y empezar de nuevo:
```bash
npm run clean
```

Para limpiar la cola de Redis:
```bash
redis-cli FLUSHDB
```

## Performance

### Estimaciones de tiempo

Con configuración por defecto (10 workers, 1.5s delay):

- **100 items**: ~15 minutos
- **500 items**: ~1 hora 15 minutos
- **1000 items**: ~2.5 horas
- **5000 items**: ~12 horas

### Optimización

Para maximizar velocidad sin ser baneado:
- Usar múltiples IPs (proxies/VPN rotativo)
- Implementar User-Agent rotativo
- Monitorear respuestas 429 y ajustar delays dinámicamente

## Estructura del Proyecto

```
steam-scrapper/
├── src/
│   ├── config/
│   │   ├── constants.js      # Configuración general
│   │   └── redis.js          # Configuración BullMQ
│   ├── scrapers/
│   │   ├── listingScraper.js # Scraper del listado (API)
│   │   └── detailScraper.js  # Scraper de detalles
│   ├── parsers/
│   │   └── itemParser.js     # Parser HTML de items
│   ├── utils/
│   │   ├── logger.js         # Winston logger
│   │   └── storage.js        # Gestión de datos
│   ├── index.js              # Script principal
│   └── worker.js             # Workers BullMQ
├── data/                     # Output JSON
├── logs/                     # Logs
├── .env                      # Variables de entorno
└── package.json
```

## Importar a Prisma

Una vez generado el JSON, puedes importar los datos:

```javascript
import { PrismaClient } from '@prisma/client';
import fs from 'fs/promises';

const prisma = new PrismaClient();

async function importItems() {
  const data = JSON.parse(await fs.readFile('data/items.json', 'utf8'));

  for (const item of data.items) {
    // Primero crear o encontrar el ItemType
    const itemType = await prisma.itemType.upsert({
      where: { name: item.itemTypeId },
      update: {},
      create: {
        name: item.itemTypeId,
        attributes: item.metadata.attributes,
      },
    });

    // Luego crear el Item
    await prisma.item.create({
      data: {
        name: item.name,
        gameId: item.gameId,
        itemTypeId: itemType.id,
        description: item.description,
        imageUrl: item.imageUrl,
      },
    });
  }
}

importItems();
```

## Licencia

MIT

## Contribuciones

Pull requests son bienvenidos!
