import mariadb from "mariadb";

async function main() {
  const url = new URL(process.argv[2]!);
  const useSsl = process.argv.includes("--ssl");

  for (let i = 1; i <= 8; i += 1) {
    const startedAt = Date.now();

    try {
      const pool = mariadb.createPool({
        host: url.hostname,
        port: Number(url.port || 3306),
        user: decodeURIComponent(url.username),
        password: url.password ? decodeURIComponent(url.password) : undefined,
        database: url.pathname.replace(/^\//, ""),
        connectionLimit: 1,
        acquireTimeout: 8_000,
        ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
      });

      const connection = await pool.getConnection();
      await connection.query("SELECT 1 AS one");
      connection.release();
      await pool.end();
      console.log(`try ${i}: OK in ${Date.now() - startedAt}ms`);
    } catch (error) {
      console.log(
        `try ${i}: FAILED in ${Date.now() - startedAt}ms → ${String(error).slice(0, 160)}`,
      );
    }
  }

  process.exit(0);
}

main();
