import React from "react";

const Footer: React.FC = () => {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner glass-panel">
        <div className="footer-brand-block">
          <span className="footer-label">Blue Academy</span>
        </div>

        <p className="footer-summary">
          Login, catálogo, cursos, dashboard e ferramentas já compartilham a
          mesma base de autenticação e regras de acesso.
        </p>

        <div className="footer-links">
          <a href="#/home" className="footer-link">
            Home
          </a>
          <a href="#/catalogo" className="footer-link">
            Catálogo
          </a>
          <a href="#/ferramentas" className="footer-link">
            Ferramentas
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
