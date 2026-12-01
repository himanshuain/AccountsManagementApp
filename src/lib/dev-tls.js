
import fs from "fs";
import https from "https";
import { NodeHttpHandler } from "@smithy/node-http-handler";

let cachedAgent;

export function getDevHttpsAgent() {
  if (cachedAgent) return cachedAgent;

  const caPath = process.env.CUSTOM_CA_CERT_PATH;
  if (caPath && fs.existsSync(caPath)) {
    cachedAgent = new https.Agent({
      ca: fs.readFileSync(caPath, "utf8"),
    });
    return cachedAgent;
  }

  if (process.env.NODE_ENV === "development" && process.env.DEV_INSECURE_TLS === "1") {
    cachedAgent = new https.Agent({ rejectUnauthorized: false });
    return cachedAgent;
  }

  return undefined;
}

export function getAwsTlsRequestHandler() {
  const agent = getDevHttpsAgent();
  if (!agent) return undefined;
  return new NodeHttpHandler({ httpsAgent: agent });
}
