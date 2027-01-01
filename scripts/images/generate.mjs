/**
 * Makes the master pictures described in prompts.json with a local image model.
 *
 * 1. Get stable-diffusion.cpp (https://github.com/leejet/stable-diffusion.cpp/releases) and the
 *    Z-Image-Turbo GGUF, Qwen3-4B GGUF and ae.safetensors files
 *    (see docs/models/z_image.md in that repository).
 * 2. Start the server, for example:
 *      sd-server --diffusion-model z_image_turbo-Q6_K.gguf --llm qwen3-4b-Q4_K_M.gguf \
 *                --vae ae.safetensors --offload-to-cpu
 * 3. node scripts/images/generate.mjs [name …]     (all missing masters when no names are given)
 *
 * Masters are PNGs in MASTERS (default scripts/images/.masters, not committed).
 */
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const masters = process.env.MASTERS ?? path.join(here, '.masters');
const server = process.env.SD_SERVER ?? 'http://127.0.0.1:8368';
const { style, productStyle, images } = JSON.parse(fs.readFileSync(path.join(here, 'prompts.json'), 'utf8'));

const asked = process.argv.slice(2);
const names = asked.length ? asked : Object.keys(images).filter((n) => !fs.existsSync(path.join(masters, `${n}.png`)));
fs.mkdirSync(masters, { recursive: true });

for (const [i, name] of names.entries()) {
	const job = images[name];
	if (!job) throw new Error(`no picture called ${name} in prompts.json`);
	const [width, height] = job.size;
	const started = Date.now();
	const res = await fetch(`${server}/sdapi/v1/txt2img`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			prompt: `${job.prompt} ${job.style === 'product' ? productStyle : style}`,
			width,
			height,
			seed: job.seed,
			steps: 8,
			cfg_scale: 1,
			sampler_name: 'euler',
		}),
		signal: AbortSignal.timeout(900_000),
	});
	if (!res.ok) throw new Error(`${name}: ${res.status} ${(await res.text()).slice(0, 300)}`);
	const { images: out } = await res.json();
	fs.writeFileSync(path.join(masters, `${name}.png`), Buffer.from(out[0], 'base64'));
	console.log(`${i + 1}/${names.length} ${name} ${((Date.now() - started) / 1000).toFixed(1)}s`);
}
