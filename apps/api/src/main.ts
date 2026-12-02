import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApplication } from './configure-application.js';

const envFilePath = fileURLToPath(new URL('../.env', import.meta.url));

if (existsSync(envFilePath)) {
  loadEnvFile(envFilePath);
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApplication(app);
  await app.listen(process.env.PORT ?? 3001);
}

await bootstrap();
