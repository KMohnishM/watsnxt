import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import { serve } from '@hono/node-server';
import { app } from './app.js';

const port = Number(process.env.API_PORT || 3001);
console.log(`[watsnxt-api] listening on http://localhost:${port}`);
serve({ fetch: app.fetch, port });
