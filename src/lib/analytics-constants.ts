// Shared by production, preview and local builds.
export const posthogProjectToken = "phc_tkeMWWbeUykabhsiAGnqCpRwoh6jSRwgAhbZ5RofNPGH";
export const analyticsRate = 1;

export const crewEvents = {
  signupAttempted: "crew_signup_attempted",
  codeRequested: "crew_code_requested",
  draftCreated: "crew_draft_created",
  submissionAttempted: "crew_submission_attempted",
  registrationConfirmed: "crew_registration_confirmed",
} as const;
