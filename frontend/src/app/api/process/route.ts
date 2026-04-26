import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const imageFile = formData.get("image") as File;
    const maskFile = formData.get("mask") as File;

    if (!imageFile || !maskFile) {
      return NextResponse.json({ error: "Image and mask are required" }, { status: 400 });
    }

    const imageBuffer = Buffer.from(await imageFile.arrayBuffer());
    const maskBuffer = Buffer.from(await maskFile.arrayBuffer());

    // ─── Try Python backend first ───────────────────────────────────
    try {
      const pyForm = new FormData();
      pyForm.append("image", new Blob([imageBuffer], { type: "image/png" }), "image.png");
      pyForm.append("mask", new Blob([maskBuffer], { type: "image/png" }), "mask.png");

      const pythonResponse = await fetch("http://localhost:8000/remove", {
        method: "POST",
        body: pyForm,
        signal: AbortSignal.timeout(30_000),
      });

      if (pythonResponse.ok) {
        const processed = await pythonResponse.arrayBuffer();
        return new NextResponse(processed, {
          headers: { "Content-Type": "image/png" },
        });
      }
    } catch {
      console.log("[API] Python backend unavailable — using local fallback.");
    }

    // ─── Local Fallback: Sharp-based blur inpainting ─────────────────
    // 1. Load original image + get dimensions
    const srcImage = sharp(imageBuffer);
    const { width = 800, height = 600 } = await srcImage.metadata();

    // 2. Resize mask to match the source image dimensions; output as greyscale
    const greyMask = await sharp(maskBuffer)
      .resize(width, height, { fit: "fill" })
      .greyscale()
      .toBuffer();

    // 3. Create a very blurred copy of the image (simulates content fill)
    const blurred = await sharp(imageBuffer)
      .resize(width, height, { fit: "fill" })
      .blur(25)
      .toBuffer();

    // 4. Expand mask for compositing (white areas = watermark region)
    //    We composite the blurred image on top of the original,
    //    then use the mask as the alpha channel of the blurred layer.
    const blurredWithAlpha = await sharp(blurred)
      .ensureAlpha()
      .composite([
        {
          // Replace alpha channel: white mask pixel → opaque, black → transparent
          input: greyMask,
          blend: "dest-in",
        },
      ])
      .toBuffer();

    // 5. Composite blurred layer onto the original
    const finalBuffer = await sharp(imageBuffer)
      .resize(width, height, { fit: "fill" })
      .composite([
        {
          input: blurredWithAlpha,
          blend: "over",
        },
      ])
      .png()
      .toBuffer();

    return new NextResponse(new Uint8Array(finalBuffer), {
      headers: { "Content-Type": "image/png" },
    });
  } catch (error) {
    console.error("[API] Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
