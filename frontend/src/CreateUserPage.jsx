import { useEffect, useState } from "react";
import { getDepartments, createUser } from "./api/api.js";
import { ROLES } from "./roles";
import "./Pages.css";
import "./CreateUserPage.css";

// Roles are grouped by what they can do, so the choice explains itself.
const ROLE_GROUPS = [
  {
    title: "View every department",
    roles: [
      { value: ROLES.DEAN, label: "Dean", desc: "Sees all departments. Read-only." },
      { value: ROLES.VP, label: "VP", desc: "Sees all departments. Read-only." },
    ],
  },
  {
    title: "Work within one department",
    roles: [
      {
        value: ROLES.DIRECTOR,
        label: "Director",
        desc: "Views and edits metrics for one department.",
      },
      {
        value: ROLES.ASSISTANT_DIRECTOR,
        label: "Assistant director",
        desc: "Views and edits metrics for one department.",
      },
      {
        value: ROLES.DEPT_ADMIN,
        label: "Department administrator",
        desc: "Views and edits metrics for one department, and imports and exports data.",
      },
    ],
  },
  {
    title: "Administration",
    roles: [
      {
        value: ROLES.SYSTEM_ADMIN,
        label: "System administrator",
        desc: "Creates accounts. Can't view metrics.",
      },
    ],
  },
];

const ROLE_LABELS = Object.fromEntries(
  ROLE_GROUPS.flatMap((g) => g.roles).map((r) => [r.value, r.label])
);

// Mirrors the backend: these roles must have a department, all others must not.
const NEEDS_DEPARTMENT = [ROLES.DIRECTOR, ROLES.ASSISTANT_DIRECTOR, ROLES.DEPT_ADMIN];

function CreateUserPage() {
  const [departments, setDepartments] = useState([]);
  const [departmentsLoaded, setDepartmentsLoaded] = useState(false);
  const [departmentsError, setDepartmentsError] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState(ROLES.DIRECTOR);
  const [departmentId, setDepartmentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    getDepartments()
      .then((rows) => {
        setDepartments(rows);
        setDepartmentsLoaded(true);
      })
      .catch((err) => setDepartmentsError(err.message));
  }, []);

  const needsDepartment = NEEDS_DEPARTMENT.includes(role);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (needsDepartment && !departmentId) {
      setError("Choose a department for this role.");
      return;
    }

    setBusy(true);
    try {
      const created = await createUser({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
        department_id: needsDepartment ? Number(departmentId) : null,
      });
      setSuccess({ email: created["Email"], role: ROLE_LABELS[role] });
      setName("");
      setEmail("");
      setPassword("");
      setShowPassword(false);
      setDepartmentId("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page cu">
      <h1 className="page-title">Manage users</h1>
      <p className="cu-intro">
        Create a sign-in for someone who needs access to the dashboard.
      </p>

      {success && (
        <div className="cu-banner cu-banner-success" role="status">
          <strong>Account created.</strong> {success.email} can now sign in as{" "}
          {success.role.toLowerCase()}.
        </div>
      )}
      {error && (
        <div className="cu-banner cu-banner-error" role="alert">
          <strong>Couldn't create the account.</strong> {error}
        </div>
      )}

      <form className="cu-card" onSubmit={handleSubmit}>
        <section className="cu-section" aria-labelledby="cu-account-heading">
          <h2 id="cu-account-heading" className="cu-heading">Account details</h2>

          <div className="cu-grid">
            <div className="cu-field">
              <label htmlFor="cu-name">Full name</label>
              <input
                id="cu-name"
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="cu-field">
              <label htmlFor="cu-email">Email</label>
              <input
                id="cu-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <p className="cu-hint">Used to sign in. Saved in lowercase.</p>
            </div>
          </div>

          <div className="cu-field">
            <label htmlFor="cu-password">Temporary password</label>
            <div className="cu-password">
              <input
                id="cu-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={12}
                aria-describedby="cu-password-hint"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="cu-toggle"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((s) => !s)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <p id="cu-password-hint" className="cu-hint">
              At least 12 characters. Share it with the person securely.
            </p>
          </div>
        </section>

        <section className="cu-section">
          <fieldset className="cu-roles">
            <legend className="cu-heading">Role</legend>

            {ROLE_GROUPS.map((group) => (
              <div className="cu-role-group" key={group.title}>
                <p className="cu-group-title">{group.title}</p>
                {group.roles.map((r) => (
                  <label
                    key={r.value}
                    className={role === r.value ? "cu-role is-selected" : "cu-role"}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={r.value}
                      checked={role === r.value}
                      onChange={() => {
                        setRole(r.value);
                        setDepartmentId("");
                      }}
                    />
                    <span className="cu-role-text">
                      <span className="cu-role-name">{r.label}</span>
                      <span className="cu-role-desc">{r.desc}</span>
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </fieldset>

          {needsDepartment ? (
            <div className="cu-field cu-department">
              <label htmlFor="cu-dept">Department</label>
              <select
                id="cu-dept"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                disabled={!departmentsLoaded}
              >
                <option value="">
                  {departmentsError
                    ? "Couldn't load departments"
                    : departmentsLoaded
                    ? "Select a department"
                    : "Loading departments…"}
                </option>
                {departments.map((d) => (
                  <option key={d["Department ID"]} value={d["Department ID"]}>
                    {d["Department Name"]}
                  </option>
                ))}
              </select>
              {departmentsError ? (
                <p className="cu-hint cu-hint-error">{departmentsError} Reload the page to try again.</p>
              ) : (
                <p className="cu-hint">This person will only see and edit this department's data.</p>
              )}
            </div>
          ) : (
            <p className="cu-note">This role isn't tied to a department.</p>
          )}
        </section>

        <div className="cu-actions">
          <button type="submit" className="cu-submit" disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default CreateUserPage;
