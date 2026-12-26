import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { fileURLToPath } from "url";

import { getElasticsearchConfig } from "../src/lib/elasticsearch.js";
import {
  ensureDoctorSearchIndex,
  bulkIndexDoctors,
} from "../src/lib/doctorSearchIndex.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

function loadEnvLocal() {
  const envPath = path.join(projectRoot, ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(`.env.local not found at ${envPath}`);
  }

  const text = fs.readFileSync(envPath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadEnvLocal();

  const recreate = process.argv.includes("--recreate");
  const config = getElasticsearchConfig();

  if (!config.isConfigured) {
    throw new Error(
      "Missing ELASTICSEARCH_URL or ELASTICSEARCH_API_KEY in .env.local"
    );
  }

  if (!process.env.MONGODB_URI) {
    throw new Error("Missing MONGODB_URI in .env.local");
  }

  console.log(`Target index: ${config.indexName}`);
  console.log(`Managed EIS inference_id: ${config.inferenceId}`);

  const indexResult = await ensureDoctorSearchIndex({ recreate });
  console.log(
    indexResult.created
      ? `Created index "${indexResult.indexName}" with EIS semantic_text (${indexResult.inferenceId}).`
      : `Index "${indexResult.indexName}" already exists (pass --recreate to rebuild).`
  );

  await mongoose.connect(process.env.MONGODB_URI);

  const doctors = await mongoose.connection.db
    .collection("doctors")
    .find({})
    .project({
      name: 1,
      profileUrl: 1,
      specialization: 1,
      experienceYears: 1,
      clinic: 1,
      consultationFee: 1,
      averageRating: 1,
      totalFeedbacks: 1,
      isBlocked: 1,
    })
    .toArray();

  console.log(`Found ${doctors.length} doctor(s) in MongoDB.`);

  if (doctors.length > 0) {
    const bulkResult = await bulkIndexDoctors(doctors, { refresh: true });
    console.log(
      `Indexed ${bulkResult.indexed} doctor(s) into "${config.indexName}" (EIS embeddings generated automatically by Elasticsearch).`
    );

    if (bulkResult.errors.length > 0) {
      console.error("Bulk indexing errors:", JSON.stringify(bulkResult.errors, null, 2));
      process.exitCode = 1;
    }
  }
}

main()
  .catch(error => {
    console.error("Setup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
