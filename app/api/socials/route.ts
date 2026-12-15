import { getSocialsEnv, readLiveSocials } from '@/lib/cloudflare-access';

export const dynamic = 'force-dynamic';

export async function GET() {
  const env = getSocialsEnv();
  const { socials, source } = await readLiveSocials(env);

  return Response.json(socials, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
      'X-Socials-Source': source,
    },
  });
}
