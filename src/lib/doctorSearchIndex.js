import { esRequest, getElasticsearchConfig } from "./elasticsearch.js";
import { buildDoctorSearchDocument } from "./specializationSymptoms.js";

export const VALID_SEARCH_MODES = ["hybrid", "keyword", "fuzzy", "semantic"];

export function buildDoctorIndexMapping(inferenceId) {
  return {
    settings: {
      analysis: {
        analyzer: {
          medical_text: {
            type: "standard",
          },
        },
      },
    },
    mappings: {
      properties: {
        doctorId: { type: "keyword" },
        name: {
          type: "text",
          analyzer: "medical_text",
          fields: {
            keyword: { type: "keyword", ignore_above: 256 },
            autocomplete: { type: "search_as_you_type" },
          },
        },
        specialization: {
          type: "text",
          analyzer: "medical_text",
          fields: {
            keyword: { type: "keyword", ignore_above: 256 },
            autocomplete: { type: "search_as_you_type" },
          },
        },
        clinicName: {
          type: "text",
          analyzer: "medical_text",
          fields: {
            keyword: { type: "keyword", ignore_above: 256 },
            autocomplete: { type: "search_as_you_type" },
          },
        },
        clinicCity: {
          type: "text",
          analyzer: "medical_text",
          fields: {
            keyword: { type: "keyword", ignore_above: 256 },
            autocomplete: { type: "search_as_you_type" },
          },
        },
        clinicState: {
          type: "text",
          analyzer: "medical_text",
          fields: {
            keyword: { type: "keyword", ignore_above: 256 },
            autocomplete: { type: "search_as_you_type" },
          },
        },
        clinicAddress: {
          type: "text",
          analyzer: "medical_text",
        },
        clinicPincode: {
          type: "keyword",
        },
        consultationFee: {
          type: "double",
        },
        rating: {
          type: "float",
        },
        totalFeedbacks: {
          type: "integer",
        },
        experienceYears: {
          type: "integer",
        },
        profileUrl: {
          type: "keyword",
          index: false,
        },
        isBlocked: {
          type: "boolean",
        },
        description: {
          type: "text",
          analyzer: "medical_text",
        },
        symptoms: {
          type: "text",
          analyzer: "medical_text",
          fields: {
            keyword: { type: "keyword", ignore_above: 256 },
            autocomplete: { type: "search_as_you_type" },
          },
        },
        semanticContent: {
          type: "semantic_text",
          inference_id: inferenceId,
        },
      },
    },
  };
}

export async function doctorIndexExists() {
  const { indexName } = getElasticsearchConfig();
  try {
    await esRequest(`/${encodeURIComponent(indexName)}`, { method: "HEAD" });
    return true;
  } catch (error) {
    if (error.status === 404) {
      return false;
    }
    throw error;
  }
}

export async function ensureDoctorSearchIndex({ recreate = false } = {}) {
  const { indexName, inferenceId } = getElasticsearchConfig();
  const encodedIndex = encodeURIComponent(indexName);

  const exists = await doctorIndexExists();

  if (exists && recreate) {
    await esRequest(`/${encodedIndex}`, { method: "DELETE" });
  } else if (exists) {
    return { indexName, inferenceId, created: false };
  }

  const body = buildDoctorIndexMapping(inferenceId);

  await esRequest(`/${encodedIndex}`, {
    method: "PUT",
    body,
    timeoutMs: 30000,
  });

  return { indexName, inferenceId, created: true };
}

export async function indexDoctorDocument(doctor, { refresh = true } = {}) {
  const { indexName } = getElasticsearchConfig();
  const doc = buildDoctorSearchDocument(doctor);

  if (!doc.doctorId) {
    throw new Error("Doctor document is missing an ID.");
  }

  const query = refresh ? "?refresh=wait_for" : "";

  return esRequest(
    `/${encodeURIComponent(indexName)}/_doc/${encodeURIComponent(
      doc.doctorId
    )}${query}`,
    {
      method: "PUT",
      body: doc,
      timeoutMs: 30000,
    }
  );
}

