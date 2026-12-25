import { createApp } from "./app";
import { authenticate } from "./session";

// This entrypoint never accepts the less restrictive demo session policy.
export default createApp((token, issuer, origin) =>
  authenticate(token, issuer, origin, undefined, true),
);
