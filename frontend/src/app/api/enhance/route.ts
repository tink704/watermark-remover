import { NextResponse } from "next/server";
import sharp from "sharp";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const imageFile = formData.get("image") as File;
    const mode = formData.get("mode") as string || "lighting";

    if (!imageFile) {
      return NextResponse.json({ error: "Missing image" }, { status: 400 });
    }

    // 1. Try Python Backend First (Highest Quality + AI)
    try {
      const backendFormData = new FormData();
      backendFormData.append("image", imageFile);
      backendFormData.append("mode", mode);

      const response = await fetch(`${BACKEND_URL}/enhance`, {
        method: "POST",
        body: backendFormData,
      });

      if (response.ok) {
        const arrayBuffer = await response.arrayBuffer();
        return new NextResponse(arrayBuffer, {
          headers: {
            "Content-Type": "image/png",
            "X-Enhance-Method": "python-backend",
          },
        });
      }
      
      console.warn(`Python backend returned status ${response.status}. Falling back to Sharp.`);
    } catch (backendError) {
      console.warn("Python backend unreachable. Falling back to local Sharp processing.", backendError);
    }

    // 2. Fallback: Local Sharp Processing (Basic enhancements)
    const arrayBuffer = await imageFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let sharpInstance = sharp(buffer);

    if (mode === "natural") {
      // Basic normalisation and sharpen
      sharpInstance = sharpInstance.normalize().sharpen({ sigma: 1.2 });
    } else if (mode === "upscale_ai") {
      // Basic resize for fallback
      const metadata = await sharpInstance.metadata();
      if (metadata.width && metadata.height) {
        sharpInstance = sharpInstance.resize(metadata.width * 2, metadata.height * 2, {
          kernel: 'cubic'
        }).sharpen({ sigma: 1.0 });
      }
    }

    const processedBuffer = await sharpInstance.png().toBuffer();

    return new NextResponse(processedBuffer as any, {
      headers: {
        "Content-Type": "image/png",
        "X-Enhance-Method": "sharp-fallback",
      },
    });

  } catch (error) {
    console.error("Enhancement error:", error);
    return NextResponse.json(
      { error: "Internal server error during enhancement" },
      { status: 500 }
    );
  }
}