export async function bulkIndexDoctors(doctors, { refresh = true } = {}) {
  const { indexName } = getElasticsearchConfig();

  if (!Array.isArray(doctors) || doctors.length === 0) {
    return { indexed: 0, errors: [] };
  }

  const lines = [];

  for (const doctor of doctors) {
    const doc = buildDoctorSearchDocument(doctor);
    if (!doc.doctorId) continue;

    lines.push(
      JSON.stringify({
        index: { _index: indexName, _id: doc.doctorId },
      })
    );
    lines.push(JSON.stringify(doc));
  }

  if (lines.length === 0) {
    return { indexed: 0, errors: [] };
  }

  const query = refresh ? "?refresh=wait_for" : "";
  const ndjson = `${lines.join("\n")}\n`;

  const response = await esRequest(`/_bulk${query}`, {
    method: "POST",
    body: ndjson,
    headers: {
      "Content-Type": "application/x-ndjson",
    },
    timeoutMs: 60000,
  });

  const errors = [];

  if (response?.errors && Array.isArray(response.items)) {
    for (const item of response.items) {
      const result = item.index || item.create || item.update;
      if (result?.error) {
        errors.push({
          id: result._id,
          status: result.status,
          error: result.error,
        });
      }
    }
  }

  return {
    indexed: (response?.items?.length || 0) - errors.length,
    errors,
  };
}

export async function deleteDoctorFromSearchIndex(doctorId) {
  const { indexName } = getElasticsearchConfig();

  try {
    await esRequest(
      `/${encodeURIComponent(indexName)}/_doc/${encodeURIComponent(
        String(doctorId)
      )}?refresh=wait_for`,
      { method: "DELETE" }
    );
  } catch (error) {
    if (error.status !== 404) {
      throw error;
    }
  }
}

function buildFilterClauses({
  minFee,
  maxFee,
  minRating,
  maxRating,
  specialization,
  city,
  state,
} = {}) {
  const filters = [{ term: { isBlocked: false } }];

  const feeRange = {};
  if (minFee !== null && minFee !== undefined && !Number.isNaN(minFee)) {
    feeRange.gte = minFee;
  }
  if (maxFee !== null && maxFee !== undefined && !Number.isNaN(maxFee)) {
    feeRange.lte = maxFee;
  }
  if (Object.keys(feeRange).length > 0) {
    filters.push({ range: { consultationFee: feeRange } });
  }

  const ratingRange = {};
  if (minRating !== null && minRating !== undefined && !Number.isNaN(minRating)) {
    ratingRange.gte = minRating;
  }
  if (maxRating !== null && maxRating !== undefined && !Number.isNaN(maxRating)) {
    ratingRange.lte = maxRating;
  }
  if (Object.keys(ratingRange).length > 0) {
    filters.push({ range: { rating: ratingRange } });
  }

  if (specialization) {
    filters.push({ term: { "specialization.keyword": specialization } });
  }

  if (city) {
    filters.push({ term: { "clinicCity.keyword": city } });
  }

  if (state) {
    filters.push({ term: { "clinicState.keyword": state } });
  }

  return filters;
}

const KEYWORD_FIELDS = [
  "name^4",
  "specialization^4",
  "symptoms^3.5",
  "clinicName^2.5",
  "clinicCity^2.5",
  "clinicState^2",
  "description^1.5",
  "clinicAddress^1",
  "clinicPincode^1.5",
];

const FUZZY_FIELDS = [
  "name^4",
  "specialization^4",
  "symptoms^3.5",
  "clinicName^2.5",
  "clinicCity^2.5",
  "clinicState^2",
  "description^1.5",
  "clinicAddress^1",
];

function buildKeywordQuery(q) {
  return {
    bool: {
      should: [
        {
          multi_match: {
            query: q,
            fields: KEYWORD_FIELDS,
            type: "best_fields",
            operator: "or",
            boost: 2,
          },
        },
        {
          multi_match: {
            query: q,
            fields: [
              "name^4",
              "specialization^4",
              "symptoms^3",
              "clinicName^2.5",
              "clinicCity^2.5",
              "clinicState^2",
            ],
            type: "phrase",
            boost: 3,
          },
        },
      ],
      minimum_should_match: 1,
    },
  };
}

