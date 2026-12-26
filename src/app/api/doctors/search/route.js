import { NextResponse } from "next/server";

import { ElasticsearchError } from "@/lib/elasticsearch";
import { searchDoctors, VALID_SEARCH_MODES } from "@/lib/doctorSearchIndex";

function parseOptionalNumber(rawValue, { min, max } = {}) {
  if (rawValue === null || rawValue === undefined || rawValue.trim() === "") {
    return null;
  }

  const parsed = Number(rawValue);

  if (Number.isNaN(parsed)) {
    return NaN;
  }

  if (min !== undefined && parsed < min) {
    return NaN;
  }

  if (max !== undefined && parsed > max) {
    return NaN;
  }

  return parsed;
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);

    const q = (
      searchParams.get("q") ??
      searchParams.get("search") ??
      ""
    )
      .toString()
      .trim();

    const rawMode = (searchParams.get("mode") || "hybrid")
      .toString()
      .toLowerCase()
      .trim();

    if (!VALID_SEARCH_MODES.includes(rawMode)) {
      return NextResponse.json(
        {
          success: false,
          message: `Invalid search mode. Use one of: ${VALID_SEARCH_MODES.join(
            ", "
          )}.`,
        },
        { status: 400 }
      );
    }

    const minFee = parseOptionalNumber(searchParams.get("minFee"), { min: 0 });
    const maxFee = parseOptionalNumber(searchParams.get("maxFee"), { min: 0 });
    const minRating = parseOptionalNumber(searchParams.get("minRating"), {
      min: 0,
      max: 5,
    });
    const maxRating = parseOptionalNumber(searchParams.get("maxRating"), {
      min: 0,
      max: 5,
    });

    if (
      Number.isNaN(minFee) ||
      Number.isNaN(maxFee) ||
      Number.isNaN(minRating) ||
      Number.isNaN(maxRating)
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid fee or rating filter values. Fee must be >= 0 and rating must be between 0 and 5.",
        },
        { status: 400 }
      );
    }

    if (minFee !== null && maxFee !== null && minFee > maxFee) {
      return NextResponse.json(
        {
          success: false,
          message: "Minimum consultation fee cannot be greater than maximum fee.",
        },
        { status: 400 }
      );
    }

    if (minRating !== null && maxRating !== null && minRating > maxRating) {
      return NextResponse.json(
        {
          success: false,
          message: "Minimum rating cannot be greater than maximum rating.",
        },
        { status: 400 }
      );
    }

    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(
      30,
      Math.max(1, Number(searchParams.get("limit") || 9))
    );

    const specialization =
      searchParams.get("specialization")?.toString().trim() || "";
    const city = searchParams.get("city")?.toString().trim() || "";
    const state = searchParams.get("state")?.toString().trim() || "";

    const result = await searchDoctors({
      q,
      mode: rawMode,
      minFee,
      maxFee,
      minRating,
      maxRating,
      specialization,
      city,
      state,
      page,
      limit,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Doctor search error:", error);

    if (error instanceof ElasticsearchError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: error.status >= 400 && error.status < 600 ? error.status : 502 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Something went wrong while searching doctors." },
      { status: 500 }
    );
  }
}
