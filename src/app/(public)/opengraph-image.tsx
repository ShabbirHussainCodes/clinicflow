import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";
import sharp from "sharp";

import { getCatalog } from "@/lib/data/catalog";
import { clinicPhoto } from "@/lib/public-images";
import { localityOf } from "@/lib/site-text";

/**
 * The picture a link shows when it is shared (WhatsApp, Facebook, Google): the clinic's name, place
 * and its hero photograph on the brand colour. Built from the clinic's own data and photo.
 */
export const alt = "The clinic's name and photograph";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

async function heroDataUrl(): Promise<string | null> {
  const photo = clinicPhoto("hero");
  if (!photo) return null;
  try {
    const jpeg = await sharp(await readFile(path.join(process.cwd(), "public", photo)))
      .resize(560, 630, { fit: "cover", position: "centre" })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image() {
  const { clinic } = await getCatalog();
  const photo = await heroDataUrl();
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#102a43" }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          flex: 1,
          padding: "0 64px",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, color: "#9fe3d9" }}>
          {`${localityOf(clinic)}, ${clinic.city}`.toUpperCase()}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 76,
            fontWeight: 700,
            lineHeight: 1.08,
            marginTop: 24,
          }}
        >
          {clinic.name}
        </div>
        {clinic.tagline ? (
          <div style={{ display: "flex", fontSize: 34, color: "#d7e0ea", marginTop: 24 }}>
            {clinic.tagline}
          </div>
        ) : null}
        <div
          style={{
            display: "flex",
            marginTop: 44,
            fontSize: 30,
            fontWeight: 700,
            color: "#ffffff",
            background: "#0b746c",
            padding: "16px 32px",
            borderRadius: 12,
            alignSelf: "flex-start",
          }}
        >
          Book an appointment
        </div>
      </div>
      {photo ? (
        <img src={photo} width={560} height={630} alt="" style={{ objectFit: "cover" }} />
      ) : null}
    </div>,
    size,
  );
}
