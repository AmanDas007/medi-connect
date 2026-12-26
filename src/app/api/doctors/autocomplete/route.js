import { NextResponse } from "next/server";

import { ElasticsearchError } from "@/lib/elasticsearch";
import { autocompleteDoctors } from "@/lib/doctorSearchIndex";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").toString().trim();
    const limit = Math.min(12, Math.max(1, Number(searchParams.get("limit") || 8)));

    const result = await autocompleteDoctors(q, { limit });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Doctor autocomplete error:", error);

    if (error instanceof ElasticsearchError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
          suggestions: [],
        },
        { status: error.status >= 400 && error.status < 600 ? error.status : 502 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while fetching suggestions.",
        suggestions: [],
      },
      { status: 500 }
    );
  }
}
