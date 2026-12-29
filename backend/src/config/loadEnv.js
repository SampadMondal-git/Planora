import dotenv from "dotenv";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const backendDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../.."
);

dotenv.config({ path: resolve(backendDirectory, ".env") });
