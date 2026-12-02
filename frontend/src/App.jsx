import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import Login from "./Login";
import Layout from "./Layout";
import Dashboard from "./Dashboard";
import DataPage from "./DataPage";
import SettingsPage from "./SettingsPage";
import CreateUserPage from "./CreateUserPage";
import "./App.css";

function ProtectedRoute({ children, permission }) {
  const { user, can } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (permission && !can(permission)) return <Navigate to="/forbidden" replace />;
  return children;
}

function Forbidden() {
  return <p>You don't have access to this page.</p>;
}

// Sends each role to a page it can actually open
function HomeRedirect() {
  const { user, can } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (can("viewMetrics")) return <Navigate to="/dashboard" replace />;
  return <Navigate to="/settings" replace />; // system_admin for now
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Every page inside here gets the sidebar and requires login */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute permission="viewMetrics">
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/data"
              element={
                <ProtectedRoute permission="editMetrics">
                  <DataPage />
                </ProtectedRoute>
              }
            />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/admin/users"
                element={
              <ProtectedRoute permission="manageUsers">
                  <CreateUserPage />
              </ProtectedRoute>
                }
            />
            <Route path="/forbidden" element={<Forbidden />} />
          </Route>

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;