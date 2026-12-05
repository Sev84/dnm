import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import { createUsageHandler } from "./usage.js";

initializeApp();
export const pikasUsage = onRequest(
  { region: "europe-west1", invoker: "public", cors: false,
    minInstances: 0, maxInstances: 3, timeoutSeconds: 15 },
  createUsageHandler(getFirestore),
);
