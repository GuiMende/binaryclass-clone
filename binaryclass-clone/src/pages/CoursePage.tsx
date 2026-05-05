import React from "react";
import CourseCarousel from "../components/CourseCarousel";
import PageState from "../components/PageState";
import type { CourseModule, LessonItem, ProductItem } from "../services/api";
import type { CourseItem, SelectedLessonState } from "../appTypes";

interface LessonLink {
  courseId: string;
  courseTitle: string;
  moduleTitle: string;
  lesson: LessonItem;
}

interface CoursePageProps {
  accessibleCourses: ProductItem[];
  courseModules: Record<string, CourseModule[]>;
  selectedLesson: SelectedLessonState | null;
  selectedCourseModules: CourseModule[];
  selectedCourseLessonList: LessonLink[];
  selectedLessonIndex: number;
  previousLesson: LessonLink | null;
  nextLesson: LessonLink | null;
  watchedLessonsSet: Set<number>;
  mapModulesToCourses: (modules: CourseModule[]) => CourseItem[];
  handleSelectLesson: (
    courseId: string,
    courseTitle: string,
    lessonId: number,
  ) => void;
  getEmbedVideoUrl: (url: string) => string;
  loadingData: boolean;
  pageError: string;
}

const CoursePage: React.FC<CoursePageProps> = ({
  accessibleCourses,
  courseModules,
  selectedLesson,
  selectedCourseModules,
  selectedCourseLessonList,
  selectedLessonIndex,
  previousLesson,
  nextLesson,
  watchedLessonsSet,
  mapModulesToCourses,
  handleSelectLesson,
  getEmbedVideoUrl,
  loadingData,
  pageError,
}) => {
  const totalLessonsLoaded = accessibleCourses.reduce(
    (total, course) =>
      total +
      (courseModules[course.id] || []).reduce(
        (moduleTotal, module) => moduleTotal + module.lessons.length,
        0,
      ),
    0,
  );

  const activeCourseProgress = selectedLesson
    ? (() => {
        const totalLessons = selectedCourseLessonList.length;
        const watchedCount = selectedCourseLessonList.filter((item) =>
          watchedLessonsSet.has(item.lesson.id),
        ).length;
        const percent = totalLessons
          ? Math.round((watchedCount / totalLessons) * 100)
          : 0;

        return {
          watchedCount,
          totalLessons,
          percent,
        };
      })()
    : null;

  const totalModulesLoaded = accessibleCourses.reduce(
    (total, course) => total + (courseModules[course.id] || []).length,
    0,
  );
  const watchedLessonsCount = accessibleCourses.reduce(
    (total, course) =>
      total +
      (courseModules[course.id] || []).reduce(
        (moduleTotal, module) =>
          moduleTotal +
          module.lessons.filter((lesson) => watchedLessonsSet.has(lesson.id))
            .length,
        0,
      ),
    0,
  );
  const globalProgressPercent = totalLessonsLoaded
    ? Math.round((watchedLessonsCount / totalLessonsLoaded) * 100)
    : 0;
  const currentCourseModulesCount = selectedCourseModules.length;
  const currentCourseLessonsCount = selectedCourseLessonList.length;

  return (
    <>
      <section className="courses-premium-shell">
        <aside className="courses-side-rail glass-panel">
          <span className="courses-profile-pill">
            {selectedLesson ? selectedLesson.courseTitle : "Escolha um curso"}
          </span>
        </aside>

        <div className="courses-main-stack">
          {/*
          <section className="courses-hero glass-panel">
            <div className="courses-hero-copy">
              <span className="section-eyebrow">Cursos</span>
              <p className="section-description">
                Cursos, módulos e player no mesmo fluxo.
              </p>

              <div className="courses-hero-pills">
                <span>Player</span>
                <span>Trilhas</span>
                <span>Materiais</span>
              </div>
            </div>

            <div className="courses-summary-grid">
              <div className="courses-summary-card is-accent">
                <span>Curso ativo</span>
                <strong>
                  {selectedLesson ? selectedLesson.courseTitle : "Nenhum"}
                </strong>
              </div>
              <div className="courses-summary-card">
                <span>Módulos do curso</span>
                <strong>
                  {currentCourseModulesCount || totalModulesLoaded}
                </strong>
              </div>
              <div className="courses-summary-card">
                <span>Aulas na trilha</span>
                <strong>
                  {currentCourseLessonsCount || totalLessonsLoaded}
                </strong>
              </div>
            </div>
          </section>*/}
          {/*
          {loadingData ? (
            <PageState
              eyebrow="Cursos"
              title="Carregando cursos e módulos"
              description="Estamos consultando a API para montar as trilhas, o player e o progresso das aulas."
              tone="loading"
            />
          ) : null}

          {!loadingData && pageError ? (
            <PageState
              eyebrow="Cursos"
              title="Não foi possível carregar o ambiente de estudos"
              description={pageError}
              tone="error"
              actionHref="#/home"
              actionLabel="Voltar para home"
            />
          ) : null}

          {!loadingData && !pageError && !accessibleCourses.length ? (
            <PageState
              eyebrow="Cursos"
              title="Nenhum curso liberado apareceu para esta conta"
              description="Nenhum curso apareceu para esta conta no momento."
              actionHref="#/catalogo"
              actionLabel="Abrir catálogo"
            />
          ) : null}

          {!loadingData &&
            !pageError &&
            accessibleCourses.map((course) => {
              const modules = courseModules[course.id] || [];
              const courseItems = mapModulesToCourses(modules).map((item) => ({
                ...item,
                subtitle: watchedLessonsSet.has(item.id)
                  ? `${item.subtitle || "Módulo"} · assistida`
                  : item.subtitle,
              }));
              const watchedCount = modules
                .flatMap((module) => module.lessons)
                .filter((lesson) => watchedLessonsSet.has(lesson.id)).length;
              const totalCount = modules.flatMap(
                (module) => module.lessons,
              ).length;

              return (
                <CourseCarousel
                  key={course.id}
                  eyebrow={course.badge}
                  title={course.title}
                  description={
                    modules.length
                      ? `${modules.length} modulos · ${watchedCount}/${totalCount} aulas assistidas`
                      : "Aguardando a trilha completa."
                  }
                  courses={courseItems}
                  emptyMessage="As aulas vão aparecer aqui quando a trilha estiver pronta."
                  onSelectCourse={(courseItem) =>
                    handleSelectLesson(course.id, course.title, courseItem.id)
                  }
                />
              );
            })}*/}

          {!loadingData && !pageError && selectedLesson ? (
            <section
              className="lesson-shell glass-panel"
              style={{ paddingBottom: "4rem" }}
            >
              <div className="lesson-shell-header">
                <div>
                  <span className="section-eyebrow">Curso selecionado</span>
                  <h2 className="section-title">
                    {selectedLesson.lesson.title}
                  </h2>
                  <p className="section-description">
                    {selectedLesson.courseTitle} · {selectedLesson.moduleTitle}
                  </p>
                </div>
                <div className="lesson-progress-pill">
                  {selectedCourseLessonList.length
                    ? `${selectedLessonIndex + 1} de ${selectedCourseLessonList.length} aulas`
                    : "Sem trilha"}
                </div>
              </div>

              <div className="lesson-grid">
                <div className="lesson-player-wrap">
                  <div className="lesson-player-frame">
                    <iframe
                      className="lesson-player"
                      src={getEmbedVideoUrl(selectedLesson.lesson.video_url)}
                      title={selectedLesson.lesson.title}
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>

                <aside className="lesson-sidebar">
                  <div className="lesson-copy lesson-copy-nav">
                    <h3>Navegação do curso</h3>
                    <div className="lesson-nav-actions">
                      <button
                        type="button"
                        className="secondary-button lesson-nav-button lesson-nav-button-secondary"
                        disabled={!previousLesson}
                        onClick={() =>
                          previousLesson &&
                          handleSelectLesson(
                            previousLesson.courseId,
                            previousLesson.courseTitle,
                            previousLesson.lesson.id,
                          )
                        }
                      >
                        Aula anterior
                      </button>
                      <button
                        type="button"
                        className="primary-button lesson-nav-button lesson-nav-button-primary"
                        disabled={!nextLesson}
                        onClick={() =>
                          nextLesson &&
                          handleSelectLesson(
                            nextLesson.courseId,
                            nextLesson.courseTitle,
                            nextLesson.lesson.id,
                          )
                        }
                      >
                        Próxima aula
                      </button>
                    </div>
                  </div>

                  <div className="lesson-copy lesson-copy-materials">
                    <h3>Materiais</h3>
                    {selectedLesson.lesson.materials.length ? (
                      <div className="lesson-materials">
                        {selectedLesson.lesson.materials.map((material) => (
                          <a
                            key={`${selectedLesson.lesson.id}-${material.url}`}
                            href={material.url}
                            className="lesson-material"
                            target="_blank"
                            rel="noreferrer"
                          >
                            {material.title}
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p>Sem materiais adicionais nesta aula.</p>
                    )}
                  </div>

                  <div className="lesson-copy lesson-copy-track">
                    <h3>Trilha do curso</h3>
                    <div className="lesson-track">
                      {selectedCourseModules.map((module) => (
                        <div key={module.id} className="lesson-track-module">
                          <div className="lesson-track-module-header">
                            <div className="lesson-track-module-heading">
                              <strong>{module.title}</strong>
                              <small>
                                {
                                  module.lessons.filter((lesson) =>
                                    watchedLessonsSet.has(lesson.id),
                                  ).length
                                }
                                /{module.lessons.length} concluídas
                              </small>
                            </div>
                            <div className="lesson-track-module-meter">
                              <span
                                style={{
                                  width: `${
                                    module.lessons.length
                                      ? (module.lessons.filter((lesson) =>
                                          watchedLessonsSet.has(lesson.id),
                                        ).length /
                                          module.lessons.length) *
                                        100
                                      : 0
                                  }%`,
                                }}
                              />
                            </div>
                          </div>
                          <div className="lesson-track-list">
                            {module.lessons.map((lesson, index) => {
                              const isActive =
                                lesson.id === selectedLesson.lesson.id;
                              const isWatched = watchedLessonsSet.has(
                                lesson.id,
                              );

                              return (
                                <button
                                  key={lesson.id}
                                  type="button"
                                  className={`lesson-track-item ${isActive ? "is-active" : ""} ${
                                    isWatched ? "is-watched" : ""
                                  }`}
                                  onClick={() =>
                                    handleSelectLesson(
                                      selectedLesson.courseId,
                                      selectedLesson.courseTitle,
                                      lesson.id,
                                    )
                                  }
                                >
                                  <span className="lesson-track-item-index">
                                    {index + 1}
                                  </span>
                                  <span className="lesson-track-item-copy">
                                    <strong>{lesson.title}</strong>
                                    <small>
                                      {isWatched
                                        ? "Assistida"
                                        : "Ainda não aberta"}
                                    </small>
                                  </span>
                                  <span
                                    className="lesson-track-item-state"
                                    aria-hidden="true"
                                  >
                                    {isWatched ? "OK" : "•"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </aside>
              </div>
            </section>
          ) : null}

          {!loadingData &&
          !pageError &&
          accessibleCourses.length &&
          !selectedLesson ? (
            <PageState
              eyebrow="Cursos"
              title="Nenhuma aula selecionada ainda"
              description="Escolha uma aula para abrir o player e seguir a trilha."
              actionHref="#/home"
              actionLabel="Voltar para home"
            />
          ) : null}
        </div>
      </section>
    </>
  );
};

export default CoursePage;
