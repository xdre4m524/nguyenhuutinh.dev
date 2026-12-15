import tailwindcss from '@tailwindcss/postcss';
import vinext from 'vinext';
import { defineConfig } from 'vite';

const SOCIALS_KV_NAMESPACE_ID = 'cf6c5777301a4bae9a1590035bf96d68';
const CF_ACCESS_TEAM_DOMAIN = 'rough-art-ac2d.cloudflareaccess.com';
const CF_ACCESS_AUD =
  '0ddfbe26d821c52392e155bf4599c901670d20c95edd0d30ef758e65489c454a';

const localBindingConfig = {
  main: 'vinext/server/fetch-handler',
  compatibility_flags: ['nodejs_compat'],
  workers_dev: false,
  preview_urls: false,
  kv_namespaces: [
    {
      binding: 'SOCIALS_KV',
      id: SOCIALS_KV_NAMESPACE_ID,
    },
  ],
  vars: {
    CF_ACCESS_TEAM_DOMAIN,
    CF_ACCESS_AUD,
  },
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= 'false';
  process.env.WRANGLER_LOG_PATH ??= '.wrangler/logs';
  process.env.MINIFLARE_REGISTRY_PATH ??= '.wrangler/registry';

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import('@cloudflare/vite-plugin');

  return {
    css: { postcss: { plugins: [tailwindcss()] } },
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: 'vendor-three',
                    test: /node_modules[\\/]three[\\/]/,
                  },
                  {
                    name: 'vendor-gsap',
                    test: /node_modules[\\/]gsap[\\/]/,
                  },
                ],
              },
            },
          },
        },
      },
    },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
    plugins: [
      vinext(),
      cloudflare({
        viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] },
        config: localBindingConfig,
      }),
    ],
  };
});
