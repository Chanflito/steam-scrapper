import dotenv from 'dotenv';

dotenv.config();

export const CONFIG = {
  // Steam API
  STEAM_MARKET_SEARCH_URL: 'https://steamcommunity.com/market/search/render/',
  STEAM_MARKET_LISTING_URL: 'https://steamcommunity.com/market/listings',
  STEAM_APPID: process.env.STEAM_APPID || '730',
  STEAM_LANGUAGE: process.env.STEAM_LANGUAGE || 'latam',

  // Scraping
  TARGET_ITEMS: parseInt(process.env.TARGET_ITEMS) || 5000,
  ITEMS_PER_PAGE: parseInt(process.env.ITEMS_PER_PAGE) || 100,
  REQUEST_DELAY_MS: parseInt(process.env.REQUEST_DELAY_MS) || 1500,
  MAX_RETRIES: parseInt(process.env.MAX_RETRIES) || 3,

  // Workers
  WORKERS_COUNT: parseInt(process.env.WORKERS_COUNT) || 10,

  // Output
  OUTPUT_FILE: process.env.OUTPUT_FILE || 'data/items.json',

  // Headers for requests
  HEADERS: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/javascript, */*; q=0.01',
    'Accept-Language': 'en-US,en;q=0.9',
    'Referer': 'https://steamcommunity.com/market/',
    'X-Requested-With': 'XMLHttpRequest',
  },
};

export default CONFIG;
