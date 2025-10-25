import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Storage class for managing item data persistence
 */
class Storage {
  constructor(outputFile) {
    this.outputFile = outputFile;
    this.items = [];
    this.itemsMap = new Map(); // To avoid duplicates
  }

  /**
   * Initializes storage and creates necessary directories
   */
  async init() {
    try {
      const dir = path.dirname(this.outputFile);
      await fs.mkdir(dir, { recursive: true });
      logger.info(`Storage initialized: ${this.outputFile}`);
    } catch (error) {
      logger.error('Error initializing storage:', error);
      throw error;
    }
  }

  /**
   * Adds an item to the storage
   * @param {Object} item - Item data to add
   */
  addItem(item) {
    const key = item.name || item.metadata?.hashName;
    if (key && !this.itemsMap.has(key)) {
      this.items.push(item);
      this.itemsMap.set(key, true);
      return true;
    }
    return false;
  }

  /**
   * Adds multiple items to the storage
   * @param {Array} items - Array of items to add
   */
  addItems(items) {
    let added = 0;
    for (const item of items) {
      if (this.addItem(item)) {
        added++;
      }
    }
    return added;
  }

  /**
   * Gets the current count of items
   * @returns {number} - Number of items stored
   */
  getCount() {
    return this.items.length;
  }

  /**
   * Gets all items
   * @returns {Array} - Array of all items
   */
  getItems() {
    return this.items;
  }

  /**
   * Saves items to JSON file (incremental save)
   * @param {boolean} pretty - Whether to format JSON with indentation
   */
  async save(pretty = true) {
    try {
      const data = {
        metadata: {
          totalItems: this.items.length,
          scrapedAt: new Date().toISOString(),
          gameId: this.items[0]?.gameId || '730',
        },
        items: this.items,
      };

      const json = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);

      await fs.writeFile(this.outputFile, json, 'utf8');
      logger.info(`Saved ${this.items.length} items to ${this.outputFile}`);

      return true;
    } catch (error) {
      logger.error('Error saving items:', error);
      throw error;
    }
  }

  /**
   * Saves a backup file
   * @param {string} suffix - Suffix for backup file
   */
  async saveBackup(suffix = 'backup') {
    try {
      const ext = path.extname(this.outputFile);
      const base = path.basename(this.outputFile, ext);
      const dir = path.dirname(this.outputFile);
      const backupFile = path.join(dir, `${base}_${suffix}_${Date.now()}${ext}`);

      const data = {
        metadata: {
          totalItems: this.items.length,
          scrapedAt: new Date().toISOString(),
          gameId: this.items[0]?.gameId || '730',
        },
        items: this.items,
      };

      await fs.writeFile(backupFile, JSON.stringify(data, null, 2), 'utf8');
      logger.info(`Backup saved to ${backupFile}`);

      return backupFile;
    } catch (error) {
      logger.error('Error saving backup:', error);
      throw error;
    }
  }

  /**
   * Loads items from JSON file
   * @returns {Promise<Array>} - Array of loaded items
   */
  async load() {
    try {
      const data = await fs.readFile(this.outputFile, 'utf8');
      const parsed = JSON.parse(data);

      if (parsed.items && Array.isArray(parsed.items)) {
        this.items = parsed.items;
        // Rebuild the map
        this.itemsMap.clear();
        for (const item of this.items) {
          const key = item.name || item.metadata?.hashName;
          if (key) {
            this.itemsMap.set(key, true);
          }
        }
        logger.info(`Loaded ${this.items.length} items from ${this.outputFile}`);
        return this.items;
      }

      return [];
    } catch (error) {
      if (error.code === 'ENOENT') {
        logger.info('No existing data file found, starting fresh');
        return [];
      }
      logger.error('Error loading items:', error);
      throw error;
    }
  }

  /**
   * Clears all items from storage
   */
  clear() {
    this.items = [];
    this.itemsMap.clear();
  }

  /**
   * Gets statistics about the stored items
   * @returns {Object} - Statistics object
   */
  getStats() {
    const stats = {
      total: this.items.length,
      byType: {},
      withDescription: 0,
      withImage: 0,
    };

    for (const item of this.items) {
      // Count by type
      const type = item.itemTypeId || 'Unknown';
      stats.byType[type] = (stats.byType[type] || 0) + 1;

      // Count items with description
      if (item.description) {
        stats.withDescription++;
      }

      // Count items with image
      if (item.imageUrl) {
        stats.withImage++;
      }
    }

    return stats;
  }
}

export default Storage;
