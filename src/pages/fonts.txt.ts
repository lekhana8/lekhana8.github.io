// The licenses of the fonts this site serves.
import type { APIRoute } from 'astro';
import gabarito from '@fontsource/gabarito/LICENSE?raw';
import literata from '@fontsource/literata/LICENSE?raw';
import nanum from '@fontsource/nanum-pen-script/LICENSE?raw';

export const GET: APIRoute = () => new Response([['Gabarito', gabarito], ['Literata', literata], ['Nanum Pen Script', nanum]].map(([name, text]) => `${name}\n\n${text.trim()}\n`).join('\n\n'), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
