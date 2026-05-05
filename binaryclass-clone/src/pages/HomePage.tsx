import React, { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { CourseProgressSummary } from "../appTypes";
import PageState from "../components/PageState";
import type { ProductItem } from "../services/api";

gsap.registerPlugin(ScrollTrigger, useGSAP);

function getCourseCoverTheme(title: string) {
  const themes = [
    {
      accent: "rgba(99, 228, 208, 0.92)",
      secondary: "rgba(67, 127, 244, 0.88)",
      glow: "rgba(99, 228, 208, 0.28)",
    },
    {
      accent: "rgba(83, 157, 255, 0.94)",
      secondary: "rgba(44, 90, 210, 0.9)",
      glow: "rgba(83, 157, 255, 0.26)",
    },
    {
      accent: "rgba(88, 204, 255, 0.92)",
      secondary: "rgba(99, 228, 208, 0.84)",
      glow: "rgba(88, 204, 255, 0.24)",
    },
  ];

  const hash = Array.from(title).reduce(
    (total, char) => total + char.charCodeAt(0),
    0,
  );
  return themes[hash % themes.length];
}

function getCourseInitials(title: string) {
  return title
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || "")
    .join("");
}

function getAccessToneLabel(product: ProductItem) {
  if (product.isCourse) return "Trilha liberada";
  if (/vip|comunidade|mentoria/i.test(product.title)) return "Comunidade";
  if (/gerenciador|banca|planilha/i.test(product.title)) return "Ferramenta";
  if (/bulls ia|blue capital/i.test(product.title)) return "Premium";
  return "Acesso";
}

function getAccessArtworkSources(product: ProductItem) {
  if (product.isCourse) {
    return {
      desktop: "/img/AulasDesktop.jpg",
      mobile: "/img/AulasMobile.jpg",
    };
  }

  if (/vip|comunidade|mentoria/i.test(product.title)) {
    return {
      desktop: "/img/MentoriasDesktop.jpg",
      mobile: "/img/MentoriasMObile.jpg",
    };
  }

  if (/gerenciador|banca|planilha/i.test(product.title)) {
    return {
      desktop: "/img/GerenciadordebancaDesktop.jpg",
      mobile: "/img/GerenciadordebancaMobile.jpg",
    };
  }

  if (/bulls ia|blue capital/i.test(product.title)) {
    return {
      desktop: "/img/access-blue-capital.svg",
      mobile: "/img/access-blue-capital.svg",
    };
  }

  return null;
}

function getHomeAccessCopy(product: ProductItem) {
  if (product.isCourse) {
    return product.hasAccess ? "Curso pronto." : "Libere o curso.";
  }

  if (/vip|comunidade|mentoria/i.test(product.title)) {
    return product.hasAccess ? "Mentorias liberadas." : "Entrada pendente.";
  }

  if (/gerenciador|banca|planilha/i.test(product.title)) {
    return product.hasAccess ? "Ferramenta pronta." : "Ative para usar.";
  }

  if (/bulls ia|blue capital/i.test(product.title)) {
    return product.hasAccess
      ? "Ambiente premium liberado."
      : "Libere o premium.";
  }

  return product.hasAccess ? "Pronto para abrir." : "Libere para acessar.";
}

function normalizeBrandTitle(value: string) {
  return value.replace(/bulls ia/gi, "Blue Capital");
}

function getHomeProductCategory(product: ProductItem) {
  if (product.isCourse) return "Curso";
  if (/vip|comunidade/i.test(product.title)) return "Comunidade";
  if (/gerenciador|banca|planilha/i.test(product.title)) return "Ferramenta";
  if (product.isOffer) return "Oferta";
  return "Produto";
}

function getHomeProductHref(product: ProductItem) {
  if (product.isCourse) return `#/curso/${product.id}`;
  if (product.productUrl?.includes("/acesso/planilha")) return "#/ferramentas";
  return (
    product.accessUrl ||
    product.productUrl ||
    product.checkoutUrl ||
    "#/catalogo"
  );
}

