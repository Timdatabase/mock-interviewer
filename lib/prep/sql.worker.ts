import init from "sql.js";
import { seed } from "./sql";
self.onmessage = async ({ data }: { data: string }) => {
  try {
    const SQL = await init();
    const db = new SQL.Database();
    try {
      db.run(seed);
      self.postMessage({ ready: true });
      db.run("PRAGMA query_only = ON");
      if (!/^\s*(SELECT|WITH)\b/i.test(data))
        throw Error("Start your query with SELECT or WITH.");
      const stmt = db.prepare(data);
      try {
        const columns = stmt.getColumnNames();
        const rows = [];
        while (stmt.step()) {
          if (rows.length >= 100)
            throw Error("More than 100 rows. Narrow your query.");
          rows.push(
            stmt
              .get()
              .map((v) => (typeof v === "string" ? v.slice(0, 250) : v)),
          );
        }
        self.postMessage({ columns, rows });
      } finally {
        stmt.free();
      }
    } finally {
      db.close();
    }
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "Could not run SQL.",
    });
  }
};
