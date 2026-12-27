// Chromium with software WebGL. CHROMIUM=/path uses another build; a preinstalled one is found by itself.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const found = [process.env.CHROMIUM, '/opt/pw-browsers/chromium'].find((f) => f && existsSync(f));
export const launch = () => chromium.launch({ executablePath: found, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--allow-file-access-from-files'] });
