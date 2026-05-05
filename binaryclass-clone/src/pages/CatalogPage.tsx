import React, { useEffect, useMemo, useRef, useState } from "react";
import PageState from "../components/PageState";
import type { ProductItem } from "../services/api";

interface CatalogPageProps {
  products: ProductItem[];
  getProductActionLabel: (product: ProductItem) => string;
  loadingData: boolean;
  pageError: string;
}

function normalizeBrandTitle(value: string) {
  return value.replace(/bulls ia/gi, "Blue Capital");
}

function getCatalogArtworkSources(product: ProductItem) {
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

function getCatalogPanelCopy(product: ProductItem) {
  if (product.isCourse) {
    return product.hasAccess ? "Curso liberado." : "Libere para assistir.";
  }

  if (/vip|comunidade/i.test(product.title)) {
    return product.hasAccess ? "Comunidade pronta." : "Entrada pendente.";
  }

  if (/gerenciador|banca|planilha/i.test(product.title)) {
    return product.hasAccess ? "Ferramenta pronta." : "Ative para usar.";
  }

  if (/bulls ia|blue capital/i.test(product.title)) {
    return product.hasAccess ? "Premium liberado." : "Libere o premium.";
  }

  return product.hasAccess ? "Acesso disponível." : "Aguardando liberação.";
}

const CatalogPage: React.FC<CatalogPageProps> = ({
  products,
  getProductActionLabel,
  loadingData,
  pageError,
}) => {
  const insightScrollRef = useRef<HTMLElement>(null);
  const accessScrollRef = useRef<HTMLElement>(null);
  const [insightScrollProgress, setInsightScrollProgress] = useState(0);
  const [activeInsightIndex, setActiveInsightIndex] = useState(0);
  const [accessScrollProgress, setAccessScrollProgress] = useState(0);
  const [activeAccessIndex, setActiveAccessIndex] = useState(0);

  const accessibleCount = products.filter(
    (product) => product.hasAccess,
  ).length;
  const courseCount = products.filter((product) => product.isCourse).length;
  const pendingCount = products.filter((product) => !product.hasAccess).length;
  const vipCount = products.filter((product) =>
    /vip|comunidade/i.test(product.title),
  ).length;
  const accessibleProducts = products.filter((product) => product.hasAccess);
  const lockedProducts = products.filter((product) => !product.hasAccess);

  const groupedPreview = useMemo(
    () => ({
      cursos: products.filter((product) => product.isCourse).length,
      ferramentas: products.filter((product) =>
        /gerenciador|banca|planilha/i.test(product.title),
      ).length,
      comunidade: products.filter((product) =>
        /vip|comunidade/i.test(product.title),
      ).length,
      premium: products.filter((product) =>
        /bulls ia|blue capital/i.test(product.title),
      ).length,
    }),
    [products],
  );

  const nextUnlockProduct = useMemo(
    () =>
      lockedProducts.find((product) =>
        /vip|comunidade|bulls ia|blue capital/i.test(product.title),
      ) ||
      lockedProducts[0] ||
      null,
    [lockedProducts],
  );

  useEffect(() => {
    const container = insightScrollRef.current;
    const totalInsights = 2;

    if (!container || loadingData || pageError || !products.length) {
      setInsightScrollProgress(0);
      setActiveInsightIndex(0);
      return;
    }

    const updateScrollState = () => {
      const { scrollLeft, scrollWidth, clientWidth } = container;
      const maxScroll = Math.max(scrollWidth - clientWidth, 1);
      const progress = Math.min(Math.max(scrollLeft / maxScroll, 0), 1);
      const estimatedIndex = Math.round(
        progress * Math.max(totalInsights - 1, 0),
      );

      setInsightScrollProgress(progress);
      setActiveInsightIndex(estimatedIndex);
    };

    updateScrollState();
    container.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    return () => {
      container.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [loadingData, pageError, products.length]);

  useEffect(() => {
    const container = accessScrollRef.current;

    if (!container || loadingData || pageError || !products.length) {
      setAccessScrollProgress(0);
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

      setAccessScrollProgress(progress);
      setActiveAccessIndex(estimatedIndex);
    };

    updateScrollState();
    container.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    return () => {
      container.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [loadingData, pageError, products.length]);

  function getProductCategory(product: ProductItem) {
    if (product.isCourse) return "Curso";
    if (/vip|comunidade/i.test(product.title)) return "Comunidade";
    if (/gerenciador|banca|planilha/i.test(product.title)) return "Ferramenta";
    if (product.isOffer) return "Oferta";
    return "Produto";
  }

  function getProductSummary(product: ProductItem) {
    if (product.hasAccess && product.isCourse) return "Pronto para assistir.";
    if (product.hasAccess) return "Pronto para abrir.";
    if (product.requiresExternalSignup) return "Depende de cadastro externo.";
    if (product.checkoutUrl) return "Liberação pendente.";
    return "Aguardando.";
  }

  function getProductHref(product: ProductItem) {
    if (product.isCourse) return `#/curso/${product.id}`;
    if (product.productUrl?.includes("/acesso/planilha"))
      return "#/ferramentas";
    return (
      product.accessUrl ||
      product.productUrl ||
      product.checkoutUrl ||
      "#/catalogo"
    );
  }

  function getProductScopeLabel(product: ProductItem) {
    if (product.isCourse) return "Curso";
    if (/gerenciador|banca|planilha/i.test(product.title)) return "Ferramenta";
    if (/vip|comunidade/i.test(product.title)) return "Comunidade";
    if (/bulls ia|blue capital/i.test(product.title)) return "Premium";
    return product.isGlobal ? "Global" : "Condicional";
  }

  function getProductToneClass(product: ProductItem) {
    if (/bulls ia|blue capital/i.test(product.title)) return "is-premium";
    if (product.isCourse) return "is-course";
    if (/gerenciador|banca|planilha/i.test(product.title)) return "is-tool";
    if (/vip|comunidade/i.test(product.title)) return "is-community";
    return "is-default";
  }

  function getProductTeaser(product: ProductItem) {
    if (product.isCourse) return "Trilha pronta";
    if (/vip|comunidade/i.test(product.title)) return "Comunidade ativa";
    if (/gerenciador|banca|planilha/i.test(product.title))
      return "Ferramenta ao vivo";
    if (/bulls ia|blue capital/i.test(product.title)) return "Ambiente premium";
    return "Acesso liberado";
  }

  return (
    <>
      <section className="catalog-premium-shell">
        <aside className="catalog-side-rail glass-panel">
          <div className="catalog-side-copy">
            <span className="section-eyebrow">Catálogo</span>

            <p className="section-description">Tudo em um só lugar.</p>
          </div>

          <div className="catalog-side-stats">
            <article className="catalog-side-stat">
              <span>Liberados</span>
              <strong>{accessibleCount}</strong>
              <p>ativos</p>
            </article>
            <article className="catalog-side-stat">
              <span>Cursos</span>
              <strong>{courseCount}</strong>
              <p>trilhas</p>
            </article>
            <article className="catalog-side-stat">
              <span>Pendentes</span>
              <strong>{pendingCount}</strong>
              <p>esperando</p>
            </article>
            <article className="catalog-side-stat">
              <span>Premium</span>
              <strong>{vipCount}</strong>
              <p>vip</p>
            </article>
          </div>
        </aside>

        <div className="catalog-main-stack">
          {loadingData ? (
            <PageState
              eyebrow="Catálogo"
              title="Carregando produtos"
              description="Consultando produtos e acessos."
              tone="loading"
            />
          ) : pageError ? (
            <PageState
              eyebrow="Catálogo"
              title="Não foi possível montar o catálogo"
              description={pageError}
              tone="error"
              actionHref="#/home"
              actionLabel="Voltar para home"
            />
          ) : !products.length ? (
            <PageState
              eyebrow="Catálogo"
              title="Nenhum produto apareceu para esta conta"
              description="Nenhum item visível para esta conta."
            />
          ) : (
            <section ref={accessScrollRef} className="catalog-access-grid">
              {products.map((product, index) => (
                <article
                  key={product.id}
                  className={`product-card glass-panel catalog-access-card ${product.hasAccess ? "is-open" : "is-locked"} ${getProductToneClass(product)}`}
                >
                  {(() => {
                    const artwork = getCatalogArtworkSources(product);

                    return (
                      <>
                        <div className="product-card-rank">0{index + 1}</div>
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
                              {getProductCategory(product)}
                            </span>
                          </div>
                          <span
                            className={`catalog-access-status-badge ${
                              product.hasAccess ? "is-open" : "is-locked"
                            }`}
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
                          {getProductTeaser(product)}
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
                      {getCatalogPanelCopy(product)}
                    </p>

                    <div className="catalog-access-meta-row">
                      <span>{getProductScopeLabel(product)}</span>
                      <span>
                        {product.hasAccess
                          ? "Pronto agora"
                          : "Liberação pendente"}
                      </span>
                    </div>

                    <div className="product-card-actions">
                      <a
                        href={getProductHref(product)}
                        className="primary-button product-card-action"
                        target={
                          getProductHref(product).startsWith("#")
                            ? undefined
                            : "_blank"
                        }
                        rel={
                          getProductHref(product).startsWith("#")
                            ? undefined
                            : "noreferrer"
                        }
                      >
                        {getProductActionLabel(product)}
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
          )}

          {!loadingData && !pageError && products.length ? (
            <div
              className="home-courses-carousel-status catalog-carousel-status"
              aria-hidden="true"
            >
              <div className="home-courses-carousel-track">
                <span
                  className="home-courses-carousel-fill"
                  style={{
                    width: `${Math.max(accessScrollProgress * 100, products.length > 1 ? 18 : 100)}%`,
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
          ) : null}
        </div>
      </section>
    </>
  );
};

export default CatalogPage;
