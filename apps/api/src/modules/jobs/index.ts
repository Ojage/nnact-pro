/**
 * Work orders: jobs, appointments, line items, photos, voice notes,
 * comebacks and recurring jobs. Registered under the API base path.
 */

export * from "./domain/job-status.js";
export * from "./domain/totals.js";
export * from "./application/create-job.js";
export * from "./ports/job-repository.js";
export { allocateJobNumberInOrg, createJobInOrg } from "./adapters/db/job-repository.js";

// Public API used by other modules.
export { deleteOrgLogo, deleteOrgSignature, deleteOrgStamp, deleteUserAvatar, getOrgLogo, getOrgSignature, getOrgStamp, getPhotoFile, getUserAvatar, saveOrgLogo, saveOrgSignature, saveOrgStamp, savePhoto, saveUserAvatar } from "./adapters/db/job-media.js";
export { visibleJobsWhere } from "./adapters/db/job-visibility.js";
export { createComebackCaseCore } from "./application/create-comeback-case.js";
