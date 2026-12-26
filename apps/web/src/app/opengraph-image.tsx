import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { loadProfile } from "@/features/profile/data";
import { COVER_SIZE, LinkCover } from "@/features/profile/link-cover";

export const alt = "The owner's name beside their signature";
export const size = COVER_SIZE;
export const contentType = "image/png";

const font = (weight: 500 | 800) =>
  readFile(path.join(process.cwd(), `src/assets/figtree-${String(weight)}.ttf`));

export default async function OpenGraphImage() {
  await connection();
  const [profile, medium, bold] = await Promise.all([loadProfile(), font(500), font(800)]);
  const owner = profile.ok ? profile.value : null;
  return new ImageResponse(
    <LinkCover name={owner?.display_name ?? "Portfolio"} headline={owner?.headline ?? ""} />,
    {
      ...size,
      fonts: [
        { name: "Figtree", data: medium, weight: 500 },
        { name: "Figtree", data: bold, weight: 800 },
      ],
      headers: {
        // A changed name shows within a day. A failed read must not stay.
        "cache-control": owner ? "public, max-age=3600, s-maxage=86400" : "no-store",
      },
    },
  );
}
