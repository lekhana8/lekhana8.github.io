import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

// Prefer a Chrome that is already installed; otherwise Playwright's own copy.
export const chromePath = () =>
  [process.env.CHROME_PATH, '/usr/bin/google-chrome'].find((p) => p && existsSync(p)) ?? chromium.executablePath();

export const launch = () => chromium.launch({ executablePath: chromePath() });