function getHomeProductScopeLabel(product: ProductItem) {
  if (product.isCourse) return "Curso";
  if (/gerenciador|banca|planilha/i.test(product.title)) return "Ferramenta";
  if (/vip|comunidade/i.test(product.title)) return "Comunidade";
  if (/bulls ia|blue capital/i.test(product.title)) return "Premium";
  return product.isGlobal ? "Global" : "Condicional";
}

function getHomeProductToneClass(product: ProductItem) {
  if (/bulls ia|blue capital/i.test(product.title)) return "is-premium";
  if (product.isCourse) return "is-course";
  if (/gerenciador|banca|planilha/i.test(product.title)) return "is-tool";
  if (/vip|comunidade/i.test(product.title)) return "is-community";
  return "is-default";
}

function getHomeProductTeaser(product: ProductItem) {
  if (product.isCourse) return "Trilha pronta";
  if (/vip|comunidade/i.test(product.title)) return "Comunidade ativa";
  if (/gerenciador|banca|planilha/i.test(product.title))
    return "Ferramenta ao vivo";
  if (/bulls ia|blue capital/i.test(product.title)) return "Ambiente premium";
  return "Acesso liberado";
}

function getHomeProductActionLabel(product: ProductItem) {
  if (product.hasAccess)
    return product.isCourse ? "Abrir curso" : "Acessar agora";
  if (product.requiresExternalSignup) return "Fazer cadastro";
  if (product.checkoutUrl) return "Adquirir acesso";
  return "Ver detalhes";
}

interface OverviewCard {
  label: string;
  value: string;
  helper: string;
}

interface HomePageProps {
  isLoggedIn: boolean;
  loadingAuth: boolean;
  authError: string;
  pageError: string;
  documentInput: string;
  setDocumentInput: (value: string) => void;
  onLoginDemo: () => void;
  onLoginGuest: () => void;
  onLoginByDocument: () => void;
  overviewCards: OverviewCard[];
  userName?: string;
  featuredCourses: CourseProgressSummary[];
  products: ProductItem[];
  onOpenCourse: (courseId: string) => void;
  accessibleProductsCount: number;
  loadingData: boolean;
}

