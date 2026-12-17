import { createApp } from "./app.js";
import { loadDataset } from "./data/loadDataset.js";

const port = Number(process.env.PORT ?? 4000);

try {
  const dataset = loadDataset();
  const app = createApp(dataset);

  app.listen(port, () => {
    const { validRecordCount, rawRecordCount, rejectedRecordCount, duplicateRecordsRemoved } =
      dataset.dataQuality;
    console.log(`[api] Service Usage API listening on http://localhost:${port}`);
    console.log(
      `[api] Dataset loaded: ${validRecordCount} valid rows from ${rawRecordCount} raw rows ` +
        `(${duplicateRecordsRemoved} duplicate(s) removed, ${rejectedRecordCount} rejected)`,
    );
  });
} catch (error) {
  console.error("[api] Failed to start server:", error);
  process.exit(1);
}
