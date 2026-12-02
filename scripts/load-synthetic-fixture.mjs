import { readFile } from "node:fs/promises";
import { join } from "node:path";

const baseUrl = process.argv[2] ?? "http://localhost:5173";
const url = new URL(baseUrl);
if (!new Set(["localhost", "127.0.0.1"]).has(url.hostname)) {
  throw new Error("The fixture loader is restricted to a local SignalFlow preview.");
}

function parseCsv(input) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    const next = input[index + 1];
    if (quoted) {
      if (character === '"' && next === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"') quoted = true;
    else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else field += character;
  }
  if (field || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

function recordsFromCsv(input) {
  const [header, ...rows] = parseCsv(input);
  const positions = new Map(header.map((name, index) => [name, index]));
  const value = (row, name) => row[positions.get(name)] ?? "";
  return rows.filter((row) => row.some(Boolean)).map((row) => ({
    externalId: value(row, "external_id"),
    sourceCategory: value(row, "source_category"),
    title: value(row, "title"),
    body: value(row, "body"),
    occurredAt: value(row, "occurred_at"),
    accountHash: value(row, "account_hash"),
    segment: value(row, "segment"),
    productArea: value(row, "product_area"),
  }));
}

async function request(path, input) {
  const response = await fetch(new URL(path, baseUrl), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: "__sites_local_auth=1",
    },
    body: JSON.stringify(input),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${path}: ${body.error ?? response.statusText}`);
  return body;
}

const datasetPath = join(process.cwd(), "data", "synthetic", "signalflow_10000_signals.csv");
const text = await readFile(datasetPath, "utf8");
const records = recordsFromCsv(text);
const started = await request("/api/import/start", {
  fileName: "signalflow_10000_signals.csv",
  total: records.length,
  size: Buffer.byteLength(text),
});

for (let offset = 0; offset < records.length; offset += started.chunkSize) {
  await request("/api/import/chunk", {
    runId: started.runId,
    offset,
    rows: records.slice(offset, offset + started.chunkSize),
  });
  if ((offset / started.chunkSize) % 10 === 0) {
    process.stdout.write(`Processed ${Math.min(offset + started.chunkSize, records.length)} / ${records.length}\r`);
  }
}

const completed = await request("/api/import/complete", { runId: started.runId });
process.stdout.write("\n");
console.log(JSON.stringify(completed, null, 2));