const HomePage: React.FC<HomePageProps> = ({
  isLoggedIn,
  loadingAuth,
  authError,
  pageError,
  documentInput,
  setDocumentInput,
  onLoginDemo,
  onLoginGuest,
  onLoginByDocument,
  overviewCards,
  userName,
  featuredCourses,
  products,
  onOpenCourse,
  accessibleProductsCount,
  loadingData,
}) => {
  const homeRootRef = useRef<HTMLElement>(null);
  const spotlightSectionRef = useRef<HTMLElement>(null);
  const coursesSectionRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const modulesSectionRef = useRef<HTMLElement>(null);
  const coursesScrollRef = useRef<HTMLDivElement>(null);
  const accessCarouselRef = useRef<HTMLDivElement>(null);
  const modulesScrollRef = useRef<HTMLDivElement>(null);
  const accessDragStartXRef = useRef<number | null>(null);
  const accessDragDeltaXRef = useRef(0);
  const [canScrollCoursesLeft, setCanScrollCoursesLeft] = useState(false);
  const [canScrollCoursesRight, setCanScrollCoursesRight] = useState(false);
  const [courseScrollProgress, setCourseScrollProgress] = useState(0);
  const [activeCourseIndex, setActiveCourseIndex] = useState(0);
  const [activeAccessIndex, setActiveAccessIndex] = useState(0);
  const [accessDirection, setAccessDirection] = useState<"next" | "prev">(
    "next",
  );
  const [moduleScrollProgress, setModuleScrollProgress] = useState(0);
  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const featuredAccessCards = useMemo(() => {
    const courseProduct = products.find((product) => product.isCourse) ?? null;
    const vipProduct =
      products.find((product) =>
        /vip|comunidade|mentoria/i.test(product.title),
      ) ?? null;
    const blueCapitalProduct =
      products.find((product) =>
        /bulls ia|blue capital/i.test(product.title),
      ) ?? null;
    const bankrollProduct =
      products.find((product) =>
        /gerenciador|banca|planilha/i.test(product.title),
      ) ?? null;

    const prioritized = [
      courseProduct,
      vipProduct,
      blueCapitalProduct,
      bankrollProduct,
    ].filter((product): product is ProductItem => Boolean(product));

    const seen = new Set(prioritized.map((product) => product.id));
    const fallback = products
      .filter((product) => !seen.has(product.id))
      .slice(0, 4);

    return [...prioritized, ...fallback].slice(0, 4).map((product) => ({
      ...product,
      displayTitle: product.isCourse
        ? "Aulas"
        : /vip|comunidade|mentoria/i.test(product.title)
          ? "Mentorias"
          : /bulls ia|blue capital/i.test(product.title)
            ? "Blue Capital"
            : /gerenciador|banca|planilha/i.test(product.title)
              ? "Gerenciador de Banca"
              : normalizeTitle(product.title),
    }));
  }, [products]);

  useEffect(() => {
    const container = coursesScrollRef.current;

    if (!container || !isLoggedIn || loadingData || !featuredCourses.length) {
      setCanScrollCoursesLeft(false);
      setCanScrollCoursesRight(false);
      setCourseScrollProgress(0);
      setActiveCourseIndex(0);
      return;
    }

    const updateScrollState = () => {
      const { scrollLeft, scrollWidth, clientWidth } = container;
      const maxScroll = Math.max(scrollWidth - clientWidth, 1);
      const progress = Math.min(Math.max(scrollLeft / maxScroll, 0), 1);
      const estimatedIndex = Math.round(
        progress * Math.max(featuredCourses.length - 1, 0),
      );

      setCanScrollCoursesLeft(scrollLeft > 8);
      setCanScrollCoursesRight(scrollLeft + clientWidth < scrollWidth - 8);
      setCourseScrollProgress(progress);
      setActiveCourseIndex(estimatedIndex);
    };

    updateScrollState();
    container.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    return () => {
      container.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [featuredCourses.length, isLoggedIn, loadingData]);

  useEffect(() => {
    const container = accessCarouselRef.current;

    if (!container || !isLoggedIn || loadingData || !products.length) {
      setActiveAccessIndex(0);
      return;
    }

    const updateScrollState = () => {
      const { scrollLeft, scrollWidth, clientWidth } = container;
      const maxScroll = Math.max(scrollWidth - clientWidth, 1);
      const progress = Math.min(Math.max(scrollLeft / maxScroll, 0), 1);
      const estimatedIndex = Math.round(
        progress * Math.max(products.length - 1, 0),
      );

      setActiveAccessIndex(estimatedIndex);
    };

    updateScrollState();
    container.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    return () => {
      container.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [isLoggedIn, loadingData, products.length]);

  useEffect(() => {
    const container = modulesScrollRef.current;
    const totalModules = 3;

    if (!container || !isLoggedIn) {
      setModuleScrollProgress(0);
      setActiveModuleIndex(0);
      return;
    }

    const updateScrollState = () => {
      const { scrollLeft, scrollWidth, clientWidth } = container;
      const maxScroll = Math.max(scrollWidth - clientWidth, 1);
      const progress = Math.min(Math.max(scrollLeft / maxScroll, 0), 1);
      const estimatedIndex = Math.round(
        progress * Math.max(totalModules - 1, 0),
      );

      setModuleScrollProgress(progress);
      setActiveModuleIndex(estimatedIndex);
    };

    updateScrollState();
    container.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    return () => {
      container.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [isLoggedIn]);

  useGSAP(
    () => {
      if (!isLoggedIn || typeof window === "undefined") {
        return;
      }

      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      if (reduceMotion) {
        return;
      }

      const hero = heroSectionRef.current;
      const spotlight = spotlightSectionRef.current;
      const courses = coursesSectionRef.current;
      const modules = modulesSectionRef.current;

      if (hero) {
        const heroElements = hero.querySelectorAll(
          ".home-hub-kicker, .home-cinematic-title, .home-cinematic-facts, .home-cinematic-continue",
        );

        gsap.fromTo(
          heroElements,
          { autoAlpha: 0, y: 46 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 1.15,
            ease: "power4.out",
            stagger: 0.14,
            clearProps: "all",
          },
        );

        const backdrop = hero.querySelector(".home-cinematic-backdrop");
        if (backdrop) {
          gsap.fromTo(
            backdrop,
            { scale: 1.22, autoAlpha: 0.68, yPercent: 10 },
            {
              scale: 1,
              autoAlpha: 1,
              yPercent: 0,
              duration: 1.8,
              ease: "power3.out",
              clearProps: "all",
            },
          );

          gsap.to(backdrop, {
            yPercent: -8,
            ease: "none",
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: 0.8,
            },
          });
        }

        gsap.fromTo(
          hero,
          { clipPath: "inset(0 0 14% 0 round 32px)" },
          {
            clipPath: "inset(0 0 0% 0 round 32px)",
            duration: 1.15,
            ease: "power3.out",
          },
        );
      }

      if (spotlight) {
        const spotlightItems = spotlight.querySelectorAll(
          ".home-courses-subheader, .home-access-card, .home-access-carousel-status",
        );

        gsap.fromTo(
          spotlightItems,
          { autoAlpha: 0, y: 46, scale: 0.965 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.95,
            ease: "power4.out",
            stagger: 0.1,
            scrollTrigger: {
              trigger: spotlight,
              start: "top 82%",
              once: true,
            },
            clearProps: "all",
          },
        );
      }

      if (courses) {
        const courseItems = courses.querySelectorAll(
          ".home-course-card, .home-courses-carousel-status",
        );

        gsap.fromTo(
          courseItems,
          { autoAlpha: 0, y: 40, scale: 0.97 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.92,
            ease: "power4.out",
            stagger: 0.09,
            scrollTrigger: {
              trigger: courses,
              start: "top 84%",
              once: true,
            },
            clearProps: "all",
          },
        );
      }

      if (modules) {
        const moduleItems = modules.querySelectorAll(
          ".home-module-card, .home-modules-carousel-status",
        );

        gsap.fromTo(
          moduleItems,
          { autoAlpha: 0, y: 34, scale: 0.975 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.84,
            ease: "power3.out",
            stagger: 0.08,
            scrollTrigger: {
              trigger: modules,
              start: "top 88%",
              once: true,
            },
            clearProps: "all",
          },
        );
      }
    },
    {
      scope: homeRootRef,
      dependencies: [
        isLoggedIn,
        loadingData,
        featuredAccessCards.length,
        featuredCourses.length,
      ],
      revertOnUpdate: true,
    },
  );

  const scrollCourses = (direction: "left" | "right") => {
    const container = coursesScrollRef.current;
    if (!container) return;

    const scrollAmount = Math.min(container.clientWidth * 0.86, 420);
    container.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  const showPreviousAccess = () => {
    setAccessDirection("prev");
    setActiveAccessIndex((current) =>
      current === 0 ? featuredAccessCards.length - 1 : current - 1,
    );
  };

  const showNextAccess = () => {
    setAccessDirection("next");
    setActiveAccessIndex((current) =>
      current === featuredAccessCards.length - 1 ? 0 : current + 1,
    );
  };

  const nextAccessCard =
    featuredAccessCards.length > 1
      ? featuredAccessCards[
          activeAccessIndex === featuredAccessCards.length - 1
            ? 0
            : activeAccessIndex + 1
        ]
      : null;

  const handleAccessDragStart = (clientX: number) => {
    accessDragStartXRef.current = clientX;
    accessDragDeltaXRef.current = 0;
  };

  const handleAccessDragMove = (clientX: number) => {
    if (accessDragStartXRef.current === null) return;
    accessDragDeltaXRef.current = clientX - accessDragStartXRef.current;

    const carousel = accessCarouselRef.current;
    if (!carousel) return;

    const activeCard = carousel.querySelector(
      ".home-access-card.is-active",
    ) as HTMLElement | null;

    if (!activeCard) return;

    const rawDelta = accessDragDeltaXRef.current;
    const resistanceDelta =
      Math.sign(rawDelta) * Math.pow(Math.min(Math.abs(rawDelta), 120), 0.9);
    const limitedDelta = Math.max(Math.min(resistanceDelta * 0.42, 34), -34);
    const scale = 1 - Math.min(Math.abs(limitedDelta) / 700, 0.012);

    activeCard.style.transform = `translateX(${limitedDelta}px) scale(${scale})`;
  };

  const handleAccessDragEnd = () => {
    const deltaX = accessDragDeltaXRef.current;
    const carousel = accessCarouselRef.current;
    const activeCard = carousel?.querySelector(
      ".home-access-card.is-active",
    ) as HTMLElement | null;

    if (activeCard) {
      activeCard.style.transform = "";
    }

    accessDragStartXRef.current = null;
    accessDragDeltaXRef.current = 0;

    if (Math.abs(deltaX) < 46 || featuredAccessCards.length < 2) {
      return;
    }

    if (deltaX < 0) {
      showNextAccess();
      return;
    }

    showPreviousAccess();
  };

  const nextCourse =
    [...featuredCourses]
      .filter((course) => course.progressPercent < 100)
      .sort(
        (current, next) => next.progressPercent - current.progressPercent,
      )[0] ?? null;
  const completedCoursesCount = featuredCourses.filter(
    (course) => course.progressPercent >= 100,
  ).length;
  const mostAdvancedCourse =
    [...featuredCourses].sort(
      (current, next) => next.progressPercent - current.progressPercent,
    )[0] ?? null;
  const heroCourse =
    nextCourse ?? mostAdvancedCourse ?? featuredCourses[0] ?? null;
  if (!isLoggedIn) {
    return (
      <section className="experience-shell">
        <article className="entry-panel glass-panel">
          <span className="section-eyebrow">Entrada</span>
          <h2 className="section-title">Entre na área de membros</h2>
          <p className="section-description">Escolha como entrar.</p>

          <div className="entry-grid">
            <button
              type="button"
              className="entry-card"
              onClick={onLoginDemo}
              disabled={loadingAuth}
            >
              <strong>Login demo</strong>
              <p>Abre a experiência principal.</p>
            </button>

            <button
              type="button"
              className="entry-card"
              onClick={onLoginGuest}
              disabled={loadingAuth}
            >
              <strong>Entrar como visitante</strong>
              <p>Navegue sem documento.</p>
            </button>
          </div>

          <div className="auth-document-row">
            <input
              value={documentInput}
              onChange={(event) => setDocumentInput(event.target.value)}
              className="auth-input"
              placeholder="Entrar com documento cadastrado"
            />
            <button
              type="button"
              className="secondary-button"
              disabled={loadingAuth || !documentInput.trim()}
              onClick={onLoginByDocument}
            >
              Validar documento
            </button>
          </div>

          {authError ? <p className="feedback-error">{authError}</p> : null}
          {pageError ? <p className="feedback-error">{pageError}</p> : null}
        </article>

        <article className="member-overview glass-panel">
          <span className="section-eyebrow">Contexto</span>
          <h2 className="section-title">Visão geral do produto</h2>
          <p className="section-description">Tudo em um só lugar.</p>

          <div className="overview-grid">
            {overviewCards.map((card) => (
              <div key={card.label} className="overview-card">
                <span>{card.label}</span>
                <strong>{card.value}</strong>
                <p>{card.helper}</p>
              </div>
            ))}
          </div>
        </article>
      </section>
    );
  }

  return (
    <>
      <section ref={homeRootRef} className="home-stream-shell">
        <div className="home-main-stack home-stream-main">
          <section
            ref={spotlightSectionRef}
            className="home-courses-panel home-courses-panel-spotlight glass-panel"
          >
            <div className="course-section-header">
              <div>
                <h2 className="section-title">Acessos em destaque</h2>
              </div>
              <div className="home-courses-top-meta">
                <div className="home-courses-badge">
                  <strong>{accessibleProductsCount}</strong>
                  <span>acessos ativos</span>
                </div>
              </div>
            </div>

            {products.length ? (
              <div className="home-courses-subsection">
                <section
                  ref={accessCarouselRef}
                  className="catalog-access-grid"
                >
                  {products.map((product, index) => (
                    <article
                      key={product.id}
                      className={`product-card glass-panel catalog-access-card ${product.hasAccess ? "is-open" : "is-locked"} ${getHomeProductToneClass(product)}`}
                    >
                      {(() => {
                        const artwork = getAccessArtworkSources(product);

                        return (
                          <>
                            <div className="product-card-rank">
                              0{index + 1}
                            </div>
                            <div className="product-card-media catalog-access-banner">
                              {product.banner ? (
                                <img
                                  src={product.banner}
                                  alt={normalizeBrandTitle(product.title)}
                                  className="product-card-image"
                                  loading="lazy"
                                />
                              ) : artwork ? (
                                <picture>
                                  <source
                                    media="(max-width: 640px)"
                                    srcSet={artwork.mobile}
                                  />
                                  <img
                                    src={artwork.desktop}
                                    alt={normalizeBrandTitle(product.title)}
                                    className="product-card-image"
                                    loading="lazy"
                                  />
                                </picture>
                              ) : (
                                <div
                                  className="product-card-image product-card-image-fallback"
                                  aria-hidden="true"
                                  style={{
                                    background: `linear-gradient(145deg, ${product.color}55, rgba(8, 17, 34, 0.82))`,
                                  }}
                                />
                              )}
                              <div className="catalog-access-banner-overlay" />
                              <div className="catalog-access-banner-content">
                                <span className="catalog-access-kicker">
                                  {getHomeProductCategory(product)}
                                </span>
                              </div>
                              <span
                                className={`catalog-access-status-badge ${product.hasAccess ? "is-open" : "is-locked"}`}
                              >
                                <span
                                  className="catalog-access-status-dot"
                                  aria-hidden="true"
                                />
                                {product.hasAccess ? "Liberado" : "Pendente"}
                              </span>
                            </div>
                          </>
                        );
                      })()}

                      <div className="product-card-body product-card-body-rich catalog-access-body">
                        <div className="product-card-header">
                          <div>
                            <h3>{normalizeBrandTitle(product.title)}</h3>
                            <p className="product-card-summary">
                              {getHomeProductTeaser(product)}
                            </p>
                          </div>
                          <span
                            className={
                              product.hasAccess
                                ? "product-state is-open"
                                : "product-state is-locked"
                            }
                          >
                            {product.hasAccess ? "Liberado" : "Pendente"}
                          </span>
                        </div>

                        <p className="product-card-description">
                          {getHomeAccessCopy(product)}
                        </p>

                        <div className="catalog-access-meta-row">
                          <span>{getHomeProductScopeLabel(product)}</span>
                          <span>
                            {product.hasAccess
                              ? "Pronto agora"
                              : "Liberação pendente"}
                          </span>
                        </div>

                        <div className="product-card-actions">
                          <a
                            href={getHomeProductHref(product)}
                            className="primary-button product-card-action"
                            target={
                              getHomeProductHref(product).startsWith("#")
                                ? undefined
                                : "_blank"
                            }
                            rel={
                              getHomeProductHref(product).startsWith("#")
                                ? undefined
                                : "noreferrer"
                            }
                          >
                            {getHomeProductActionLabel(product)}
                          </a>

                          {product.isCourse ? (
                            <a
                              href={`#/curso/${product.id}`}
                              className="secondary-button product-card-action-secondary"
                            >
                              Ver trilha
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  ))}
                </section>

                <div
                  className="home-courses-carousel-status home-access-carousel-status"
                  aria-hidden="true"
                >
                  <div className="home-courses-carousel-track">
                    <span
                      className="home-courses-carousel-fill"
                      style={{
                        width: `${Math.max(
                          products.length > 1
                            ? ((activeAccessIndex + 1) / products.length) * 100
                            : 100,
                          products.length > 1 ? 18 : 100,
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="home-courses-carousel-meta">
                    <span>produtos visíveis</span>
                    <strong>
                      {String(
                        Math.min(activeAccessIndex + 1, products.length),
                      ).padStart(2, "0")}
                      {" / "}
                      {String(products.length).padStart(2, "0")}
                    </strong>
                  </div>
                </div>
              </div>
            ) : null}

            <br />

            <div className="course-section-header home-courses-subheader">
              <div>
                <h3 className="section-title">Cursos</h3>
              </div>
            </div>

            {loadingData ? (
              <PageState
                eyebrow="Cursos"
                title="Carregando trilhas liberadas"
                description="Consultando cursos liberados."
                tone="loading"
              />
            ) : featuredCourses.length ? (
              <div
                ref={coursesSectionRef}
                className="home-courses-carousel-shell"
              >
                <div
                  className="home-courses-edge home-courses-edge-left"
                  aria-hidden="true"
                />
                <div
                  className="home-courses-edge home-courses-edge-right"
                  aria-hidden="true"
                />

                <div
                  ref={coursesScrollRef}
                  className="home-course-grid carousel-scroll"
                >
                  {featuredCourses.map((course, index) => (
                    <article
                      key={course.courseId}
                      className="home-course-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenCourse(course.courseId)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onOpenCourse(course.courseId);
                        }
                      }}
                      style={
                        {
                          "--course-accent": getCourseCoverTheme(course.title)
                            .accent,
                          "--course-secondary": getCourseCoverTheme(
                            course.title,
                          ).secondary,
                          "--course-glow": getCourseCoverTheme(course.title)
                            .glow,
                        } as React.CSSProperties
                      }
                    >
                      <div className="home-course-rank">0{index + 1}</div>
                      <div className="home-course-cover">
                        {course.cover ? (
                          <img
                            src={course.cover}
                            alt={course.title}
                            className="home-course-cover-image"
                            loading="lazy"
                          />
                        ) : null}
                        <div
                          className="home-course-cover-overlay"
                          aria-hidden="true"
                        />
                        <div className="home-course-cover-content">
                          <span className="home-course-cover-chip">
                            Blue Academy
                          </span>
                          <strong>{getCourseInitials(course.title)}</strong>
                          <p>
                            {course.totalModules > 1
                              ? `${course.totalModules} módulos`
                              : "Curso direto"}
                          </p>
                        </div>
                      </div>
                      <div className="home-course-card-header">
                        <div
                          style={{
                            marginBottom: "0.5rem",
                          }}
                        >
                          <span className="dashboard-course-label">
                            Disponível
                          </span>
                          <h3>{course.title}</h3>
                        </div>
                        <div className="home-course-progress-badge">
                          <strong>{course.progressPercent}%</strong>
                          <span>concluído</span>
                        </div>
                      </div>

                      <div
                        className="dashboard-course-meter"
                        aria-hidden="true"
                      >
                        <span style={{ width: `${course.progressPercent}%` }} />
                      </div>

                      <div className="home-course-meta">
                        <span>{course.totalModules} módulos</span>
                        <span>
                          {course.progressPercent > 0 ? "Em andamento" : "Novo"}
                        </span>
                      </div>

                      <div className="home-course-footer">
                        <div className="home-course-footer-copy">
                          <p className="home-course-summary">
                            {course.progressPercent > 0
                              ? "Continuar agora"
                              : "Pronto para abrir"}
                          </p>
                          <span className="home-course-footer-meta">
                            {course.totalLessons} aulas
                          </span>
                        </div>
                        <span className="home-course-cta">Abrir</span>
                      </div>
                    </article>
                  ))}
                </div>

                <div
                  className="home-courses-carousel-status"
                  aria-hidden="true"
                >
                  <div className="home-courses-carousel-track">
                    <span
                      className="home-courses-carousel-fill"
                      style={{
                        width: `${Math.max(courseScrollProgress * 100, featuredCourses.length > 1 ? 18 : 100)}%`,
                      }}
                    />
                  </div>
                  <div className="home-courses-carousel-meta">
                    <span>arraste para explorar</span>
                    <strong>
                      {String(
                        Math.min(activeCourseIndex + 1, featuredCourses.length),
                      ).padStart(2, "0")}
                      {" / "}
                      {String(featuredCourses.length).padStart(2, "0")}
                    </strong>
                  </div>
                </div>
              </div>
            ) : (
              <p className="feedback-note">Nenhum curso liberado no momento.</p>
            )}
          </section>
        </div>

        <article
          ref={heroSectionRef}
          className="home-cinematic-hero glass-panel"
        >
          {heroCourse?.cover ? (
            <img
              src={heroCourse.cover}
              alt={heroCourse.title}
              className="home-cinematic-backdrop"
            />
          ) : null}
          <div className="home-cinematic-overlay" />

          <div className="home-cinematic-content">
            <div className="home-cinematic-facts">
              <span>
                {heroCourse
                  ? `${heroCourse.totalModules} módulos`
                  : `${featuredCourses.length} títulos`}
              </span>
              <span>{accessibleProductsCount} acessos</span>
            </div>

            <article className="home-continue-card home-cinematic-continue">
              <div className="home-continue-media">
                {heroCourse?.cover ? (
                  <img
                    src={heroCourse.cover}
                    alt={heroCourse.title}
                    className="home-continue-media-image"
                  />
                ) : null}
                <div className="home-continue-media-overlay" />
                <div className="home-continue-media-badge">
                  {nextCourse ? "Continue assistindo" : "Pronto para abrir"}
                </div>
              </div>

              <div className="home-continue-copy">
                <span className="dashboard-course-label">
                  {nextCourse ? "Em andamento" : "Próximo acesso"}
                </span>
                <h3>{heroCourse ? heroCourse.title : "Ambiente pronto"}</h3>
                <p>
                  {heroCourse
                    ? `${heroCourse.progressPercent}% concluído`
                    : "Escolha um curso"}
                </p>

                <div className="home-continue-progress" aria-hidden="true">
                  <span
                    style={{ width: `${heroCourse?.progressPercent ?? 0}%` }}
                  />
                </div>
              </div>

              <div className="home-continue-actions">
                <a
                  href={
                    heroCourse ? `#/curso/${heroCourse.courseId}` : "#/curso"
                  }
                  className="primary-button home-continue-primary"
                >
                  {nextCourse ? "Continuar" : "Abrir curso"}
                </a>
                <a
                  href="#/catalogo"
                  className="secondary-button home-continue-secondary"
                >
                  Ver acessos
                </a>
              </div>
            </article>
          </div>
        </article>
      </section>
    </>
  );
};

function normalizeTitle(title: string) {
  return title.length > 42 ? `${title.slice(0, 42)}...` : title;
}

export default HomePage;
