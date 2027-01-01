// src/components/Topbar.jsx
// Clean top navigation bar displaying current page, user name, role, and logout button.

function Topbar({ title, subtitle, user, onLogout }) {
  return (
    <header className="topbar">
      <div className="topbar-title">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>

      <div className="topbar-user">
        <div className="user-info">
          <strong>{user?.name}</strong>
          <span className="role-chip">{user?.role}</span>
        </div>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>
          Logout
        </button>
      </div>
    </header>
  );
}

export default Topbar;
