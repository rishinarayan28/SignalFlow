export type SignalCsvRow = {
  externalId: string;
  sourceCategory: string;
  title: string;
  body: string;
  occurredAt: string;
  accountHash: string;
  segment: string;
  productArea: string;
  groundTruthTheme?: string;
};

export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    const next = input[index + 1];

    if (quoted) {
      if (character === '"' && next === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }

  return rows;
}

export function parseSignalCsv(input: string): SignalCsvRow[] {
  const [header = [], ...data] = parseCsv(input);
  const position = new Map(header.map((name, index) => [name.trim(), index]));
  const required = ["external_id", "source_category", "body"];
  for (const field of required) {
    if (!position.has(field)) throw new Error(`Missing required column: ${field}`);
  }

  const value = (row: string[], name: string) => row[position.get(name) ?? -1]?.trim() ?? "";
  return data
    .filter((row) => row.some((cell) => cell.trim().length > 0))
    .map((row) => ({
      externalId: value(row, "external_id"),
      sourceCategory: value(row, "source_category"),
      title: value(row, "title"),
      body: value(row, "body"),
      occurredAt: value(row, "occurred_at"),
      accountHash: value(row, "account_hash"),
      segment: value(row, "segment"),
      productArea: value(row, "product_area"),
      groundTruthTheme: value(row, "ground_truth_theme") || undefined,
    }));
}
