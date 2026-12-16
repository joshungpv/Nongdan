// Khởi động máy chủ: chờ cơ sở dữ liệu, tự nâng cấu trúc dữ liệu, rồi nhận yêu cầu ở cổng PORT.
import { createServer } from 'node:http';
import { config } from './config.js';
import { pool, waitForDb } from './db.js';
import { migrate } from './migrate.js';
import { makeApp } from './app.js';

await waitForDb();
await migrate();
const server = createServer(makeApp());
server.requestTimeout = 120e3;
server.listen(config.port, () => console.log(`Nongdan ${config.version} chạy ở cổng ${config.port}`));

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => pool.end().then(() => process.exit(0))));
