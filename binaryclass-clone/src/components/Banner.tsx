import React from "react";

const backgroundVideo = "/videos/mercadofinanceiro.mp4";

interface BannerProps {
  onlineUsers: number;
  totalStudents: number;
  activeStudents: number;
  liveUrl?: string | null;
  userName?: string;
}

const Banner: React.FC<BannerProps> = ({
  onlineUsers,
  totalStudents,
  activeStudents,
  liveUrl,
  userName,
}) => {
  const metrics = [
    { value: `${totalStudents}+`, label: "alunos cadastrados" },
    { value: `${activeStudents}+`, label: "acessos ativos" },
    { value: `${onlineUsers}`, label: "online agora" },
  ];

  const handleExploreModules = (
    event: React.MouseEvent<HTMLAnchorElement, MouseEvent>,
  ) => {
    event.preventDefault();

    const modulesSection =
      document.getElementById("page-content-start") ||
      document.querySelector("main");
    if (!modulesSection) return;

    modulesSection.scrollIntoView({ behavior: "smooth", block: "start" });
    modulesSection.classList.remove("modules-highlight");
    window.setTimeout(() => {
      modulesSection.classList.add("modules-highlight");
    }, 180);
    window.setTimeout(() => {
      modulesSection.classList.remove("modules-highlight");
    }, 1600);
  };

  return (
    <section className="hero-section hero-section-immersive">
      <div className="hero-backdrop" />
      <div className="hero-grid">
        <div className="hero-copy glass-panel">
          <video
            className="hero-video"
            autoPlay
            muted
            loop
            playsInline
            disablePictureInPicture
            controls={false}
            preload="metadata"
            poster="https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=1600&q=80"
            aria-hidden="true"
          >
            <source src={backgroundVideo} type="video/mp4" />
          </video>
          <div className="hero-video-overlay" />
          <div className="hero-copy-inner">
            <span className="hero-kicker">Blue Academy</span>
            <h1 className="hero-title">
              {userName
                ? `Bem-vindo, ${userName.split(" ")[0]}.`
                : "Plataforma ligada ao backend real,"}{" "}
              com cursos, produtos e acessos organizados em um só lugar.
            </h1>

            <div className="hero-actions">
              <a
                href={liveUrl || "#live"}
                className="primary-button"
                target={liveUrl ? "_blank" : undefined}
                rel={liveUrl ? "noreferrer" : undefined}
              >
                Entrar na sala ao vivo
              </a>
              <a
                href="#modulos"
                className="secondary-button"
                onClick={handleExploreModules}
              >
                Explorar módulos
              </a>
            </div>

            <div className="hero-metrics">
              {metrics.map((metric) => (
                <div key={metric.label} className="hero-metric">
                  <strong>{metric.value}</strong>
                  <span>{metric.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Banner;