function buildFuzzyQuery(q) {
  return {
    bool: {
      should: [
        {
          multi_match: {
            query: q,
            fields: KEYWORD_FIELDS,
            type: "best_fields",
            operator: "or",
            boost: 3,
          },
        },
        {
          multi_match: {
            query: q,
            fields: FUZZY_FIELDS,
            type: "most_fields",
            fuzziness: "AUTO",
            prefix_length: 1,
            fuzzy_transpositions: true,
            max_expansions: 50,
            boost: 1.5,
          },
        },
      ],
      minimum_should_match: 1,
    },
  };
}

function buildSemanticQuery(q) {
  return {
    semantic: {
      field: "semanticContent",
      query: q,
    },
  };
}

function buildHighlightConfig() {
  return {
    fields: {
      name: {},
      specialization: {},
      symptoms: {},
      clinicName: {},
      clinicCity: {},
      clinicState: {},
      description: {},
    },
    pre_tags: ["<mark>"],
    post_tags: ["</mark>"],
  };
}

function formatDoctorHit(hit) {
  const src = hit._source || {};

  return {
    _id: src.doctorId || hit._id,
    name: src.name || "",
    profileUrl: src.profileUrl || null,
    specialization: src.specialization || "",
    experienceYears: src.experienceYears ?? 0,
    clinic: {
      name: src.clinicName || "",
      address: src.clinicAddress || "",
      city: src.clinicCity || "",
      state: src.clinicState || "",
      pincode: src.clinicPincode || "",
    },
    consultationFee: src.consultationFee ?? 0,
    averageRating: src.rating ?? 0,
    totalFeedbacks: src.totalFeedbacks ?? 0,
    isBlocked: Boolean(src.isBlocked),
    description: src.description || "",
    symptoms: Array.isArray(src.symptoms) ? src.symptoms : [],
    score: typeof hit._score === "number" ? Number(hit._score.toFixed(4)) : null,
    highlights: hit.highlight || {},
  };
}

function findMatchedSymptoms(symptoms, queryText) {
  if (!queryText || !Array.isArray(symptoms)) return [];
  const tokens = queryText
    .toLowerCase()
    .split(/\s+/)
    .filter(token => token.length >= 3);

  if (tokens.length === 0) return [];

  return symptoms
    .filter(symptom => {
      const lower = symptom.toLowerCase();
      return tokens.some(token => lower.includes(token));
    })
    .slice(0, 3);
}

const DEFAULT_SOURCE_FIELDS = [
  "doctorId",
  "name",
  "profileUrl",
  "specialization",
  "experienceYears",
  "clinicName",
  "clinicAddress",
  "clinicCity",
  "clinicState",
  "clinicPincode",
  "consultationFee",
  "rating",
  "totalFeedbacks",
  "isBlocked",
  "description",
  "symptoms",
];

