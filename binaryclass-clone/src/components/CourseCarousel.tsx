import React, { useRef, useState } from 'react';

interface CourseItem {
  id: number;
  title: string;
  thumbnail: string;
  subtitle?: string;
}

interface CourseCarouselProps {
  eyebrow: string;
  title: string;
  description: string;
  courses: CourseItem[];
  ranked?: boolean;
  onSelectCourse?: (course: CourseItem) => void;
  emptyMessage?: string;
}

const CourseCarousel: React.FC<CourseCarouselProps> = ({
  eyebrow,
  title,
  description,
  courses,
  ranked = true,
  onSelectCourse,
  emptyMessage = 'Nenhuma aula encontrada para este curso.',
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
  const [canScrollRight, setCanScrollRight] = useState<boolean>(true);

  const updateScrollState = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
  };

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({
      left: direction === 'left' ? -320 : 320,
      behavior: 'smooth',
    });
    window.setTimeout(updateScrollState, 350);
  };

  return (
    <section className="course-section">
      <div className="course-section-header">
        <div>
          <span className="section-eyebrow">{eyebrow}</span>
          <h2 className="section-title">{title}</h2>
          <p className="section-description">{description}</p>
        </div>

        <div className="carousel-controls">
          <button
            className="carousel-nav-btn"
            onClick={() => scroll('left')}
            disabled={!canScrollLeft}
            aria-label="Anterior"
          >
            &#8249;
          </button>
          <button
            className="carousel-nav-btn"
            onClick={() => scroll('right')}
            disabled={!canScrollRight}
            aria-label="Proximo"
          >
            &#8250;
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="carousel-scroll course-carousel"
        onScroll={updateScrollState}
      >
        {courses.length === 0 ? (
          <article className="course-empty glass-panel">
            <strong>Nenhuma aula visível</strong>
            <p>{emptyMessage}</p>
          </article>
        ) : null}
        {courses.map((course, index) => (
          <button
            key={course.id}
            className={`course-rank-card ${ranked ? 'is-ranked' : ''}`}
            type="button"
            onClick={() => onSelectCourse?.(course)}
          >
            {ranked && (
              <span className="course-rank-number" aria-hidden="true">
                {index + 1}
              </span>
            )}
            <article className="course-card">
              <div className="course-card-image-wrap">
                <img
                  src={course.thumbnail}
                  alt={course.title}
                  className="course-card-image"
                  loading="lazy"
                />
                <div className="course-card-body">
                  <h3 className="course-card-title">{course.title}</h3>
                  {course.subtitle ? (
                    <p className="course-card-subtitle">{course.subtitle}</p>
                  ) : null}
                </div>
              </div>
            </article>
          </button>
        ))}
      </div>
    </section>
  );
};

export default CourseCarousel;
