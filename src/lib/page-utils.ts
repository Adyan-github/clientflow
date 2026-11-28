import { notFound } from "next/navigation";
import { ServiceError } from "./services";

/** Resolves a service call, turning NOT_FOUND / malformed-id errors into a 404 page. */
export async function orNotFound<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ServiceError && (e.code === "NOT_FOUND" || e.code === "VALIDATION")) notFound();
    throw e;
  }
}