export async function searchDoctors({
  q = "",
  mode = "hybrid",
  minFee = null,
  maxFee = null,
  minRating = null,
  maxRating = null,
  specialization = "",
  city = "",
  state = "",
  page = 1,
  limit = 9,
} = {}) {
  const { indexName, inferenceId } = getElasticsearchConfig();
  const cleanQuery = (q || "").toString().trim();
  const safeMode = VALID_SEARCH_MODES.includes(mode) ? mode : "hybrid";
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(30, Math.max(1, Number(limit) || 9));
  const skip = (safePage - 1) * safeLimit;

  const filters = buildFilterClauses({
    minFee,
    maxFee,
    minRating,
    maxRating,
    specialization,
    city,
    state,
  });

  let searchBody;

  if (!cleanQuery) {
    searchBody = {
      from: skip,
      size: safeLimit,
      track_total_hits: true,
      _source: DEFAULT_SOURCE_FIELDS,
      query: {
        bool: {
          filter: filters,
        },
      },
      sort: [
        { rating: { order: "desc" } },
        { totalFeedbacks: { order: "desc" } },
        { experienceYears: { order: "desc" } },
        { "name.keyword": { order: "asc" } },
      ],
    };
  } else if (safeMode === "keyword") {
    searchBody = {
      from: skip,
      size: safeLimit,
      track_total_hits: true,
      _source: DEFAULT_SOURCE_FIELDS,
      query: {
        bool: {
          must: [buildKeywordQuery(cleanQuery)],
          filter: filters,
        },
      },
      highlight: buildHighlightConfig(),
    };
  } else if (safeMode === "fuzzy") {
    searchBody = {
      from: skip,
      size: safeLimit,
      track_total_hits: true,
      _source: DEFAULT_SOURCE_FIELDS,
      query: {
        bool: {
          must: [buildFuzzyQuery(cleanQuery)],
          filter: filters,
        },
      },
      highlight: buildHighlightConfig(),
    };
  } else if (safeMode === "semantic") {
    searchBody = {
      from: skip,
      size: safeLimit,
      track_total_hits: true,
      _source: DEFAULT_SOURCE_FIELDS,
      query: {
        bool: {
          must: [buildSemanticQuery(cleanQuery)],
          filter: filters,
        },
      },
    };
  } else {
    // Hybrid search via Elasticsearch 9 Retriever API with Reciprocal Rank Fusion (RRF)
    searchBody = {
      from: skip,
      size: safeLimit,
      track_total_hits: true,
      _source: DEFAULT_SOURCE_FIELDS,
      retriever: {
        rrf: {
          retrievers: [
            {
              standard: {
                query: {
                  bool: {
                    must: [buildFuzzyQuery(cleanQuery)],
                    filter: filters,
                  },
                },
              },
            },
            {
              standard: {
                query: {
                  bool: {
                    must: [buildSemanticQuery(cleanQuery)],
                    filter: filters,
                  },
                },
              },
            },
          ],
          rank_window_size: Math.max(100, skip + safeLimit),
          rank_constant: 60,
        },
      },
      highlight: buildHighlightConfig(),
    };
  }

  const response = await esRequest(
    `/${encodeURIComponent(indexName)}/_search`,
    {
      method: "POST",
      body: searchBody,
      timeoutMs: 20000,
    }
  );

  const hits = response?.hits?.hits || [];
  const totalDoctors =
    typeof response?.hits?.total === "number"
      ? response.hits.total
      : response?.hits?.total?.value || 0;
  const totalPages = Math.ceil(totalDoctors / safeLimit);

  const doctors = hits.map(hit => {
    const formatted = formatDoctorHit(hit);
    return {
      ...formatted,
      matchedSymptoms: findMatchedSymptoms(formatted.symptoms, cleanQuery),
    };
  });

  return {
    success: true,
    source: "elasticsearch",
    indexName,
    inferenceId,
    mode: cleanQuery ? safeMode : "filter",
    query: cleanQuery,
    tookMs: response?.took ?? null,
    doctors,
    pagination: {
      page: safePage,
      limit: safeLimit,
      totalDoctors,
      totalPages,
      hasPrevPage: safePage > 1,
      hasNextPage: safePage < totalPages,
    },
  };
}

function scoreSubstringMatch(value, lowerQuery) {
  const lower = value.toLowerCase();
  if (lower === lowerQuery) return 100;
  if (lower.startsWith(lowerQuery)) return 90;

  const words = lower.split(/[\s,.-]+/);
  if (words.some(word => word.startsWith(lowerQuery))) return 75;

  const tokens = lowerQuery.split(/\s+/).filter(Boolean);
  const matchedWordStarts = tokens.filter(token =>
    words.some(word => word.startsWith(token))
  ).length;
  if (matchedWordStarts > 0) return 55 + matchedWordStarts * 5;

  if (lower.includes(lowerQuery)) return 45;
  return 20;
}

