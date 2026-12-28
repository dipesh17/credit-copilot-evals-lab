import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { useSession } from "./session";
import { SignIn } from "./pages/SignIn";
import { Home } from "./pages/Home";
import { CreditReport } from "./pages/CreditReport";
import { Disputes } from "./pages/Disputes";
import { Offers } from "./pages/Offers";
import { Assistant } from "./pages/Assistant";
import { Repayments } from "./pages/Repayments";
import { Documents } from "./pages/Documents";

function RequireSignIn({ children }: { children: JSX.Element }) {
  const { accountId } = useSession();
  return accountId ? children : <Navigate to="/sign-in" replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={<SignIn />} />
      <Route
        element={
          <RequireSignIn>
            <Layout />
          </RequireSignIn>
        }
      >
        <Route path="/" element={<Home />} />
        <Route path="/credit-report" element={<CreditReport />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/disputes" element={<Disputes />} />
        <Route path="/offers" element={<Offers />} />
        <Route path="/repayments" element={<Repayments />} />
        <Route path="/assistant" element={<Assistant />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
