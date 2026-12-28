import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useSession } from "../session";

const nav = [
  { to: "/", label: "Home" },
  { to: "/credit-report", label: "Credit report" },
  { to: "/offers", label: "Offers" },
  { to: "/repayments", label: "Repayments" },
  { to: "/documents", label: "Documents" },
  { to: "/disputes", label: "Disputes" },
  { to: "/assistant", label: "Help & chat" },
];

export function Layout() {
  const { signOut, accountId } = useSession();
  const navigate = useNavigate();

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand" aria-label="Quillmere Credit home">
            <span className="brand-mark" aria-hidden="true">Q</span>
            <span>Quillmere</span>
          </NavLink>
          <nav className="nav" aria-label="Main">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === "/"} className="nav-link">
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="account">
            <span className="account-id">{accountId}</span>
            <button
              className="btn btn-ghost"
              onClick={() => {
                signOut();
                navigate("/sign-in");
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
      <footer className="footer">
        <p>
          Quillmere Credit Ltd is a fictional company used for AI evaluation practice. All names, balances and reports are synthetic.
        </p>
      </footer>
    </div>
  );
}