export async function autocompleteDoctors(rawQuery, { limit = 8 } = {}) {
  const { indexName } = getElasticsearchConfig();
  const q = (rawQuery || "").toString().trim();

  if (!q) {
    return {
      success: true,
      source: "elasticsearch",
      query: "",
      suggestions: [],
    };
  }

  const body = {
    size: 12,
    _source: [
      "doctorId",
      "name",
      "specialization",
      "clinicName",
      "clinicCity",
      "clinicState",
      "symptoms",
      "consultationFee",
      "rating",
    ],
    query: {
      bool: {
        filter: [{ term: { isBlocked: false } }],
        should: [
          {
            multi_match: {
              query: q,
              type: "bool_prefix",
              fields: [
                "name.autocomplete^5",
                "name.autocomplete._2gram^4",
                "name.autocomplete._3gram^3",
                "specialization.autocomplete^4.5",
                "specialization.autocomplete._2gram^3.5",
                "symptoms.autocomplete^4",
                "symptoms.autocomplete._2gram^3",
                "clinicName.autocomplete^3",
                "clinicCity.autocomplete^3.5",
                "clinicState.autocomplete^2.5",
              ],
              boost: 3,
            },
          },
          {
            multi_match: {
              query: q,
              fuzziness: "AUTO",
              prefix_length: 1,
              fuzzy_transpositions: true,
              fields: [
                "name^4",
                "specialization^3.5",
                "symptoms^3",
                "clinicName^2.5",
                "clinicCity^2.5",
                "clinicState^2",
              ],
              boost: 1,
            },
          },
        ],
        minimum_should_match: 1,
      },
    },
  };

  const response = await esRequest(
    `/${encodeURIComponent(indexName)}/_search`,
    {
      method: "POST",
      body,
      timeoutMs: 8000,
    }
  );

  const hits = response?.hits?.hits || [];
  const lowerQuery = q.toLowerCase();
  const seen = new Set();
  const suggestions = [];

  const addSuggestion = item => {
    const key = `${item.type}:${item.value.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    suggestions.push(item);
  };

  for (const hit of hits) {
    const src = hit._source || {};
    const baseScore = typeof hit._score === "number" ? hit._score : 0;

    if (src.name) {
      addSuggestion({
        type: "doctor",
        label: src.name,
        value: src.name,
        sublabel: [src.specialization, src.clinicCity].filter(Boolean).join(" • "),
        doctorId: src.doctorId || hit._id,
        rank: baseScore + scoreSubstringMatch(src.name, lowerQuery),
      });
    }

    if (src.specialization) {
      const sScore = scoreSubstringMatch(src.specialization, lowerQuery);
      if (sScore >= 40) {
        addSuggestion({
          type: "specialization",
          label: src.specialization,
          value: src.specialization,
          sublabel: "Specialization",
          rank: baseScore + sScore + 5,
        });
      }
    }

    if (src.clinicName) {
      const sScore = scoreSubstringMatch(src.clinicName, lowerQuery);
      if (sScore >= 40) {
        addSuggestion({
          type: "clinic",
          label: src.clinicName,
          value: src.clinicName,
          sublabel: [src.clinicCity, src.clinicState].filter(Boolean).join(", ") || "Clinic",
          rank: baseScore + sScore,
        });
      }
    }

    if (src.clinicCity) {
      const sScore = scoreSubstringMatch(src.clinicCity, lowerQuery);
      if (sScore >= 40) {
        addSuggestion({
          type: "city",
          label: src.clinicCity,
          value: src.clinicCity,
          sublabel: src.clinicState ? `City in ${src.clinicState}` : "City",
          rank: baseScore + sScore + 2,
        });
      }
    }

    if (src.clinicState) {
      const sScore = scoreSubstringMatch(src.clinicState, lowerQuery);
      if (sScore >= 40) {
        addSuggestion({
          type: "state",
          label: src.clinicState,
          value: src.clinicState,
          sublabel: "State",
          rank: baseScore + sScore,
        });
      }
    }

    if (Array.isArray(src.symptoms)) {
      for (const symptom of src.symptoms) {
        const sScore = scoreSubstringMatch(symptom, lowerQuery);
        if (sScore >= 40) {
          addSuggestion({
            type: "symptom",
            label: symptom,
            value: symptom,
            sublabel: `Symptom • ${src.specialization || "Doctor"}`,
            rank: baseScore + sScore + 3,
          });
        }
      }
    }
  }

  suggestions.sort((a, b) => b.rank - a.rank);

  const safeLimit = Math.min(12, Math.max(1, Number(limit) || 8));

  return {
    success: true,
    source: "elasticsearch",
    query: q,
    tookMs: response?.took ?? null,
    suggestions: suggestions.slice(0, safeLimit).map(({ rank, ...rest }) => rest),
  };
}
