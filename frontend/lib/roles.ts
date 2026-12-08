export const ROLES = {
  SUPER_ADMIN: 'System Super Admin',
  CLIENT_ADMIN: 'Client Admin',
  REQUESTER: 'Requestor', 
  COORDINATOR: "Coordinator",
  REVIEWER: 'Reviewer',
  SECURITY_MANAGER: 'Super User',
  SECURITY_ANALYST: 'Security Analyst',
  SECURITY_ARCHITECT: 'Security Architect',
  PRIVACY_ANALYST: 'Privacy Analyst',
  PRIVACY_OFFICER: "IPG Privacy Leadership",
  SECURE_CODE_CONTACT: "Secure Code Contact Analyst",
  PRIYACY_LEAD: "Privacy Lead",
  PEN_TEST_TEAM: "Pen Test Team",
  SECURITY_OFFICER: "GISG Leadership",
  SUPPORT: "Support Team",
  READ_ONLY_LEADERSHIP: "Leadership Read only",
} as const;

export type Role = typeof ROLES[keyof typeof ROLES];