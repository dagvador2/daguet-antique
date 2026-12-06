import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { STRAPI_CACHE_TAG } from "@/lib/strapi";

// Called by the Strapi "Frontend Revalidation" webhook on every content change.
export async function POST(request: Request) {
  const secret = request.headers.get("x-revalidation-secret");

  if (!process.env.REVALIDATION_SECRET || secret !== process.env.REVALIDATION_SECRET) {
    return NextResponse.json({ error: "Invalid secret" }, { status: 401 });
  }

  try {
    // Expire all Strapi data right away (the editor expects to see the change
    // on the next page load), then every page built from it, FR and EN.
    revalidateTag(STRAPI_CACHE_TAG, { expire: 0 });
    revalidatePath("/", "layout");

    return NextResponse.json({ revalidated: true, now: Date.now() });
  } catch {
    return NextResponse.json(
      { error: "Revalidation failed" },
      { status: 500 }
    );
  }
}
