import React, { useEffect, useMemo, useState } from "react";
import Navbar from "./components/Navbar";
import Banner from "./components/Banner";
import Popup from "./components/Popup";
import HomePage from "./pages/HomePage";
import CatalogPage from "./pages/CatalogPage";
import CoursePage from "./pages/CoursePage";
import DashboardPage from "./pages/DashboardPage";
import LoginPage from "./pages/LoginPage";
import ToolsPage from "./pages/ToolsPage";
import AdminPage from "./pages/AdminPage";
import {
  AuthResponse,
  AuthUser,
  CourseModule,
  ProductItem,
  getApiHealth,
  getCourseModules,
  getOnlineUsers,
  getPlanilhaAccess,
  isLocalSessionToken,
  markLessonWatched,
  getProducts,
  getPublicStats,
  getUserStats,
  loginByDocument,
  loginDemo,
  loginGuest,
} from "./services/api";
import type {
  CourseItem,
  CourseProgressSummary,
  DashboardStats,
  PageKey,
  PublicMetrics,
  SelectedLessonState,
} from "./appTypes";
import "./App.css";

const SESSION_STORAGE_KEY = "blueacademy.session";
const MEMBERS_TOKEN_KEY = "bulls:token";
const WATCHED_LESSONS_KEY = "blueacademy.watchedLessons";

const defaultMetrics: PublicMetrics = {
  totalStudents: 0,
  activeStudents: 0,
  onlineUsers: 0,
};

const defaultDashboardStats: DashboardStats = {
  completionPercent: 0,
  watchedLessons: 0,
  totalLessons: 0,
  toolsPercent: 0,
  ownedProducts: 0,
  totalProducts: 0,
};

function loadWatchedLessons() {
  try {
    const raw = window.localStorage.getItem(WATCHED_LESSONS_KEY);
    if (!raw) return [] as number[];
    const parsed = JSON.parse(raw) as number[];
    return Array.isArray(parsed)
      ? parsed.filter((value) => Number.isFinite(value))
      : [];
  } catch {
    return [] as number[];
  }
}

function mapModulesToCourses(modules: CourseModule[]): CourseItem[] {
  return modules.flatMap((module) =>
    module.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      thumbnail:
        lesson.thumbnail_url ||
        module.cover_url ||
        "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=900&q=80",
      subtitle: module.title,
    })),
  );
}

function getProductActionLabel(product: ProductItem) {
  if (product.hasAccess)
    return product.isCourse ? "Abrir curso" : "Acessar agora";
  if (product.requiresExternalSignup) return "Fazer cadastro";
  if (product.checkoutUrl) return "Comprar acesso";
  return "Ver detalhes";
}

function getEmbedVideoUrl(url: string) {
  if (!url) return "";
  if (url.includes("player.vimeo.com")) return url;

  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (!vimeoMatch) return url;

  return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
}

