import * as cheerio from 'cheerio';
import logger from '../utils/logger.js';

/**
 * Extracts item type from the page
 * @param {CheerioStatic} $ - Cheerio instance
 * @returns {string|null} - Item type
 */
function extractItemType($) {
  try {
    // Method 1: From item description section
    const descriptionText = $('#largeiteminfo_item_descriptors').text();

    // Common CS:GO item types
    const typePatterns = [
      { pattern: /rifle/i, type: 'Rifle' },
      { pattern: /pistol/i, type: 'Pistol' },
      { pattern: /sniper rifle/i, type: 'Sniper Rifle' },
      { pattern: /smg/i, type: 'SMG' },
      { pattern: /shotgun/i, type: 'Shotgun' },
      { pattern: /machinegun/i, type: 'Machine Gun' },
      { pattern: /knife/i, type: 'Knife' },
      { pattern: /gloves/i, type: 'Gloves' },
      { pattern: /sticker/i, type: 'Sticker' },
      { pattern: /agent/i, type: 'Agent' },
      { pattern: /patch/i, type: 'Patch' },
      { pattern: /graffiti/i, type: 'Graffiti' },
      { pattern: /music kit/i, type: 'Music Kit' },
      { pattern: /collectible/i, type: 'Collectible' },
      { pattern: /container/i, type: 'Container' },
      { pattern: /key/i, type: 'Key' },
      { pattern: /pass/i, type: 'Pass' },
      { pattern: /tool/i, type: 'Tool' },
    ];

    for (const { pattern, type } of typePatterns) {
      if (pattern.test(descriptionText)) {
        return type;
      }
    }

    // Method 2: From the item name tags
    const itemTags = $('.item_tag_text').map((i, el) => $(el).text().trim()).get();

    for (const tag of itemTags) {
      for (const { pattern, type } of typePatterns) {
        if (pattern.test(tag)) {
          return type;
        }
      }
    }

    // Method 3: Try from market_listing_item_name_block
    const itemTypeElement = $('.market_listing_game_name').text();
    if (itemTypeElement && itemTypeElement.includes('->')) {
      const parts = itemTypeElement.split('->');
      if (parts.length > 1) {
        return parts[1].trim();
      }
    }

    // Method 4: Extract from descriptors
    const descriptors = $('.descriptor');
    for (let i = 0; i < descriptors.length; i++) {
      const text = $(descriptors[i]).text().trim();
      for (const { pattern, type } of typePatterns) {
        if (pattern.test(text)) {
          return type;
        }
      }
    }

    // Default fallback based on item name analysis
    return 'Skin'; // Most CS:GO items are skins
  } catch (error) {
    logger.error('Error extracting item type:', error);
    return 'Unknown';
  }
}

/**
 * Extracts item description from the page
 * @param {CheerioStatic} $ - Cheerio instance
 * @returns {string|null} - Item description
 */
function extractDescription($) {
  try {
    // Method 1: From market_listing_item_name_block
    let description = $('#largeiteminfo_item_descriptors .descriptor').first().text().trim();

    if (description) {
      return description;
    }

    // Method 2: From the fraud warning section (usually contains description)
    description = $('#market_listing_fraud_warning_text').text().trim();

    if (description) {
      return description;
    }

    // Method 3: From item descriptors
    const descriptors = [];
    $('.item_desc_descriptors .descriptor').each((i, el) => {
      const text = $(el).text().trim();
      if (text && !text.toLowerCase().includes('exterior')) {
        descriptors.push(text);
      }
    });

    if (descriptors.length > 0) {
      return descriptors.join(' | ');
    }

    // Method 4: Generic description from game item details
    description = $('.market_listing_item_name_block').text().trim();

    return description || null;
  } catch (error) {
    logger.error('Error extracting description:', error);
    return null;
  }
}

/**
 * Extracts wear/condition from item name (CS:GO specific)
 * @param {string} itemName - Item name
 * @returns {string|null} - Wear condition
 */
function extractWear(itemName) {
  const wearPatterns = [
    'Factory New',
    'Minimal Wear',
    'Field-Tested',
    'Well-Worn',
    'Battle-Scarred',
  ];

  for (const wear of wearPatterns) {
    if (itemName.includes(wear)) {
      return wear;
    }
  }

  return null;
}

/**
 * Extracts additional attributes from the page
 * @param {CheerioStatic} $ - Cheerio instance
 * @param {string} itemName - Item name
 * @returns {Object} - Additional attributes
 */
function extractAttributes($, itemName) {
  const attributes = {};

  // Extract wear
  const wear = extractWear(itemName);
  if (wear) {
    attributes.wear = wear;
  }

  // Extract rarity
  const rarityElement = $('.descriptor[style*="color"]').first();
  if (rarityElement.length) {
    attributes.rarity = rarityElement.text().trim();
    attributes.rarityColor = rarityElement.attr('style')?.match(/color:\s*([^;]+)/)?.[1] || null;
  }

  // Extract collection
  const collectionElement = $('.descriptor').filter((i, el) => {
    const text = $(el).text();
    return text.includes('Collection') || text.includes('Case');
  });

  if (collectionElement.length) {
    attributes.collection = collectionElement.text().trim();
  }

  // Extract StatTrak or Souvenir
  if (itemName.includes('StatTrak')) {
    attributes.statTrak = true;
  }
  if (itemName.includes('Souvenir')) {
    attributes.souvenir = true;
  }

  return attributes;
}

/**
 * Main parser function for item detail page
 * @param {string} html - HTML content of the item page
 * @param {string} itemName - Item name
 * @param {string} imageUrl - Image URL from listing
 * @returns {Object} - Parsed item data
 */
export function parseItemDetails(html, itemName, imageUrl) {
  try {
    const $ = cheerio.load(html);

    const itemType = extractItemType($);
    const description = extractDescription($);
    const attributes = extractAttributes($, itemName);

    // Extract better image if available
    let betterImageUrl = imageUrl;
    const largeImage = $('#largeiteminfo_item_actions img').attr('src');
    if (largeImage) {
      betterImageUrl = largeImage;
    }

    return {
      itemType,
      description,
      imageUrl: betterImageUrl,
      attributes,
    };
  } catch (error) {
    logger.error(`Error parsing item details for ${itemName}:`, error);
    return {
      itemType: 'Unknown',
      description: null,
      imageUrl: imageUrl,
      attributes: {},
    };
  }
}

export default { parseItemDetails };
