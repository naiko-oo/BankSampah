import fs from "node:fs";
import { Client } from "pg";

const env = fs.readFileSync(".env.local", "utf8");
for (const line of env.split(/\r?\n/)) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1].trim()] = match[2].trim().replace(/^['"]|['"]$/g, "");
}

const sql = fs.readFileSync("supabase/monthly-bills-migration.sql", "utf8");
const withdrawalsSql = fs.readFileSync("supabase/withdrawals-migration.sql", "utf8");
const client = new Client({ connectionString: process.env.DATABASE_URL });

try {
  await client.connect();
  await client.query(sql);
  await client.query(withdrawalsSql);
  console.log("Monthly bills migration applied.");
} finally {
  await client.end();
}
