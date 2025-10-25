import axios from 'axios';
import logger from '../utils/logger.js';
import { CONFIG } from '../config/constants.js';
import { parseItemDetails } from '../parsers/itemParser.js';

/**
 * Constructs the URL for an item's market listing page
 * @param {string} hashName - The market hash name of the item
 * @returns {string} - Full URL to the item's listing page
 */
export function buildItemUrl(hashName) {
  const encodedName = encodeURIComponent(hashName);
  return `${CONFIG.STEAM_MARKET_LISTING_URL}/${CONFIG.STEAM_APPID}/${encodedName}`;
}

/**
 * Fetches and parses details for a single item
 * @param {Object} item - Item object with name, hashName, and imageUrl
 * @returns {Promise<Object>} - Complete item data with details
 */
export async function fetchItemDetails(item) {
  const url = buildItemUrl(item.hashName);

  try {
    logger.debug(`Fetching details for: ${item.name}`);

    const response = await axios.get(url, {
      headers: CONFIG.HEADERS,
      timeout: 30000,
    });

    if (response.status !== 200) {
      throw new Error(`HTTP ${response.status}`);
    }

    // Parse the HTML to extract details
    const details = parseItemDetails(response.data, item.name, item.imageUrl);

    // Combine listing data with parsed details
    const completeItem = {
      name: item.name,
      gameId: CONFIG.STEAM_APPID,
      itemTypeId: details.itemType,
      description: details.description,
      imageUrl: details.imageUrl || item.imageUrl,
      // Additional metadata (not in Prisma schema but useful)
      metadata: {
        hashName: item.hashName,
        sellListings: item.sellListings,
        sellPrice: item.sellPrice,
        attributes: details.attributes,
      },
    };

    logger.debug(`Successfully fetched details for: ${item.name}`);

    return {
      success: true,
      item: completeItem,
    };
  } catch (error) {
    logger.error(`Error fetching details for ${item.name}:`, {
      message: error.message,
      url: url,
      status: error.response?.status,
    });

    // Return partial data on failure
    return {
      success: false,
      item: {
        name: item.name,
        gameId: CONFIG.STEAM_APPID,
        itemTypeId: 'Unknown',
        description: null,
        imageUrl: item.imageUrl,
        metadata: {
          hashName: item.hashName,
          sellListings: item.sellListings,
          sellPrice: item.sellPrice,
          attributes: {},
          error: error.message,
        },
      },
      error: error.message,
    };
  }
}

/**
 * Sleep utility
 * @param {number} ms - Milliseconds to sleep
 */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default { fetchItemDetails, buildItemUrl, sleep };
