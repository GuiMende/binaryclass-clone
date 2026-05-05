import type { LessonItem } from "./services/api";

export interface CourseItem {
  id: number;
  title: string;
  thumbnail: string;
  subtitle?: string;
}

export interface PublicMetrics {
  totalStudents: number;
  activeStudents: number;
  onlineUsers: number;
}

export interface DashboardStats {
  completionPercent: number;
  watchedLessons: number;
  totalLessons: number;
  toolsPercent: number;
  ownedProducts: number;
  totalProducts: number;
}

export interface CourseProgressSummary {
  courseId: string;
  title: string;
  cover?: string;
  totalLessons: number;
  watchedLessons: number;
  progressPercent: number;
  totalModules: number;
}

export interface SelectedLessonState {
  courseId: string;
  courseTitle: string;
  moduleTitle: string;
  lesson: LessonItem;
}

export type PageKey =
  | "login"
  | "admin"
  | "home"
  | "catalogo"
  | "curso"
  | "dashboard"
  | "ferramentas";
