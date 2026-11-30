// src/roles.js
export const ROLES = {
  DEAN: "dean",
  VP: "vp",
  DIRECTOR: "director",
  ASSISTANT_DIRECTOR: "assistant_director",
  DEPT_ADMIN: "department_administrator",
  SYSTEM_ADMIN: "system_admin",
};

const READ_ALL = [ROLES.DEAN, ROLES.VP];
const READ_WRITE = [ROLES.DIRECTOR, ROLES.ASSISTANT_DIRECTOR, ROLES.DEPT_ADMIN];

// Matches the SRS: only department administrators transfer data
export const TRANSFER_ROLES = [ROLES.DEPT_ADMIN];

export const can = {
  viewMetrics: (r) => [...READ_ALL, ...READ_WRITE].includes(r),
  editMetrics: (r) => READ_WRITE.includes(r),
  uploadMetrics: (r) => READ_WRITE.includes(r),
  transferData: (r) => TRANSFER_ROLES.includes(r),
  viewAllDepartments: (r) => READ_ALL.includes(r),
  manageUsers: (r) => r === ROLES.SYSTEM_ADMIN,
};