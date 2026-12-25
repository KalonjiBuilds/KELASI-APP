const homePaths: Record<string, string> = {
  SUPERADMIN: "/admin",
  SCHOOL_ADMIN: "/ecole",
  DIRECTION: "/ecole",
  ACCOUNTANT: "/ecole",
  TEACHER: "/ecole",
  SUPERVISOR: "/ecole",
  PARENT: "/famille",
  STUDENT: "/famille",
};

export function homePathForRole(role: string) {
  return homePaths[role] ?? "/login";
}
