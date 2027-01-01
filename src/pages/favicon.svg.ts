import type { APIRoute } from 'astro';
import { readColors } from '../../integrations/drawings.mjs';
import { siteIcons } from '../../integrations/icons.mjs';
import colors from '../styles/colors.css?raw';

export const GET: APIRoute = () => new Response(siteIcons(readColors(colors)).normal, { headers: { 'content-type': 'image/svg+xml' } });
