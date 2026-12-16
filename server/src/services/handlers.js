import { fetchAllNews } from './newsService.js';
import { rollupAll } from './rollupService.js';
export const handlers = {
 news_fetch: () => fetchAllNews(),
 rollup: () => rollupAll(),
};