import { Route, Switch } from "wouter";
import { AuthProvider } from "./hooks/useAuth";
import HomePage from "./pages/HomePage";
import CreateBoxPage from "./pages/CreateBoxPage";
import ClaimBoxPage from "./pages/ClaimBoxPage";
import DashboardPage from "./pages/DashboardPage";
import LoginPage from "./pages/LoginPage";
import Layout from "./components/Layout";

export default function App() {
  return (
    <AuthProvider>
      <Layout>
        <Switch>
          <Route path="/"         component={HomePage} />
          <Route path="/login"    component={LoginPage} />
          <Route path="/create"   component={CreateBoxPage} />
          <Route path="/claim/:boxId" component={ClaimBoxPage} />
          <Route path="/claim"    component={ClaimBoxPage} />
          <Route path="/dashboard" component={DashboardPage} />
          <Route>
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
              <h2 className="text-3xl font-bold text-white mb-2">404</h2>
              <p className="text-purple-300">Page not found</p>
            </div>
          </Route>
        </Switch>
      </Layout>
    </AuthProvider>
  );
}
