/**
 * Example script to import scraped items to Prisma database
 *
 * Requirements:
 * - @prisma/client installed
 * - Prisma schema configured
 * - Database connected
 *
 * Usage:
 * node scripts/import-to-prisma.js
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Uncomment when Prisma is set up:
// import { PrismaClient } from '@prisma/client';
// const prisma = new PrismaClient();

async function importItems() {
  try {
    console.log('Loading items from JSON...');

    // Load JSON data
    const dataPath = path.join(__dirname, '../data/items.json');
    const fileContent = await fs.readFile(dataPath, 'utf8');
    const data = JSON.parse(fileContent);

    console.log(`Found ${data.items.length} items to import`);

    // Example import loop
    // Uncomment when Prisma is set up:
    /*
    let imported = 0;
    let skipped = 0;

    for (const item of data.items) {
      try {
        // First, create or find the ItemType
        const itemType = await prisma.itemType.upsert({
          where: {
            name: item.itemTypeId
          },
          update: {},
          create: {
            name: item.itemTypeId,
            attributes: item.metadata?.attributes || {},
          },
        });

        // Create the Item
        await prisma.item.create({
          data: {
            name: item.name,
            gameId: item.gameId,
            itemTypeId: itemType.id,
            description: item.description,
            imageUrl: item.imageUrl,
          },
        });

        imported++;

        if (imported % 100 === 0) {
          console.log(`Imported ${imported}/${data.items.length}...`);
        }
      } catch (error) {
        console.error(`Error importing ${item.name}:`, error.message);
        skipped++;
      }
    }

    console.log('\n=== Import Summary ===');
    console.log(`Total items: ${data.items.length}`);
    console.log(`Successfully imported: ${imported}`);
    console.log(`Skipped: ${skipped}`);

    await prisma.$disconnect();
    */

    console.log('\n⚠️  This is an example script.');
    console.log('Uncomment the Prisma code and configure your database connection to use it.');
  } catch (error) {
    console.error('Error importing items:', error);
    // await prisma.$disconnect();
    process.exit(1);
  }
}

importItems();
