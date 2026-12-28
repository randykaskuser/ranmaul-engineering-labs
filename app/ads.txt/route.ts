import { ADSENSE_PUBLISHER_ID } from "@/lib/site";

// Static export: written to out/ads.txt at build time.
export const dynamic = "force-static";

// f08c47fec0942fa0 is Google's certification authority ID, the same for every publisher.
export function GET() {
  return new Response(`google.com, ${ADSENSE_PUBLISHER_ID}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
