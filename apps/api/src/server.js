import app from './app.js';
import { env } from './config/env.js';
import { log } from './lib/log.js';

app.listen(env.PORT, () => log.info(`API em http://localhost:${env.PORT}/api/v1 (docs em /api/v1/docs)`));
