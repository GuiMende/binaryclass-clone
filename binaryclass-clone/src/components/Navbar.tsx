import React from "react";

const navLinks = [
  { label: "Início", href: "#/home", key: "home" },
  { label: "Cursos", href: "#/curso", key: "curso" },
  { label: "Ferramentas", href: "#/ferramentas", key: "ferramentas" },
];

const visibleNavLinks = navLinks.filter((link) => link.key !== "ferramentas");

interface NavbarProps {
  userName?: string;
  onPrimaryAction: () => void;
  primaryLabel: string;
  currentPage: string;
  isLoggedIn: boolean;
}

function NavIcon({ pageKey }: { pageKey: string }) {
  switch (pageKey) {
    case "home":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.75 10.5L12 4.85l7.25 5.65" />
          <path d="M7.5 10v8.75h9V10" />
          <path d="M10 18.75v-4.25h4v4.25" />
        </svg>
      );
    case "catalogo":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4.75" y="5.25" width="14.5" height="13.5" rx="3" />
          <path d="M8.25 9h7.5" />
          <path d="M8.25 12h7.5" />
          <path d="M8.25 15h4.5" />
        </svg>
      );
    case "curso":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6.5 5.25h9.75A1.75 1.75 0 0 1 18 7v11.25H8.25A2.75 2.75 0 0 0 5.5 21V6.25a1 1 0 0 1 1-1Z" />
          <path d="M8 9h6.5" />
          <path d="M8 12h5" />
        </svg>
      );
    case "ferramentas":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5.75 15.5l3.5-3.5 2.5 2.5 5-5" />
          <path d="M14.75 7H17.5v2.75" />
          <circle cx="6" cy="15.75" r="1" fill="currentColor" stroke="none" />
          <circle cx="11.75" cy="14.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="9" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    default:
      return null;
  }
}

function ExitIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 7.5V6.25A2.25 2.25 0 0 0 11.75 4h-4.5A2.25 2.25 0 0 0 5 6.25v11.5A2.25 2.25 0 0 0 7.25 20h4.5A2.25 2.25 0 0 0 14 17.75V16.5" />
      <path d="M10 12h9" />
      <path d="M16 8.5L19.5 12 16 15.5" />
    </svg>
  );
}

const Navbar: React.FC<NavbarProps> = ({
  userName,
  onPrimaryAction,
  primaryLabel,
  currentPage,
  isLoggedIn,
}) => {
  const currentPageLabel =
    navLinks.find((link) => link.key === currentPage)?.label ||
    (currentPage === "login" ? "Login" : "Plataforma");
  const shouldShowPrimaryAction = isLoggedIn;

  return (
    <>
      <nav className={`site-nav ${!isLoggedIn ? "is-public" : ""}`}>
        <div className={`site-nav-inner ${!isLoggedIn ? "is-public" : ""}`}>
          <div className="site-nav-top">
            <a href="#" className="site-brand" aria-label="Blue Academy">
              <div className="site-brand-mark">B</div>
              <div className="site-brand-text">
                <strong>Blue</strong>
                <span>Academy</span>
              </div>
            </a>

            {shouldShowPrimaryAction ? (
              <button
                type="button"
                className="site-nav-mobile-exit"
                aria-label={userName ? `${primaryLabel}: ${userName}` : primaryLabel}
                onClick={onPrimaryAction}
              >
                <ExitIcon />
              </button>
            ) : null}
          </div>

          {isLoggedIn ? (
            <>
              <div className="site-nav-context">
                <span className="site-nav-context-label">Área atual</span>
                <strong>{currentPageLabel}</strong>
              </div>

              <div className="site-nav-links">
                {visibleNavLinks.map((link) => (
                  <a
                    key={link.key}
                    href={link.href}
                    className={`site-nav-link ${currentPage === link.key ? "is-active" : ""}`}
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            </>
          ) : (
            <div className="site-nav-links site-nav-links-public" aria-hidden="true" />
          )}

          {shouldShowPrimaryAction ? (
            <button
              type="button"
              className="site-nav-cta"
              onClick={onPrimaryAction}
            >
              {userName ? `${primaryLabel}: ${userName}` : primaryLabel}
            </button>
          ) : null}
        </div>
      </nav>

      {isLoggedIn ? (
        <nav className="mobile-bottom-nav" aria-label="Navegação principal mobile">
          <div className="mobile-bottom-nav-inner">
            {visibleNavLinks.map((link) => (
              <a
                key={link.key}
                href={link.href}
                className={`mobile-bottom-nav-link ${currentPage === link.key ? "is-active" : ""}`}
                aria-current={currentPage === link.key ? "page" : undefined}
                title={link.label}
              >
                <span className="mobile-bottom-nav-icon" aria-hidden="true">
                  <NavIcon pageKey={link.key} />
                </span>
                <span className="mobile-bottom-nav-label">{link.label}</span>
              </a>
            ))}
          </div>
        </nav>
      ) : null}
    </>
  );
};

export default Navbar;
