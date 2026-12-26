const DEFAULT_INDEX_NAME = "doctors-search";
const DEFAULT_INFERENCE_ID = ".jina-embeddings-v5-text-nano";
const DEFAULT_TIMEOUT_MS = 15000;

export function getElasticsearchConfig() {
  const rawUrl = process.env.ELASTICSEARCH_URL?.trim() || "";
  const apiKey = process.env.ELASTICSEARCH_API_KEY?.trim() || "";
  const indexName =
    process.env.ELASTICSEARCH_DOCTORS_INDEX?.trim() || DEFAULT_INDEX_NAME;
  const inferenceId =
    process.env.ELASTICSEARCH_INFERENCE_ID?.trim() || DEFAULT_INFERENCE_ID;

  return {
    url: rawUrl.replace(/\/+$/, ""),
    apiKey,
    indexName,
    inferenceId,
    isConfigured: Boolean(rawUrl && apiKey),
  };
}

export class ElasticsearchError extends Error {
  constructor(message, { status = 500, body = null } = {}) {
    super(message);
    this.name = "ElasticsearchError";
    this.status = status;
    this.body = body;
  }
}

export async function esRequest(
  path,
  { method = "GET", body, timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = {}
) {
  const config = getElasticsearchConfig();

  if (!config.isConfigured) {
    throw new ElasticsearchError(
      "Elasticsearch is not configured. Please set ELASTICSEARCH_URL and ELASTICSEARCH_API_KEY in .env.local.",
      { status: 503 }
    );
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${config.url}${normalizedPath}`, {
      method,
      headers: {
        Authorization: `ApiKey ${config.apiKey}`,
        "Content-Type": "application/json",
        ...headers,
      },
      body:
        body === undefined
          ? undefined
          : typeof body === "string"
          ? body
          : JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });

    const rawText = await response.text();
    let data = null;

    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = rawText;
      }
    }

    if (!response.ok) {
      const reason =
        data?.error?.root_cause?.[0]?.reason ||
        data?.error?.reason ||
        data?.message ||
        `Elasticsearch request failed with status ${response.status}`;

      throw new ElasticsearchError(reason, {
        status: response.status,
        body: data,
      });
    }

    return data;
  } catch (error) {
    if (error instanceof ElasticsearchError) {
      throw error;
    }

    if (error?.name === "AbortError") {
      throw new ElasticsearchError("Elasticsearch request timed out.", {
        status: 504,
      });
    }

    throw new ElasticsearchError(
      error?.message || "Failed to reach Elasticsearch.",
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