function getPageFromHash(hash: string): PageKey {
  const normalized = hash.replace(/^#\/?/, "").trim().toLowerCase();
  if (!normalized) return "login";
  if (normalized === "admin" || normalized.startsWith("admin/")) return "admin";
  if (normalized === "curso" || normalized.startsWith("curso/")) return "curso";
  if (normalized === "login") return "login";
  if (normalized === "catalogo") return "catalogo";
  if (normalized === "dashboard") return "home";
  if (normalized === "ferramentas") return "ferramentas";
  return "home";
}

function getCourseIdFromHash(hash: string) {
  const normalized = hash.replace(/^#\/?/, "").trim();
  const [page, courseId] = normalized.split("/");
  if (page?.toLowerCase() !== "curso") return null;
  return courseId?.trim() || null;
}

const App: React.FC = () => {
  const [showPopup, setShowPopup] = useState(false);
  const [apiStatus, setApiStatus] = useState<"checking" | "online" | "offline">(
    "checking",
  );
  const [databaseStatus, setDatabaseStatus] = useState("desconhecido");
  const [documentInput, setDocumentInput] = useState("");
  const [session, setSession] = useState<AuthResponse | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [metrics, setMetrics] = useState<PublicMetrics>(defaultMetrics);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats>(
    defaultDashboardStats,
  );
  const [courseModules, setCourseModules] = useState<
    Record<string, CourseModule[]>
  >({});
  const [selectedLesson, setSelectedLesson] =
    useState<SelectedLessonState | null>(null);
  const [watchedLessonIds, setWatchedLessonIds] =
    useState<number[]>(loadWatchedLessons);
  const [currentPage, setCurrentPage] = useState<PageKey>(() =>
    getPageFromHash(window.location.hash),
  );
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [authTransitionActive, setAuthTransitionActive] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [authError, setAuthError] = useState("");
  const [pageError, setPageError] = useState("");
  const [hasPlanilhaAccess, setHasPlanilhaAccess] = useState<boolean | null>(
    null,
  );
  const [loadingPlanilhaAccess, setLoadingPlanilhaAccess] = useState(false);
  const [planilhaError, setPlanilhaError] = useState("");

  useEffect(() => {
    const stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored) as AuthResponse;
      if (parsed?.token && parsed?.user) {
        setSession(parsed);
      }
    } catch {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, []);

  function persistSession(nextSession: AuthResponse) {
    setSession(nextSession);
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(nextSession),
    );
    window.localStorage.setItem(MEMBERS_TOKEN_KEY, nextSession.token);
  }

  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash.replace(/^#\/?/, "").trim().toLowerCase() === "dashboard") {
        window.location.hash = "/home";
        return;
      }

      setCurrentPage(getPageFromHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      WATCHED_LESSONS_KEY,
      JSON.stringify(watchedLessonIds),
    );
  }, [watchedLessonIds]);

  useEffect(() => {
    if (!window.location.hash) {
      window.location.hash = "/login";
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    getApiHealth(controller.signal)
      .then((data) => {
        setApiStatus(data.status === "ok" ? "online" : "offline");
        setDatabaseStatus(data.database || "desconhecido");
      })
      .catch(() => {
        setApiStatus("offline");
        setDatabaseStatus("indisponivel");
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadAppData() {
      setLoadingData(true);
      setPageError("");

      try {
        const [publicStats, onlineStats] = await Promise.all([
          getPublicStats(),
          getOnlineUsers(),
        ]);

        if (!cancelled) {
          setMetrics({
            totalStudents: publicStats.totalStudents,
            activeStudents: publicStats.activeStudents,
            onlineUsers: onlineStats.onlineUsers,
          });
        }

        if (!session?.token) {
          if (!cancelled) {
            setProducts([]);
            setCourseModules({});
            setDashboardStats(defaultDashboardStats);
            setSelectedLesson(null);
          }
          return;
        }

        const productsResponse = await getProducts(session.token);
        const courseProducts = productsResponse.products.filter(
          (product) => product.isCourse,
        );
        const modulesResults = await Promise.allSettled(
          courseProducts.map(async (course) => {
            const modulesResponse = await getCourseModules(
              course.id,
              session.token,
            );
            return [
              course.id,
              {
                modules: modulesResponse.modules,
                watchedLessonIds: modulesResponse.watchedLessonIds || [],
              },
            ] as const;
          }),
        );

        if (!cancelled) {
          const modulesEntries = modulesResults
            .filter(
              (
                result,
              ): result is PromiseFulfilledResult<
                readonly [
                  string,
                  {
                    modules: CourseModule[];
                    watchedLessonIds: number[];
                  },
                ]
              > => result.status === "fulfilled",
            )
            .map((result) => result.value);
          const nextModules = Object.fromEntries(
            modulesEntries.map(([courseId, value]) => [
              courseId,
              value.modules,
            ]),
          );
          const watchedFromApi = modulesEntries.flatMap(
            ([, value]) => value.watchedLessonIds,
          );
          setProducts(productsResponse.products);
          setCourseModules(nextModules);
          setWatchedLessonIds((current) =>
            Array.from(new Set([...current, ...watchedFromApi])),
          );

          if (!selectedLesson) {
            const firstCourse = courseProducts[0];
            const firstModule = firstCourse
              ? nextModules[firstCourse.id]?.[0]
              : null;
            const firstLesson = firstModule?.lessons?.[0];

            if (firstCourse && firstModule && firstLesson) {
              setSelectedLesson({
                courseId: firstCourse.id,
                courseTitle: firstCourse.title,
                moduleTitle: firstModule.title,
                lesson: firstLesson,
              });
            }
          }
        }

        try {
          const userStats = await getUserStats(session.token);
          if (!cancelled) {
            setDashboardStats(userStats);
          }
        } catch {
          if (!cancelled) {
            setDashboardStats(defaultDashboardStats);
          }
        }
      } catch (error) {
        if (!cancelled) {
          if (session?.token && isLocalSessionToken(session.token)) {
            setProducts([]);
            setCourseModules({});
            setDashboardStats(defaultDashboardStats);
            setSelectedLesson(null);
            setPageError("");
          } else {
            setPageError(
              error instanceof Error ? error.message : "Erro ao carregar dados",
            );
          }
        }
      } finally {
        if (!cancelled) {
          setLoadingData(false);
        }
      }
    }

    loadAppData();

    return () => {
      cancelled = true;
    };
  }, [session]);

  const liveProduct = useMemo(
    () => products.find((product) => product.id === "vip") || null,
    [products],
  );

  const accessibleCourses = useMemo(
    () => products.filter((product) => product.isCourse && product.hasAccess),
    [products],
  );

  const planilhaProduct = useMemo(
    () =>
      products.find((product) => {
        const targets = [
          product.accessUrl,
          product.productUrl,
          product.checkoutUrl,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return targets.includes("/acesso/planilha");
      }) || null,
    [products],
  );

  const overviewCards = useMemo(
    () => [
      {
        label: "Progresso das aulas",
        value: `${dashboardStats.completionPercent}%`,
        helper: `${dashboardStats.watchedLessons} de ${dashboardStats.totalLessons} aulas assistidas`,
      },
      {
        label: "Ferramentas liberadas",
        value: `${dashboardStats.toolsPercent}%`,
        helper: `${dashboardStats.ownedProducts} de ${dashboardStats.totalProducts} acessos ativos`,
      },
      {
        label: "Pessoas online agora",
        value: `${metrics.onlineUsers}`,
        helper: "contador sincronizado pela API",
      },
    ],
    [dashboardStats, metrics.onlineUsers],
  );

  async function handleAuth(
    action: () => Promise<AuthResponse>,
    options?: { animate?: boolean },
  ) {
    setLoadingAuth(true);
    setAuthError("");

    try {
      const nextSession = await action();
      const shouldAnimate = options?.animate ?? true;

      if (shouldAnimate) {
        setAuthTransitionActive(true);
        window.setTimeout(() => {
          persistSession(nextSession);
          window.location.hash = "/home";
          window.setTimeout(() => {
            setAuthTransitionActive(false);
          }, 260);
        }, 180);
      } else {
        persistSession(nextSession);
        window.location.hash = "/home";
      }
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Não foi possível autenticar",
      );
    } finally {
      setLoadingAuth(false);
    }
  }

  function logout() {
    setSession(null);
    setProducts([]);
    setCourseModules({});
    setDashboardStats(defaultDashboardStats);
    setSelectedLesson(null);
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    window.localStorage.removeItem(MEMBERS_TOKEN_KEY);
    window.location.hash = "/login";
  }

  function handleSelectLesson(
    courseId: string,
    courseTitle: string,
    lessonId: number,
  ) {
    const modules = courseModules[courseId] || [];

    for (const module of modules) {
      const lesson = module.lessons.find((item) => item.id === lessonId);
      if (lesson) {
        setSelectedLesson({
          courseId,
          courseTitle,
          moduleTitle: module.title,
          lesson,
        });
        setWatchedLessonIds((current) =>
          current.includes(lesson.id) ? current : [...current, lesson.id],
        );

        if (session?.token) {
          markLessonWatched(lesson.id, session.token).catch(() => {
            // Mantemos o progresso local se o backend não conseguir persistir.
          });
        }

        window.location.hash = `/curso/${courseId}`;
        break;
      }
    }
  }

  function openCourseById(courseId: string) {
    if (!courseId) return;

    const course = accessibleCourses.find((item) => item.id === courseId);
    const modules = courseModules[courseId] || [];
    const firstLesson = modules[0]?.lessons?.[0];

    if (course && firstLesson) {
      handleSelectLesson(course.id, course.title, firstLesson.id);
      return;
    }

    window.location.hash = `/curso/${courseId}`;
  }

  useEffect(() => {
    let cancelled = false;

    async function loadPlanilhaAccess() {
      if (!session?.token) {
        setHasPlanilhaAccess(null);
        setPlanilhaError("");
        return;
      }

      setLoadingPlanilhaAccess(true);
      setPlanilhaError("");

      try {
        const response = await getPlanilhaAccess(session.token);
        if (!cancelled) {
          setHasPlanilhaAccess(response.hasAccess);
        }
      } catch (error) {
        if (!cancelled) {
          setHasPlanilhaAccess(false);
          setPlanilhaError(
            error instanceof Error
              ? error.message
              : "Não foi possível validar a planilha",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingPlanilhaAccess(false);
        }
      }
    }

    loadPlanilhaAccess();

    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    if (!session?.token && currentPage !== "login" && currentPage !== "admin") {
      window.location.hash = "/login";
    }
  }, [currentPage, session]);

  const selectedCourseModules = selectedLesson
    ? courseModules[selectedLesson.courseId] || []
    : [];

  const selectedCourseLessonList = selectedCourseModules.flatMap((module) =>
    module.lessons.map((lesson) => ({
      courseId: selectedLesson?.courseId || "",
      courseTitle: selectedLesson?.courseTitle || "",
      moduleTitle: module.title,
      lesson,
    })),
  );

  const selectedLessonIndex = selectedLesson
    ? selectedCourseLessonList.findIndex(
        (item) => item.lesson.id === selectedLesson.lesson.id,
      )
    : -1;

  const previousLesson =
    selectedLessonIndex > 0
      ? selectedCourseLessonList[selectedLessonIndex - 1]
      : null;
  const nextLesson =
    selectedLessonIndex >= 0 &&
    selectedLessonIndex < selectedCourseLessonList.length - 1
      ? selectedCourseLessonList[selectedLessonIndex + 1]
      : null;

  const watchedLessonsSet = useMemo(
    () => new Set(watchedLessonIds.map((value) => Number(value))),
    [watchedLessonIds],
  );

  const courseProgressList = useMemo<CourseProgressSummary[]>(
    () =>
      accessibleCourses.map((course) => {
        const modules = courseModules[course.id] || [];
        const allLessons = modules.flatMap((module) => module.lessons);
        const watchedCount = allLessons.reduce(
          (total, lesson) => total + (watchedLessonsSet.has(lesson.id) ? 1 : 0),
          0,
        );
        const totalLessons = allLessons.length;
        const progressPercent = totalLessons
          ? Math.round((watchedCount / totalLessons) * 100)
          : 0;
        const cover =
          allLessons.find((lesson) => lesson.thumbnail_url)?.thumbnail_url ||
          modules.find((module) => module.cover_url)?.cover_url ||
          undefined;

        return {
          courseId: course.id,
          title: course.title,
          cover,
          totalLessons,
          watchedLessons: watchedCount,
          progressPercent,
          totalModules: modules.length,
        };
      }),
    [accessibleCourses, courseModules, watchedLessonsSet],
  );

  useEffect(() => {
    if (currentPage !== "curso" || loadingData || !accessibleCourses.length) return;

    const courseIdFromHash = getCourseIdFromHash(window.location.hash);
    if (!courseIdFromHash) return;

    const course = accessibleCourses.find((item) => item.id === courseIdFromHash);
    if (!course) return;

    if (selectedLesson?.courseId === courseIdFromHash) return;

    const modules = courseModules[courseIdFromHash] || [];
    const firstLesson = modules[0]?.lessons?.[0];
    if (!firstLesson) return;

    setSelectedLesson({
      courseId: course.id,
      courseTitle: course.title,
      moduleTitle: modules[0].title,
      lesson: firstLesson,
    });
  }, [
    accessibleCourses,
    courseModules,
    currentPage,
    loadingData,
    selectedLesson?.courseId,
  ]);

  const isLoggedIn = Boolean(session?.token);
  const sessionUser: AuthUser | null = session?.user || null;
  const isLoginPage = currentPage === "login";
  const isAdminPage = currentPage === "admin";
  const isHomePage = currentPage === "home";
  const isInternalPage = isLoggedIn && !isLoginPage && !isHomePage && !isAdminPage;

  return (
    <div
      className={`app-shell ${
        isLoggedIn && isHomePage ? "has-immersive-hero" : ""
      }`}
    >
      <div
        className={`auth-transition-overlay ${authTransitionActive ? "is-active" : ""}`}
        aria-hidden={!authTransitionActive}
      >
        <div className="auth-transition-copy">
          <span className="auth-transition-loader" aria-hidden="true" />
        </div>
      </div>
      {showPopup && (
        <Popup
          onClose={() => setShowPopup(false)}
          liveUrl={liveProduct?.accessUrl}
        />
      )}
      {!isLoginPage && !isAdminPage ? (
        <Navbar
          userName={sessionUser?.name}
          primaryLabel={isLoggedIn ? "Sair" : "Entrar"}
          onPrimaryAction={
            isLoggedIn ? logout : () => (window.location.hash = "/login")
          }
          currentPage={currentPage}
          isLoggedIn={isLoggedIn}
        />
      ) : null}
      {isLoggedIn && isHomePage ? (
        <Banner
          onlineUsers={metrics.onlineUsers}
          totalStudents={metrics.totalStudents}
          activeStudents={metrics.activeStudents}
          liveUrl={liveProduct?.accessUrl}
          userName={sessionUser?.name}
        />
      ) : null}

      <main
        id="page-content-start"
        className={`main-content ${isLoginPage ? "is-login" : ""} ${isInternalPage ? "is-internal" : ""}`}
      >
        {currentPage === "login" && (
          <LoginPage
            loadingAuth={loadingAuth}
            authError={authError}
            documentInput={documentInput}
            setDocumentInput={setDocumentInput}
            onLoginDemo={() => handleAuth(loginDemo, { animate: true })}
            onLoginGuest={() => handleAuth(loginGuest, { animate: true })}
            onLoginByDocument={() =>
              handleAuth(() => loginByDocument(documentInput.trim()), {
                animate: true,
              })
            }
            metrics={metrics}
            apiStatus={apiStatus}
            databaseStatus={databaseStatus}
          />
        )}

        {currentPage === "admin" && <AdminPage />}

        {currentPage === "home" && isLoggedIn && (
          <HomePage
            isLoggedIn={isLoggedIn}
            loadingAuth={loadingAuth}
            authError={authError}
            pageError={pageError}
            documentInput={documentInput}
            setDocumentInput={setDocumentInput}
            onLoginDemo={() => handleAuth(loginDemo)}
            onLoginGuest={() => handleAuth(loginGuest)}
            onLoginByDocument={() =>
              handleAuth(() => loginByDocument(documentInput.trim()))
            }
            overviewCards={overviewCards}
            userName={sessionUser?.name}
            featuredCourses={courseProgressList}
            products={products}
            onOpenCourse={openCourseById}
            accessibleProductsCount={
              products.filter((product) => product.hasAccess).length
            }
            loadingData={loadingData}
          />
        )}

        {currentPage === "catalogo" && isLoggedIn && (
          <CatalogPage
            products={products}
            getProductActionLabel={getProductActionLabel}
            loadingData={loadingData}
            pageError={pageError}
          />
        )}

        {currentPage === "curso" && isLoggedIn && (
          <CoursePage
            accessibleCourses={accessibleCourses}
            courseModules={courseModules}
            selectedLesson={selectedLesson}
            selectedCourseModules={selectedCourseModules}
            selectedCourseLessonList={selectedCourseLessonList}
            selectedLessonIndex={selectedLessonIndex}
            previousLesson={previousLesson}
            nextLesson={nextLesson}
            watchedLessonsSet={watchedLessonsSet}
            mapModulesToCourses={mapModulesToCourses}
            handleSelectLesson={handleSelectLesson}
            getEmbedVideoUrl={getEmbedVideoUrl}
            loadingData={loadingData}
            pageError={pageError}
          />
        )}

        {currentPage === "dashboard" && isLoggedIn && (
          <DashboardPage
            overviewCards={overviewCards}
            courseProgressList={courseProgressList}
            products={products}
            planilhaProduct={planilhaProduct}
            userName={sessionUser?.name}
            metrics={metrics}
            accessibleProductsCount={
              products.filter((product) => product.hasAccess).length
            }
            isLoggedIn={isLoggedIn}
            loadingData={loadingData}
            pageError={pageError}
          />
        )}

        {currentPage === "ferramentas" && isLoggedIn && (
          <ToolsPage
            planilhaProduct={planilhaProduct}
            planilhaUrl="http://localhost:3002/acesso/planilha/"
            hasPlanilhaAccess={hasPlanilhaAccess}
            loadingPlanilhaAccess={loadingPlanilhaAccess}
            planilhaError={planilhaError}
            token={session?.token || ""}
          />
        )}
      </main>
    </div>
  );
};

export default App;
