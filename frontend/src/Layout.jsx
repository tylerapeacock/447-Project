import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "./AuthContext";
import "./Layout.css";

// Each link names the permission needed to see it.
const LINKS = [
  { to: "/dashboard", label: "Dashboard", permission: "viewMetrics" },
  { to: "/data", label: "Import & export", permission: "transferData" },
  { to: "/admin/users", label: "Manage users", permission: "manageUsers" },
  { to: "/settings", label: "Settings" }, // no permission: everyone
];

function Layout() {
  const { user, can, logout } = useAuth();

  const links = LINKS.filter((l) => !l.permission || can(l.permission));

  return (
    <div className="app-shell">
      <nav className="sidebar" aria-label="Main">
        <div className="sidebar-brand">Retriever Dashboard</div>

        <ul className="sidebar-links">
          {links.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                className={({ isActive }) =>
                  isActive ? "sidebar-link active" : "sidebar-link"
                }
              >
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="sidebar-footer">
          <div className="sidebar-user">{user?.name}</div>
          <button type="button" className="sidebar-logout" onClick={logout}>
            Log out
          </button>
        </div>
      </nav>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;