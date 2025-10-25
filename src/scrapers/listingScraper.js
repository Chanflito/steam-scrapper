import axios from 'axios';
import logger from '../utils/logger.js';
import { CONFIG } from '../config/constants.js';

/**
 * Fetches items from Steam Market API with pagination
 * @param {number} start - Starting index for pagination
 * @param {number} count - Number of items to fetch per page
 * @returns {Promise<Object>} - Response containing items and total count
 */
export async function fetchItemsPage(start = 0, count = 100) {
  const params = {
    query: '',
    start: start,
    count: count,
    search_descriptions: 0,
    sort_column: 'popular',
    sort_dir: 'desc',
    appid: CONFIG.STEAM_APPID,
    norender: 1,
    l: CONFIG.STEAM_LANGUAGE,
  };

  try {
    const response = await axios.get(CONFIG.STEAM_MARKET_SEARCH_URL, {
      params,
      headers: CONFIG.HEADERS,
      timeout: 30000,
    });

    if (response.data && response.data.success) {
      return {
        success: true,
        totalCount: response.data.total_count,
        start: response.data.start,
        pageSize: response.data.pagesize,
        results: response.data.results || [],
      };
    } else {
      throw new Error('API response indicates failure');
    }
  } catch (error) {
    logger.error(`Error fetching items page at start=${start}:`, {
      message: error.message,
      status: error.response?.status,
    });
    throw error;
  }
}

/**
 * Fetches all items up to the target count
 * @param {number} targetCount - Total number of items to fetch
 * @returns {Promise<Array>} - Array of all fetched items
 */
export async function fetchAllItems(targetCount = 5000) {
  const allItems = [];
  const itemsPerPage = CONFIG.ITEMS_PER_PAGE;
  let currentStart = 0;
  let totalAvailable = 0;

  logger.info(`Starting to fetch ${targetCount} items from Steam Market`);

  try {
    // First request to get total count
    const firstPage = await fetchItemsPage(0, itemsPerPage);
    totalAvailable = firstPage.totalCount;
    allItems.push(...firstPage.results);

    logger.info(`Total items available: ${totalAvailable}`);
    logger.info(`Fetched page 1: ${firstPage.results.length} items`);

    currentStart = itemsPerPage;

    // Calculate how many more pages we need
    const itemsToFetch = Math.min(targetCount, totalAvailable);
    const totalPages = Math.ceil(itemsToFetch / itemsPerPage);

    // Fetch remaining pages
    for (let page = 2; page <= totalPages && allItems.length < targetCount; page++) {
      // Add delay to avoid rate limiting
      await sleep(CONFIG.REQUEST_DELAY_MS);

      const pageData = await fetchItemsPage(currentStart, itemsPerPage);
      allItems.push(...pageData.results);

      logger.info(
        `Fetched page ${page}/${totalPages}: ${pageData.results.length} items (Total: ${allItems.length}/${targetCount})`
      );

      currentStart += itemsPerPage;

      // Stop if we've reached our target
      if (allItems.length >= targetCount) {
        break;
      }
    }

    // Trim to exact target count
    const finalItems = allItems.slice(0, targetCount);
    logger.info(`Successfully fetched ${finalItems.length} items`);

    return finalItems;
  } catch (error) {
    logger.error('Error in fetchAllItems:', error);
    throw error;
  }
}

/**
 * Parses item data from API response
 * @param {Object} rawItem - Raw item data from Steam API
 * @returns {Object} - Parsed item data
 */
export function parseListingItem(rawItem) {
  return {
    name: rawItem.name || rawItem.hash_name,
    hashName: rawItem.hash_name,
    sellListings: rawItem.sell_listings,
    sellPrice: rawItem.sell_price_text,
    sellPriceCents: rawItem.sell_price,
    appId: rawItem.asset_description?.appid || CONFIG.STEAM_APPID,
    imageUrl: rawItem.asset_description?.icon_url
      ? `https://community.cloudflare.steamstatic.com/economy/image/${rawItem.asset_description.icon_url}`
      : null,
    type: rawItem.asset_description?.type || null,
    marketHashName: rawItem.hash_name,
  };
}

/**
 * Sleep utility
 * @param {number} ms - Milliseconds to sleep
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default { fetchAllItems, fetchItemsPage, parseListingItem };
