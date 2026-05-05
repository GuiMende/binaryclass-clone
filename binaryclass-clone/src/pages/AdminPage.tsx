import React, { useEffect, useMemo, useState } from "react";
import PageState from "../components/PageState";
import {
  adminLogin,
  createAdminCourseLesson,
  createAdminCourseModule,
  createAdminProduct,
  deleteAdminCourseLesson,
  deleteAdminCourseModule,
  deleteAdminProduct,
  deleteAdminUser,
  getAdminCourseModules,
  getAdminProducts,
  getAdminUsers,
  updateAdminCourseLesson,
  updateAdminCourseModule,
  updateAdminProduct,
  updateAdminUser,
  type AdminAuthResponse,
  type AdminCourseLesson,
  type AdminCourseLessonInput,
  type AdminCourseModule,
  type AdminCourseModuleInput,
  type AdminProduct,
  type AdminProductInput,
  type AdminUser,
} from "../services/api";

const ADMIN_SESSION_KEY = "blueacademy.admin.session";

type AdminTab = "products" | "courses" | "users";
type AdminView =
  | "overview"
  | "products"
  | "courseCards"
  | "courseModules"
  | "users";

type ProductFormState = {
  title: string;
  description: string;
  banner_url: string;
  is_course: boolean;
  is_mentoria: boolean;
  is_offer: boolean;
  offer_id: string;
  checkout_url: string;
  product_url: string;
  requires_external_signup: boolean;
  external_signup_url: string;
  open_mode: "same" | "new_tab" | "modal";
  checkout_open_mode: "same" | "new_tab" | "modal";
  is_global: boolean;
  linked_offer_ids: string;
  additional_offer_ids: string;
  hide_offer_ids: string;
  is_active: boolean;
  sort_order: string;
};

const defaultProductForm: ProductFormState = {
  title: "",
  description: "",
  banner_url: "",
  is_course: false,
  is_mentoria: false,
  is_offer: true,
  offer_id: "",
  checkout_url: "",
  product_url: "",
  requires_external_signup: false,
  external_signup_url: "",
  open_mode: "same" as const,
  checkout_open_mode: "same" as const,
  is_global: false,
  linked_offer_ids: "",
  additional_offer_ids: "",
  hide_offer_ids: "",
  is_active: true,
  sort_order: "0",
};

const defaultModuleForm = {
  title: "",
  cover_url: "",
  sort_order: "0",
};

const defaultLessonForm = {
  title: "",
  description: "",
  video_url: "",
  thumbnail_url: "",
  materials: "",
  sort_order: "0",
};

const defaultUserForm = {
  name: "",
  email: "",
  phone_number: "",
  status: "",
  offer_ids: "",
  external_signup_completed: "",
  utm_src: "",
  webhook_created_at: "",
};

function parseCommaList(value: string) {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

function stringifyList(values: string[]) {
  return values.join(", ");
}

function normalizeDateTimeLocal(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

function parseMaterials(value: string): Array<{ title: string; url: string }> {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title, url] = line.split("|").map((part) => part.trim());
      if (!title || !url) return null;
      return { title, url };
    })
    .filter((item): item is { title: string; url: string } => Boolean(item));
}

function stringifyMaterials(materials: Array<{ title: string; url: string }>) {
  return materials.map((item) => `${item.title} | ${item.url}`).join("\n");
}

function getAdminEmbedVideoUrl(url: string) {
  if (!url) return "";
  if (url.includes("player.vimeo.com")) return url;

  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }

  const youtubeMatch = url.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]+)/,
  );
  if (youtubeMatch) {
    return `https://www.youtube.com/embed/${youtubeMatch[1]}`;
  }

  return url;
}

function createLocalPreviewUrl(file?: File | null) {
  if (!file) return "";
  return URL.createObjectURL(file);
}

function getAdminProductKind(product: AdminProduct) {
  if (product.is_course) return "Curso";
  if (product.is_mentoria) return "Mentoria";
  if (product.is_offer) return "Oferta";
  return "Produto";
}

function getAdminViewFromHash(hash: string): AdminView {
  const normalized = hash.replace(/^#\/?/, "").trim().toLowerCase();

  if (normalized === "admin/products") return "products";
  if (normalized === "admin/courses/cards") return "courseCards";
  if (normalized === "admin/courses/modules") return "courseModules";
  if (normalized === "admin/users") return "users";
  return "overview";
}

function getAdminHashFromView(view: AdminView) {
  switch (view) {
    case "products":
      return "/admin/products";
    case "courseCards":
      return "/admin/courses/cards";
    case "courseModules":
      return "/admin/courses/modules";
    case "users":
      return "/admin/users";
    default:
      return "/admin";
  }
}

function getDefaultProductFormForView(view: AdminView): ProductFormState {
  if (view === "courseCards") {
    return {
      ...defaultProductForm,
      is_course: true,
      is_offer: false,
      is_global: true,
      open_mode: "same",
      checkout_open_mode: "same",
    };
  }

  return defaultProductForm;
}

const AdminPage: React.FC = () => {
  const [adminSession, setAdminSession] = useState<AdminAuthResponse | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("products");
  const [activeView, setActiveView] = useState<AdminView>(() =>
    getAdminViewFromHash(window.location.hash),
  );
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [courseModules, setCourseModules] = useState<AdminCourseModule[]>([]);
  const [selectedCourseProductId, setSelectedCourseProductId] = useState<number | null>(null);
  const [selectedModuleId, setSelectedModuleId] = useState<number | null>(null);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [editingModuleId, setEditingModuleId] = useState<number | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null);
  const [selectedUserDocument, setSelectedUserDocument] = useState("");
  const [productForm, setProductForm] = useState(defaultProductForm);
  const [moduleForm, setModuleForm] = useState(defaultModuleForm);
  const [lessonForm, setLessonForm] = useState(defaultLessonForm);
  const [userForm, setUserForm] = useState(defaultUserForm);
  const [productSearch, setProductSearch] = useState("");
  const [moduleSearch, setModuleSearch] = useState("");
  const [lessonSearch, setLessonSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [productLocalPreview, setProductLocalPreview] = useState("");
  const [moduleLocalPreview, setModuleLocalPreview] = useState("");
  const [lessonThumbnailLocalPreview, setLessonThumbnailLocalPreview] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingModules, setLoadingModules] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const stored = window.localStorage.getItem(ADMIN_SESSION_KEY);
    if (!stored) return;
    try {
      const parsed = JSON.parse(stored) as AdminAuthResponse;
      if (parsed?.token && parsed?.admin) setAdminSession(parsed);
    } catch {
      window.localStorage.removeItem(ADMIN_SESSION_KEY);
    }
  }, []);

  useEffect(() => {
    const syncAdminView = () => {
      setActiveView(getAdminViewFromHash(window.location.hash));
    };

    syncAdminView();
    window.addEventListener("hashchange", syncAdminView);
    return () => window.removeEventListener("hashchange", syncAdminView);
  }, []);

  useEffect(() => {
    if (activeView === "courseModules") {
      setActiveTab("courses");
      return;
    }

    if (activeView === "users") {
      setActiveTab("users");
      return;
    }

    setActiveTab("products");
  }, [activeView]);

  useEffect(() => {
    if (editingProductId) return;
    setProductForm(getDefaultProductFormForView(activeView));
  }, [activeView, editingProductId]);

  const adminToken = adminSession?.token ?? "";
  const courseProducts = useMemo(
    () => products.filter((product) => product.is_course),
    [products],
  );
  const selectedModule = useMemo(
    () => courseModules.find((module) => module.id === selectedModuleId) ?? null,
    [courseModules, selectedModuleId],
  );
  const selectedUser = useMemo(
    () => users.find((user) => user.document === selectedUserDocument) ?? null,
    [users, selectedUserDocument],
  );
  const activeProductsCount = useMemo(
    () => products.filter((product) => product.is_active).length,
    [products],
  );
  const totalLessonsCount = useMemo(
    () =>
      courseModules.reduce((total, module) => total + module.lessons.length, 0),
    [courseModules],
  );
  const filteredProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) =>
      [
        product.title,
        product.description,
        product.offer_id,
        product.product_url,
        product.checkout_url,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [productSearch, products]);
  const filteredModules = useMemo(() => {
    const term = moduleSearch.trim().toLowerCase();
    if (!term) return courseModules;
    return courseModules.filter((module) =>
      [module.title, String(module.sort_order)]
        .some((value) => value.toLowerCase().includes(term)),
    );
  }, [courseModules, moduleSearch]);
  const filteredLessons = useMemo(() => {
    const lessons = selectedModule?.lessons ?? [];
    const term = lessonSearch.trim().toLowerCase();
    if (!term) return lessons;
    return lessons.filter((lesson) =>
      [lesson.title, lesson.description, String(lesson.sort_order)]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [lessonSearch, selectedModule?.lessons]);
  const filteredUsers = useMemo(() => {
    const term = userSearch.trim().toLowerCase();
    if (!term) return users;
    return users.filter((user) =>
      [
        user.name,
        user.email,
        user.document,
        user.status,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [userSearch, users]);
  const filteredProductCards = useMemo(
    () =>
      activeView === "courseCards"
        ? filteredProducts.filter((product) => product.is_course)
        : filteredProducts,
    [activeView, filteredProducts],
  );
  const featuredRemoteProducts = useMemo(
    () =>
      products
        .filter((product) => product.is_active)
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order)
        .slice(0, 4),
    [products],
  );

  useEffect(() => {
    if (!adminToken) return;

    setLoadingProducts(true);
    getAdminProducts(adminToken)
      .then((response) => setProducts(response.products))
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar produtos.");
      })
      .finally(() => setLoadingProducts(false));
  }, [adminToken]);

  useEffect(() => {
    if (!adminToken) return;

    setLoadingUsers(true);
    getAdminUsers(adminToken)
      .then((response) => setUsers(response.users))
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar usuários.");
      })
      .finally(() => setLoadingUsers(false));
  }, [adminToken]);

  useEffect(() => {
    if (!courseProducts.length) {
      setSelectedCourseProductId(null);
      return;
    }

    setSelectedCourseProductId((current) => {
      if (current && courseProducts.some((product) => product.id === current)) {
        return current;
      }
      return courseProducts[0].id;
    });
  }, [courseProducts]);

  useEffect(() => {
    if (!adminToken || !selectedCourseProductId) {
      setCourseModules([]);
      setSelectedModuleId(null);
      return;
    }

    setLoadingModules(true);
    getAdminCourseModules(adminToken, selectedCourseProductId)
      .then((response) => {
        setCourseModules(response.modules);
        setSelectedModuleId((current) => {
          if (current && response.modules.some((module) => module.id === current)) {
            return current;
          }
          return response.modules[0]?.id ?? null;
        });
      })
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar módulos.");
      })
      .finally(() => setLoadingModules(false));
  }, [adminToken, selectedCourseProductId]);

  useEffect(() => {
    if (!selectedUser) {
      setUserForm(defaultUserForm);
      return;
    }

    setUserForm({
      name: selectedUser.name ?? "",
      email: selectedUser.email ?? "",
      phone_number: selectedUser.phone_number ?? "",
      status: selectedUser.status ?? "",
      offer_ids: stringifyList(selectedUser.offer_ids),
      external_signup_completed: stringifyList(selectedUser.external_signup_completed),
      utm_src: selectedUser.utm_src ?? "",
      webhook_created_at: normalizeDateTimeLocal(selectedUser.webhook_created_at),
    });
  }, [selectedUser]);

  useEffect(() => {
    return () => {
      if (productLocalPreview) URL.revokeObjectURL(productLocalPreview);
      if (moduleLocalPreview) URL.revokeObjectURL(moduleLocalPreview);
      if (lessonThumbnailLocalPreview) URL.revokeObjectURL(lessonThumbnailLocalPreview);
    };
  }, [lessonThumbnailLocalPreview, moduleLocalPreview, productLocalPreview]);

  function persistAdminSession(nextSession: AdminAuthResponse) {
    setAdminSession(nextSession);
    window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(nextSession));
    if (getAdminViewFromHash(window.location.hash) === "overview") {
      window.location.hash = getAdminHashFromView("products");
    }
  }

  function clearAdminSession() {
    setAdminSession(null);
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
    window.location.hash = "/admin/login";
  }

  function navigateAdmin(view: AdminView) {
    const nextHash = getAdminHashFromView(view);
    setActiveView(view);
    if (window.location.hash !== `#${nextHash}`) {
      window.location.hash = nextHash;
    }
  }

  async function handleAdminLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoggingIn(true);
    setLoginError("");

    try {
      const response = await adminLogin(loginForm.email.trim(), loginForm.password);
      persistAdminSession(response);
    } catch (authError) {
      setLoginError(
        authError instanceof Error ? authError.message : "Não foi possível autenticar no admin.",
      );
    } finally {
      setLoggingIn(false);
    }
  }

  async function refreshProducts() {
    if (!adminToken) return;
    const response = await getAdminProducts(adminToken);
    setProducts(response.products);
  }

  async function refreshUsers() {
    if (!adminToken) return;
    const response = await getAdminUsers(adminToken);
    setUsers(response.users);
  }

  async function refreshModules() {
    if (!adminToken || !selectedCourseProductId) return;
    const response = await getAdminCourseModules(adminToken, selectedCourseProductId);
    setCourseModules(response.modules);
    setSelectedModuleId((current) => {
      if (current && response.modules.some((module) => module.id === current)) {
        return current;
      }
      return response.modules[0]?.id ?? null;
    });
  }

  function resetMessages() {
    setFeedback("");
    setError("");
  }

  function resetProductForm() {
    if (productLocalPreview) URL.revokeObjectURL(productLocalPreview);
    setProductLocalPreview("");
    setEditingProductId(null);
    setProductForm(getDefaultProductFormForView(activeView));
  }

  function resetModuleForm() {
    if (moduleLocalPreview) URL.revokeObjectURL(moduleLocalPreview);
    setModuleLocalPreview("");
    setEditingModuleId(null);
    setModuleForm(defaultModuleForm);
  }

  function resetLessonForm() {
    if (lessonThumbnailLocalPreview) URL.revokeObjectURL(lessonThumbnailLocalPreview);
    setLessonThumbnailLocalPreview("");
    setEditingLessonId(null);
    setLessonForm(defaultLessonForm);
  }

  function startEditProduct(product: AdminProduct) {
    if (productLocalPreview) URL.revokeObjectURL(productLocalPreview);
    setProductLocalPreview("");
    setEditingProductId(product.id);
    setProductForm({
      title: product.title,
      description: product.description,
      banner_url: product.banner_url,
      is_course: product.is_course,
      is_mentoria: product.is_mentoria,
      is_offer: product.is_offer,
      offer_id: product.offer_id,
      checkout_url: product.checkout_url ?? "",
      product_url: product.product_url,
      requires_external_signup: product.requires_external_signup,
      external_signup_url: product.external_signup_url ?? "",
      open_mode: product.open_mode,
      checkout_open_mode: product.checkout_open_mode,
      is_global: product.is_global,
      linked_offer_ids: stringifyList(product.linked_offer_ids),
      additional_offer_ids: stringifyList(product.additional_offer_ids),
      hide_offer_ids: stringifyList(product.hide_offer_ids),
      is_active: product.is_active,
      sort_order: String(product.sort_order ?? 0),
    });
  }

  async function handleSubmitProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adminToken) return;

    setSaving(true);
    resetMessages();

    const title = productForm.title.trim();
    const description = productForm.description.trim();
    const bannerUrl = productForm.banner_url.trim();
    const checkoutUrl = productForm.checkout_url.trim();
    const productUrl = productForm.product_url.trim() || checkoutUrl;
    const externalSignupUrl = productForm.external_signup_url.trim();

    if (title.length < 2) {
      setError("Informe um titulo com pelo menos 2 caracteres.");
      setSaving(false);
      return;
    }

    if (description.length < 2) {
      setError("Informe uma descricao com pelo menos 2 caracteres.");
      setSaving(false);
      return;
    }

    if (!bannerUrl) {
      setError("Informe a URL do banner. O preview local sozinho nao salva no backend.");
      setSaving(false);
      return;
    }

    if (!/\.(png|webp)$/i.test(bannerUrl)) {
      setError("O banner precisa terminar em PNG ou WEBP para ser aceito pelo backend.");
      setSaving(false);
      return;
    }

    if (!productUrl) {
      setError("Informe a URL do produto. Se preferir, use a mesma URL do checkout.");
      setSaving(false);
      return;
    }

    if (productForm.is_offer && !checkoutUrl) {
      setError("Produtos marcados como oferta precisam de uma URL de checkout.");
      setSaving(false);
      return;
    }

    if (productForm.requires_external_signup && !externalSignupUrl) {
      setError("Informe a URL de cadastro externo para este fluxo.");
      setSaving(false);
      return;
    }

    const payload: AdminProductInput = {
      title,
      description,
      banner_url: bannerUrl,
      is_course: productForm.is_course,
      is_mentoria: productForm.is_mentoria,
      is_offer: productForm.is_offer,
      offer_id: productForm.offer_id.trim() || undefined,
      checkout_url: checkoutUrl || null,
      product_url: productUrl,
      requires_external_signup: productForm.requires_external_signup,
      external_signup_url: externalSignupUrl || null,
      open_mode: productForm.open_mode,
      checkout_open_mode: productForm.checkout_open_mode,
      is_global: productForm.is_global,
      linked_offer_ids: parseCommaList(productForm.linked_offer_ids),
      additional_offer_ids: parseCommaList(productForm.additional_offer_ids),
      hide_offer_ids: parseCommaList(productForm.hide_offer_ids),
      is_active: productForm.is_active,
      sort_order: Number(productForm.sort_order || 0),
    };

    try {
      if (editingProductId) {
        await updateAdminProduct(adminToken, editingProductId, payload);
        setFeedback("Produto atualizado com sucesso.");
      } else {
        await createAdminProduct(adminToken, payload);
        setFeedback("Produto criado com sucesso.");
      }
      await refreshProducts();
      resetProductForm();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível salvar o produto.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(id: number) {
    if (!adminToken || !window.confirm("Remover este produto do admin?")) return;
    setSaving(true);
    resetMessages();
    try {
      await deleteAdminProduct(adminToken, id);
      await refreshProducts();
      if (editingProductId === id) resetProductForm();
      setFeedback("Produto removido.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Não foi possível remover o produto.");
    } finally {
      setSaving(false);
    }
  }

  function startEditModule(module: AdminCourseModule) {
    if (moduleLocalPreview) URL.revokeObjectURL(moduleLocalPreview);
    setModuleLocalPreview("");
    setEditingModuleId(module.id);
    setModuleForm({
      title: module.title,
      cover_url: module.cover_url,
      sort_order: String(module.sort_order ?? 0),
    });
    setSelectedModuleId(module.id);
  }

  async function handleSubmitModule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adminToken || !selectedCourseProductId) return;

    setSaving(true);
    resetMessages();

    const payload: AdminCourseModuleInput = {
      course_product_id: selectedCourseProductId,
      title: moduleForm.title,
      cover_url: moduleForm.cover_url.trim() || null,
      sort_order: Number(moduleForm.sort_order || 0),
    };

    try {
      if (editingModuleId) {
        await updateAdminCourseModule(adminToken, editingModuleId, payload);
        setFeedback("Módulo atualizado.");
      } else {
        await createAdminCourseModule(adminToken, payload);
        setFeedback("Módulo criado.");
      }
      await refreshModules();
      resetModuleForm();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível salvar o módulo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteModule(id: number) {
    if (!adminToken || !window.confirm("Remover este módulo e suas aulas?")) return;
    setSaving(true);
    resetMessages();
    try {
      await deleteAdminCourseModule(adminToken, id);
      await refreshModules();
      if (editingModuleId === id) resetModuleForm();
      if (selectedModuleId === id) setSelectedModuleId(null);
      setFeedback("Módulo removido.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Não foi possível remover o módulo.");
    } finally {
      setSaving(false);
    }
  }

  function startEditLesson(lesson: AdminCourseLesson) {
    if (lessonThumbnailLocalPreview) URL.revokeObjectURL(lessonThumbnailLocalPreview);
    setLessonThumbnailLocalPreview("");
    setEditingLessonId(lesson.id);
    setLessonForm({
      title: lesson.title,
      description: lesson.description,
      video_url: lesson.video_url,
      thumbnail_url: lesson.thumbnail_url,
      materials: stringifyMaterials(lesson.materials),
      sort_order: String(lesson.sort_order ?? 0),
    });
  }

  function handleLocalImagePreview(
    event: React.ChangeEvent<HTMLInputElement>,
    currentPreview: string,
    setPreview: React.Dispatch<React.SetStateAction<string>>,
  ) {
    const file = event.target.files?.[0];
    if (currentPreview) URL.revokeObjectURL(currentPreview);
    setPreview(createLocalPreviewUrl(file));
    event.target.value = "";
  }

  function jumpToAdminFlow(flow: "product" | "module" | "user") {
    if (flow === "product") {
      navigateAdmin("products");
      resetProductForm();
      return;
    }

    if (flow === "module") {
      navigateAdmin("courseModules");
      resetModuleForm();
      resetLessonForm();
      return;
    }

    navigateAdmin("users");
  }

  async function handleSubmitLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adminToken || !selectedModuleId) return;

    setSaving(true);
    resetMessages();

    const payload: AdminCourseLessonInput = {
      title: lessonForm.title,
      description: lessonForm.description.trim() || null,
      video_url: lessonForm.video_url,
      thumbnail_url: lessonForm.thumbnail_url.trim() || null,
      materials: parseMaterials(lessonForm.materials),
      sort_order: Number(lessonForm.sort_order || 0),
    };

    try {
      if (editingLessonId) {
        await updateAdminCourseLesson(adminToken, editingLessonId, payload);
        setFeedback("Aula atualizada.");
      } else {
        await createAdminCourseLesson(adminToken, selectedModuleId, payload);
        setFeedback("Aula criada.");
      }
      await refreshModules();
      resetLessonForm();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível salvar a aula.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLesson(id: number) {
    if (!adminToken || !window.confirm("Remover esta aula?")) return;
    setSaving(true);
    resetMessages();
    try {
      await deleteAdminCourseLesson(adminToken, id);
      await refreshModules();
      if (editingLessonId === id) resetLessonForm();
      setFeedback("Aula removida.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Não foi possível remover a aula.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adminToken || !selectedUser) return;

    setSaving(true);
    resetMessages();
    try {
      await updateAdminUser(adminToken, selectedUser.document, {
        name: userForm.name.trim() || undefined,
        email: userForm.email.trim() || undefined,
        phone_number: userForm.phone_number.trim() || undefined,
        status: userForm.status.trim() || undefined,
        offer_ids: parseCommaList(userForm.offer_ids),
        external_signup_completed: parseCommaList(userForm.external_signup_completed),
        utm_src: userForm.utm_src.trim() || undefined,
        webhook_created_at: userForm.webhook_created_at
          ? new Date(userForm.webhook_created_at).toISOString()
          : undefined,
      });
      await refreshUsers();
      setFeedback("Usuário atualizado.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível atualizar o usuário.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteUser(document: string) {
    if (!adminToken || !window.confirm("Remover este usuário?")) return;
    setSaving(true);
    resetMessages();
    try {
      await deleteAdminUser(adminToken, document);
      await refreshUsers();
      if (selectedUserDocument === document) setSelectedUserDocument("");
      setFeedback("Usuário removido.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Não foi possível remover o usuário.");
    } finally {
      setSaving(false);
    }
  }

  if (!adminSession) {
    return (
      <section className="admin-login-shell">
        <article className="admin-login-panel glass-panel">
          <span className="section-eyebrow">Admin</span>
          <h1 className="section-title">Blue Academy admin console</h1>
          <p className="section-description">Entre com sua credencial.</p>

          <form className="admin-login-form" onSubmit={handleAdminLogin}>
            <label className="admin-field">
              <span>E-mail</span>
              <input
                className="auth-input"
                type="email"
                value={loginForm.email}
                onChange={(event) =>
                  setLoginForm((current) => ({ ...current, email: event.target.value }))
                }
              />
            </label>

            <label className="admin-field">
              <span>Senha</span>
              <input
                className="auth-input"
                type="password"
                value={loginForm.password}
                onChange={(event) =>
                  setLoginForm((current) => ({ ...current, password: event.target.value }))
                }
              />
            </label>

            <button className="primary-button" type="submit" disabled={loggingIn}>
              {loggingIn ? "Entrando..." : "Entrar no admin"}
            </button>
          </form>

          {loginError ? <p className="feedback-error">{loginError}</p> : null}
        </article>
      </section>
    );
  }

  const pageTitle =
    activeView === "products"
      ? "Produtos"
      : activeView === "courseCards"
        ? "Cards de cursos"
        : activeView === "courseModules"
          ? "Módulos e aulas"
          : activeView === "users"
            ? "Usuários"
            : "Visão geral";
  const pageDescription =
    activeView === "products"
      ? "Cadastre e edite produtos, ofertas e acessos premium."
      : activeView === "courseCards"
        ? "Gerencie apenas os cards de curso que aparecem na plataforma."
        : activeView === "courseModules"
          ? "Organize módulos, aulas, vídeos, materiais e thumbnails."
          : activeView === "users"
            ? "Revise membros, permissões, offers e cadastros externos."
            : "Resumo operacional do painel remoto.";

  return (
    <section className="admin-premium-shell">
      <aside className="admin-side-rail glass-panel">
        <div className="admin-side-copy">
          <span className="section-eyebrow">Admin</span>
          <h2 className="admin-side-title">Operação central da Blue Academy</h2>
          <p className="section-description">Produtos, trilhas e membros.</p>
        </div>

        <div className="admin-side-stats">
          <article className="admin-side-stat">
            <span>Produtos</span>
            <strong>{products.length}</strong>
            <p>{activeProductsCount} ativos</p>
          </article>
          <article className="admin-side-stat">
            <span>Cursos</span>
            <strong>{courseProducts.length}</strong>
            <p>Trilhas</p>
          </article>
          <article className="admin-side-stat">
            <span>Membros</span>
            <strong>{users.length}</strong>
            <p>Base</p>
          </article>
          <article className="admin-side-stat">
            <span>Aulas</span>
            <strong>{totalLessonsCount}</strong>
            <p>Curso atual</p>
          </article>
        </div>

        <nav className="admin-route-nav" aria-label="Admin routes">
          <button
            type="button"
            className={`admin-route-link ${activeView === "overview" ? "is-active" : ""}`}
            onClick={() => navigateAdmin("overview")}
          >
            <strong>Overview</strong>
            <span>Resumo</span>
          </button>
          <button
            type="button"
            className={`admin-route-link ${activeView === "products" ? "is-active" : ""}`}
            onClick={() => navigateAdmin("products")}
          >
            <strong>Produtos</strong>
            <span>Ofertas</span>
          </button>
          <button
            type="button"
            className={`admin-route-link ${activeView === "courseCards" ? "is-active" : ""}`}
            onClick={() => navigateAdmin("courseCards")}
          >
            <strong>Cursos</strong>
            <span>Cards</span>
          </button>
          <button
            type="button"
            className={`admin-route-link ${activeView === "courseModules" ? "is-active" : ""}`}
            onClick={() => navigateAdmin("courseModules")}
          >
            <strong>Conteúdo</strong>
            <span>Módulos e aulas</span>
          </button>
          <button
            type="button"
            className={`admin-route-link ${activeView === "users" ? "is-active" : ""}`}
            onClick={() => navigateAdmin("users")}
          >
            <strong>Usuários</strong>
            <span>Base</span>
          </button>
        </nav>

        <div className="admin-side-footer">
          <div className="admin-account-card">
            <span className="section-eyebrow">Sessão ativa</span>
            <strong>{adminSession.admin.email}</strong>
            <p>
              {activeView === "products"
                ? "Gerenciando catálogo e ofertas."
                : activeView === "courseCards"
                  ? "Editando apenas os cards de curso."
                  : activeView === "courseModules"
                    ? "Editando trilhas, módulos e aulas."
                    : activeView === "users"
                      ? "Revisando membros e permissões."
                      : "Painel remoto mapeado e pronto para operar."}
            </p>
          </div>
          <span className="admin-side-pill">{pageTitle}</span>
          <button type="button" className="secondary-button" onClick={clearAdminSession}>
            Sair do admin
          </button>
        </div>
      </aside>

      <div className="admin-main-stack">
        <article className="admin-hero glass-panel">
          <div>
            <span className="section-eyebrow">Admin</span>
            <h1 className="section-title">{pageTitle}</h1>
            <p className="section-description">{pageDescription}</p>
          </div>

          <div className="admin-hero-actions">
            <div className="admin-summary-badges">
              <span>Produtos</span>
              <span>Cursos</span>
              <span>Membros</span>
            </div>
            <div className="admin-quick-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => jumpToAdminFlow("product")}
              >
                Novo produto
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => jumpToAdminFlow("module")}
              >
                Novo módulo
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => jumpToAdminFlow("user")}
              >
                Abrir usuários
              </button>
            </div>
          </div>
        </article>

        {activeView === "overview" ? (
          <>
            <section className="admin-insight-strip">
              <article className="admin-insight-card glass-panel admin-insight-card-primary">
                <span className="section-eyebrow">Painel remoto</span>
                <strong>Estrutura espelhada da VPS</strong>
                <p>
                  Produtos, cards de curso, módulos, aulas e usuários organizados
                  por áreas como no admin da VPS.
                </p>
              </article>

              <article className="admin-insight-card glass-panel">
                <span className="section-eyebrow">Situação atual</span>
                <strong>{products.length} produtos e {users.length} usuários</strong>
                <p>Base real pronta para validação de CRUD e reflexo no front do aluno.</p>
              </article>
            </section>

            <section className="admin-overview-rail">
              {featuredRemoteProducts.map((product) => (
                <article key={product.id} className="admin-overview-card glass-panel">
                  <div className="admin-overview-card-media">
                    {product.banner_url ? (
                      <img
                        src={product.banner_url}
                        alt={product.title}
                        className="admin-product-card-image"
                      />
                    ) : (
                      <span className="admin-product-card-fallback">
                        {product.title.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="admin-overview-card-copy">
                    <span className="section-eyebrow">{getAdminProductKind(product)}</span>
                    <strong>{product.title}</strong>
                    <p>{product.description || "Sem descrição cadastrada."}</p>
                  </div>
                </article>
              ))}
            </section>
          </>
        ) : null}

        <section className="admin-insight-strip">
          <article className="admin-insight-card glass-panel admin-insight-card-primary">
            <span className="section-eyebrow">Área ativa</span>
            <strong>
              {activeView === "products"
                ? "Catálogo e ofertas"
                : activeView === "courseCards"
                  ? "Cards de curso"
                  : activeView === "courseModules"
                  ? "Trilhas e aulas"
                  : activeView === "users"
                    ? "Gestão de membros"
                    : "Visão geral do admin"}
            </strong>
            <p>
              {activeView === "products"
                ? "Cadastre e organize a vitrine."
                : activeView === "courseCards"
                  ? "Cadastre somente os cards de curso."
                  : activeView === "courseModules"
                    ? "Monte trilhas, módulos e aulas."
                    : activeView === "users"
                      ? "Edite membros e acessos."
                      : "Navegue pelas áreas principais do painel."}
            </p>
          </article>

          <article className="admin-insight-card glass-panel">
            <span className="section-eyebrow">Estado atual</span>
            <strong>{feedback ? "Última ação concluída" : error ? "Atenção necessária" : "Operação estável"}</strong>
            <p>{feedback || error || "Painel pronto para operar."}</p>
          </article>
        </section>

        {(feedback || error) ? (
          <section className={`admin-status-banner glass-panel ${error ? "is-error" : "is-success"}`}>
            <span className="section-eyebrow">{error ? "Conexão" : "Atualização"}</span>
            <strong>{error ? "Algo precisa de atenção" : "Tudo certo por aqui"}</strong>
            <p>{error || feedback}</p>
          </section>
        ) : null}

        <div className="admin-tabs">
          <button type="button" className={`admin-tab ${activeView === "products" ? "is-active" : ""}`} onClick={() => navigateAdmin("products")}>Produtos</button>
          <button type="button" className={`admin-tab ${activeView === "courseCards" ? "is-active" : ""}`} onClick={() => navigateAdmin("courseCards")}>Cards de curso</button>
          <button type="button" className={`admin-tab ${activeView === "courseModules" ? "is-active" : ""}`} onClick={() => navigateAdmin("courseModules")}>Módulos e aulas</button>
          <button type="button" className={`admin-tab ${activeView === "users" ? "is-active" : ""}`} onClick={() => navigateAdmin("users")}>Usuários</button>
        </div>

        {activeView === "products" || activeView === "courseCards" ? (
          <div className="admin-grid">
          <article className="admin-panel glass-panel">
            <div className="admin-panel-heading">
              <div>
                <span className="section-eyebrow">Cadastro</span>
                <h2 className="section-title">
                  {editingProductId
                    ? activeView === "courseCards"
                      ? "Editar card de curso"
                      : "Editar produto"
                    : activeView === "courseCards"
                      ? "Novo card de curso"
                      : "Novo produto"}
                </h2>
              </div>
              {editingProductId ? <button type="button" className="secondary-button" onClick={resetProductForm}>Novo</button> : null}
            </div>
            <form className="admin-form" onSubmit={handleSubmitProduct}>
              <section className="admin-form-checklist">
                <span className="section-eyebrow">Checklist rapido</span>
                <div className="admin-form-checklist-grid">
                  <span>Titulo e descricao preenchidos</span>
                  <span>Banner URL em PNG ou WEBP</span>
                  <span>URL do produto informada</span>
                  <span>Checkout URL se for oferta</span>
                </div>
              </section>

              <section className="admin-form-section">
                <div className="admin-form-section-head">
                  <span className="section-eyebrow">Identidade</span>
                  <p className="section-description">Base visual e informacoes principais do item.</p>
                </div>
                <div className="admin-form-section-grid">
                  <label className="admin-field"><span>Título</span><input className="auth-input" value={productForm.title} onChange={(event) => setProductForm((current) => ({ ...current, title: event.target.value }))} /></label>
                  <label className="admin-field admin-field-span-2"><span>Descrição</span><textarea className="auth-input admin-textarea" value={productForm.description} onChange={(event) => setProductForm((current) => ({ ...current, description: event.target.value }))} /></label>
                  <label className="admin-field"><span>Banner URL</span><input className="auth-input" value={productForm.banner_url} onChange={(event) => setProductForm((current) => ({ ...current, banner_url: event.target.value }))} /></label>
                  <label className="admin-field"><span>Offer ID</span><input className="auth-input" value={productForm.offer_id} onChange={(event) => setProductForm((current) => ({ ...current, offer_id: event.target.value }))} disabled={productForm.is_offer || (activeView === "courseCards" && !editingProductId)} /></label>
                  <label className="admin-field admin-field-span-2">
                    <span>Preview local do banner</span>
                    <input
                      className="auth-input"
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      onChange={(event) => handleLocalImagePreview(event, productLocalPreview, setProductLocalPreview)}
                    />
                    <small className="admin-upload-note">Arquivo local serve apenas para preview. Para salvar no backend, mantenha a URL do banner em PNG ou WEBP.</small>
                  </label>
                </div>
                {productLocalPreview || productForm.banner_url.trim() ? (
                  <div className="admin-media-preview">
                    <span className="section-eyebrow">Preview</span>
                    <div className="admin-media-frame">
                      <img src={productLocalPreview || productForm.banner_url} alt="Preview do banner" className="admin-media-image" />
                    </div>
                  </div>
                ) : null}
              </section>

              <section className="admin-form-section">
                <div className="admin-form-section-head">
                  <span className="section-eyebrow">Links</span>
                  <p className="section-description">Destino principal, checkout e comportamento de abertura.</p>
                </div>
                <div className="admin-form-section-grid">
                  <label className="admin-field admin-field-span-2"><span>URL do produto</span><input className="auth-input" value={productForm.product_url} onChange={(event) => setProductForm((current) => ({ ...current, product_url: event.target.value }))} /></label>
                  <label className="admin-field"><span>Checkout URL</span><input className="auth-input" value={productForm.checkout_url} onChange={(event) => setProductForm((current) => ({ ...current, checkout_url: event.target.value }))} /></label>
                  <label className="admin-field"><span>Abertura</span><select className="auth-input" value={productForm.open_mode} onChange={(event) => setProductForm((current) => ({ ...current, open_mode: event.target.value as "same" | "new_tab" | "modal" }))}><option value="same">Mesma aba</option><option value="new_tab">Nova aba</option><option value="modal">Modal</option></select></label>
                  <label className="admin-field"><span>Checkout</span><select className="auth-input" value={productForm.checkout_open_mode} onChange={(event) => setProductForm((current) => ({ ...current, checkout_open_mode: event.target.value as "same" | "new_tab" | "modal" }))}><option value="same">Mesma aba</option><option value="new_tab">Nova aba</option><option value="modal">Modal</option></select></label>
                  <label className="admin-field"><span>Cadastro externo URL</span><input className="auth-input" value={productForm.external_signup_url} onChange={(event) => setProductForm((current) => ({ ...current, external_signup_url: event.target.value }))} /></label>
                </div>
              </section>

              <section className="admin-form-section">
                <div className="admin-form-section-head">
                  <span className="section-eyebrow">Acesso</span>
                  <p className="section-description">Defina tipo do item, status e regras de liberacao.</p>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-toggle"><input type="checkbox" checked={productForm.is_course} onChange={(event) => setProductForm((current) => ({ ...current, is_course: event.target.checked }))} disabled={activeView === "courseCards"} /><span>É curso</span></label>
                  <label className="admin-toggle"><input type="checkbox" checked={productForm.is_mentoria} onChange={(event) => setProductForm((current) => ({ ...current, is_mentoria: event.target.checked }))} /><span>É mentoria</span></label>
                  <label className="admin-toggle"><input type="checkbox" checked={productForm.is_offer} onChange={(event) => setProductForm((current) => ({ ...current, is_offer: event.target.checked }))} disabled={activeView === "courseCards"} /><span>É oferta</span></label>
                  <label className="admin-toggle"><input type="checkbox" checked={productForm.is_global} onChange={(event) => setProductForm((current) => ({ ...current, is_global: event.target.checked }))} /><span>Global</span></label>
                  <label className="admin-toggle"><input type="checkbox" checked={productForm.requires_external_signup} onChange={(event) => setProductForm((current) => ({ ...current, requires_external_signup: event.target.checked }))} /><span>Cadastro externo</span></label>
                  <label className="admin-toggle"><input type="checkbox" checked={productForm.is_active} onChange={(event) => setProductForm((current) => ({ ...current, is_active: event.target.checked }))} /><span>Ativo</span></label>
                </div>
                <div className="admin-form-section-grid">
                  <label className="admin-field"><span>Sort order</span><input className="auth-input" type="number" value={productForm.sort_order} onChange={(event) => setProductForm((current) => ({ ...current, sort_order: event.target.value }))} /></label>
                </div>
              </section>

              <section className="admin-form-section">
                <div className="admin-form-section-head">
                  <span className="section-eyebrow">Visibilidade</span>
                  <p className="section-description">Controle relacoes entre ofertas, grupos e ocultacao.</p>
                </div>
                <div className="admin-form-section-grid">
                  <label className="admin-field"><span>Linked offer IDs</span><input className="auth-input" value={productForm.linked_offer_ids} onChange={(event) => setProductForm((current) => ({ ...current, linked_offer_ids: event.target.value }))} /></label>
                  <label className="admin-field"><span>Additional offer IDs</span><input className="auth-input" value={productForm.additional_offer_ids} onChange={(event) => setProductForm((current) => ({ ...current, additional_offer_ids: event.target.value }))} /></label>
                  <label className="admin-field"><span>Hide offer IDs</span><input className="auth-input" value={productForm.hide_offer_ids} onChange={(event) => setProductForm((current) => ({ ...current, hide_offer_ids: event.target.value }))} /></label>
                </div>
              </section>
              <button type="submit" className="primary-button" disabled={saving}>{saving ? "Salvando..." : editingProductId ? activeView === "courseCards" ? "Atualizar card" : "Atualizar produto" : activeView === "courseCards" ? "Criar card" : "Criar produto"}</button>
            </form>
          </article>

          <article className="admin-panel glass-panel">
            <div className="admin-panel-heading"><div><span className="section-eyebrow">Itens</span><h2 className="section-title">{activeView === "courseCards" ? "Cards de curso" : "Produtos cadastrados"}</h2></div></div>
            <label className="admin-field admin-search-field">
              <span>Buscar</span>
              <input
                className="auth-input"
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
                placeholder="Filtrar por titulo, offer ID ou URL"
              />
            </label>
            {loadingProducts ? <PageState eyebrow="Admin" title="Carregando produtos" description="Lendo o catálogo do admin." tone="loading" /> : null}
            <div className="admin-list">
              {filteredProductCards.map((product) => (
                <article key={product.id} className="admin-list-card">
                  <div className="admin-product-card-main">
                    <div className="admin-product-card-media">
                      {product.banner_url ? (
                        <img
                          src={product.banner_url}
                          alt={product.title}
                          className="admin-product-card-image"
                        />
                      ) : (
                        <span className="admin-product-card-fallback">
                          {product.title.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="admin-product-card-copy">
                      <div className="admin-product-card-topline">
                        <strong>{product.title}</strong>
                        <div className="admin-product-card-badges">
                          <span className="admin-product-badge">{getAdminProductKind(product)}</span>
                          <span className={`admin-product-badge ${product.is_active ? "is-active" : "is-inactive"}`}>
                            {product.is_active ? "Ativo" : "Inativo"}
                          </span>
                          {product.is_global ? (
                            <span className="admin-product-badge is-global">Global</span>
                          ) : null}
                        </div>
                      </div>

                      <p className="admin-product-card-description">
                        {product.description || "Sem descricao cadastrada."}
                      </p>

                      <div className="admin-product-card-meta">
                        <span>
                          <strong>Offer ID:</strong> {product.offer_id || "sem offer id"}
                        </span>
                        <span>
                          <strong>Ordem:</strong> {product.sort_order}
                        </span>
                        <span>
                          <strong>Abertura:</strong> {product.open_mode}
                        </span>
                        {product.requires_external_signup ? (
                          <span>
                            <strong>Fluxo:</strong> cadastro externo
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="admin-card-actions">
                    <button type="button" className="secondary-button" onClick={() => startEditProduct(product)}>Editar</button>
                    <button type="button" className="secondary-button" onClick={() => handleDeleteProduct(product.id)}>Excluir</button>
                  </div>
                </article>
              ))}
            </div>
            {!loadingProducts && !filteredProductCards.length ? (
              <p className="feedback-note">{activeView === "courseCards" ? "Nenhum card de curso encontrado." : "Nenhum produto encontrado."}</p>
            ) : null}
          </article>
          </div>
        ) : null}

        {activeView === "courseModules" ? (
          <div className="admin-grid admin-grid-courses">
          <article className="admin-panel glass-panel">
            <div className="admin-panel-heading"><div><span className="section-eyebrow">Curso</span><h2 className="section-title">Conteúdo da trilha</h2></div></div>
            <label className="admin-field">
              <span>Curso</span>
              <select className="auth-input" value={selectedCourseProductId ?? ""} onChange={(event) => setSelectedCourseProductId(Number(event.target.value) || null)}>
                <option value="">Selecione</option>
                {courseProducts.map((product) => <option key={product.id} value={product.id}>{product.title}</option>)}
              </select>
            </label>
            <label className="admin-field admin-search-field">
              <span>Buscar modulo</span>
              <input
                className="auth-input"
                value={moduleSearch}
                onChange={(event) => setModuleSearch(event.target.value)}
                placeholder="Filtrar modulos"
              />
            </label>
            <form className="admin-form" onSubmit={handleSubmitModule}>
              <div className="admin-panel-heading compact">
                <h3>{editingModuleId ? "Editar módulo" : "Novo módulo"}</h3>
                {editingModuleId ? <button type="button" className="secondary-button" onClick={resetModuleForm}>Novo</button> : null}
              </div>
              <section className="admin-form-checklist">
                <span className="section-eyebrow">Checklist rapido</span>
                <div className="admin-form-checklist-grid">
                  <span>Curso selecionado</span>
                  <span>Titulo do modulo</span>
                  <span>Capa por URL ou preview</span>
                  <span>Ordem definida</span>
                </div>
              </section>

              <section className="admin-form-section">
                <div className="admin-form-section-head">
                  <span className="section-eyebrow">Módulo</span>
                  <p className="section-description">Estruture a trilha principal do curso selecionado.</p>
                </div>
                <div className="admin-form-section-grid">
                  <label className="admin-field"><span>Título</span><input className="auth-input" value={moduleForm.title} onChange={(event) => setModuleForm((current) => ({ ...current, title: event.target.value }))} /></label>
                  <label className="admin-field"><span>Cover URL</span><input className="auth-input" value={moduleForm.cover_url} onChange={(event) => setModuleForm((current) => ({ ...current, cover_url: event.target.value }))} /></label>
                  <label className="admin-field"><span>Sort order</span><input className="auth-input" type="number" value={moduleForm.sort_order} onChange={(event) => setModuleForm((current) => ({ ...current, sort_order: event.target.value }))} /></label>
                  <label className="admin-field admin-field-span-2">
                    <span>Preview local da capa</span>
                    <input
                      className="auth-input"
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      onChange={(event) => handleLocalImagePreview(event, moduleLocalPreview, setModuleLocalPreview)}
                    />
                    <small className="admin-upload-note">O arquivo local aparece no preview, mas o salvamento final ainda acontece pela URL.</small>
                  </label>
                </div>
              </section>
              {moduleLocalPreview || moduleForm.cover_url.trim() ? (
                <div className="admin-media-preview">
                  <span className="section-eyebrow">Preview</span>
                  <div className="admin-media-frame admin-media-frame-cover">
                    <img src={moduleLocalPreview || moduleForm.cover_url} alt="Preview da capa do modulo" className="admin-media-image" />
                  </div>
                </div>
              ) : null}
              <button type="submit" className="primary-button" disabled={saving || !selectedCourseProductId}>{editingModuleId ? "Atualizar módulo" : "Criar módulo"}</button>
            </form>
            {loadingModules ? <PageState eyebrow="Admin" title="Carregando módulos" description="Buscando módulos e aulas." tone="loading" /> : null}
            <div className="admin-list">
              {filteredModules.map((module) => (
                <article key={module.id} className={`admin-list-card ${selectedModuleId === module.id ? "is-selected" : ""}`}>
                  <div className="admin-product-card-main" onClick={() => setSelectedModuleId(module.id)}>
                    <div className="admin-product-card-media">
                      {module.cover_url ? (
                        <img src={module.cover_url} alt={module.title} className="admin-product-card-image" />
                      ) : (
                        <span className="admin-product-card-fallback">{module.title.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="admin-product-card-copy">
                      <div className="admin-product-card-topline">
                        <strong>{module.title}</strong>
                        <div className="admin-product-card-badges">
                          <span className="admin-product-badge">Modulo</span>
                          <span className={`admin-product-badge ${selectedModuleId === module.id ? "is-active" : ""}`}>
                            {selectedModuleId === module.id ? "Selecionado" : "Disponivel"}
                          </span>
                        </div>
                      </div>
                      <div className="admin-product-card-meta">
                        <span><strong>Aulas:</strong> {module.lessons.length}</span>
                        <span><strong>Ordem:</strong> {module.sort_order}</span>
                      </div>
                    </div>
                  </div>
                  <div className="admin-card-actions">
                    <button type="button" className="secondary-button" onClick={() => startEditModule(module)}>Editar</button>
                    <button type="button" className="secondary-button" onClick={() => handleDeleteModule(module.id)}>Excluir</button>
                  </div>
                </article>
              ))}
            </div>
            {!loadingModules && !filteredModules.length ? (
              <p className="feedback-note">Nenhum modulo encontrado.</p>
            ) : null}
          </article>

          <article className="admin-panel glass-panel">
            <div className="admin-panel-heading"><div><span className="section-eyebrow">Aulas</span><h2 className="section-title">{selectedModule ? selectedModule.title : "Selecione um módulo"}</h2></div></div>
            <label className="admin-field admin-search-field">
              <span>Buscar aula</span>
              <input
                className="auth-input"
                value={lessonSearch}
                onChange={(event) => setLessonSearch(event.target.value)}
                placeholder="Filtrar aulas"
              />
            </label>
            <form className="admin-form" onSubmit={handleSubmitLesson}>
              <div className="admin-panel-heading compact">
                <h3>{editingLessonId ? "Editar aula" : "Nova aula"}</h3>
                {editingLessonId ? <button type="button" className="secondary-button" onClick={resetLessonForm}>Nova</button> : null}
              </div>
              <section className="admin-form-checklist">
                <span className="section-eyebrow">Checklist rapido</span>
                <div className="admin-form-checklist-grid">
                  <span>Modulo selecionado</span>
                  <span>Titulo da aula</span>
                  <span>Video URL valida</span>
                  <span>Thumbnail e materiais opcionais</span>
                </div>
              </section>

              <section className="admin-form-section">
                <div className="admin-form-section-head">
                  <span className="section-eyebrow">Aula</span>
                  <p className="section-description">Monte a experiencia da aula com video, thumbnail e materiais.</p>
                </div>
                <div className="admin-form-section-grid">
                  <label className="admin-field"><span>Título</span><input className="auth-input" value={lessonForm.title} onChange={(event) => setLessonForm((current) => ({ ...current, title: event.target.value }))} /></label>
                  <label className="admin-field admin-field-span-2"><span>Descrição</span><textarea className="auth-input admin-textarea" value={lessonForm.description} onChange={(event) => setLessonForm((current) => ({ ...current, description: event.target.value }))} /></label>
                  <label className="admin-field admin-field-span-2"><span>Vídeo URL</span><input className="auth-input" value={lessonForm.video_url} onChange={(event) => setLessonForm((current) => ({ ...current, video_url: event.target.value }))} /></label>
                  <label className="admin-field"><span>Thumbnail URL</span><input className="auth-input" value={lessonForm.thumbnail_url} onChange={(event) => setLessonForm((current) => ({ ...current, thumbnail_url: event.target.value }))} /></label>
                  <label className="admin-field"><span>Sort order</span><input className="auth-input" type="number" value={lessonForm.sort_order} onChange={(event) => setLessonForm((current) => ({ ...current, sort_order: event.target.value }))} /></label>
                  <label className="admin-field admin-field-span-2">
                    <span>Preview local da thumbnail</span>
                    <input
                      className="auth-input"
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      onChange={(event) => handleLocalImagePreview(event, lessonThumbnailLocalPreview, setLessonThumbnailLocalPreview)}
                    />
                    <small className="admin-upload-note">A thumbnail local e so visual. Para gravar a aula, continue informando a URL da thumbnail.</small>
                  </label>
                </div>
              </section>
              {lessonThumbnailLocalPreview || lessonForm.thumbnail_url.trim() || lessonForm.video_url.trim() ? (
                <div className="admin-media-preview admin-media-preview-lesson">
                  <span className="section-eyebrow">Preview</span>
                  <div className="admin-media-preview-grid">
                    {lessonThumbnailLocalPreview || lessonForm.thumbnail_url.trim() ? (
                      <div className="admin-media-frame">
                        <img src={lessonThumbnailLocalPreview || lessonForm.thumbnail_url} alt="Preview da thumbnail" className="admin-media-image" />
                      </div>
                    ) : null}
                    {lessonForm.video_url.trim() ? (
                      <div className="admin-media-frame admin-video-frame">
                        <iframe
                          src={getAdminEmbedVideoUrl(lessonForm.video_url)}
                          title="Preview do video"
                          className="admin-video-embed"
                          allow="autoplay; fullscreen; picture-in-picture"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
              <section className="admin-form-section">
                <div className="admin-form-section-head">
                  <span className="section-eyebrow">Materiais</span>
                  <p className="section-description">Adicione apoios em linhas separadas no formato titulo | URL.</p>
                </div>
                <label className="admin-field"><span>Materiais</span><textarea className="auth-input admin-textarea" value={lessonForm.materials} onChange={(event) => setLessonForm((current) => ({ ...current, materials: event.target.value }))} placeholder="Título | https://url-do-material" /></label>
              </section>
              <button type="submit" className="primary-button" disabled={saving || !selectedModuleId}>{editingLessonId ? "Atualizar aula" : "Criar aula"}</button>
            </form>
            <div className="admin-list">
              {filteredLessons.map((lesson) => (
                <article key={lesson.id} className="admin-list-card">
                  <div className="admin-product-card-main">
                    <div className="admin-product-card-media">
                      {lesson.thumbnail_url ? (
                        <img src={lesson.thumbnail_url} alt={lesson.title} className="admin-product-card-image" />
                      ) : (
                        <span className="admin-product-card-fallback">{lesson.title.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="admin-product-card-copy">
                      <div className="admin-product-card-topline">
                        <strong>{lesson.title}</strong>
                        <div className="admin-product-card-badges">
                          <span className="admin-product-badge">Aula</span>
                          <span className="admin-product-badge">{lesson.materials.length} materiais</span>
                        </div>
                      </div>
                      <p className="admin-product-card-description">
                        {lesson.description || "Sem descricao cadastrada."}
                      </p>
                      <div className="admin-product-card-meta">
                        <span><strong>Ordem:</strong> {lesson.sort_order}</span>
                        <span><strong>Video:</strong> {lesson.video_url ? "configurado" : "nao informado"}</span>
                      </div>
                    </div>
                  </div>
                  <div className="admin-card-actions">
                    <button type="button" className="secondary-button" onClick={() => startEditLesson(lesson)}>Editar</button>
                    <button type="button" className="secondary-button" onClick={() => handleDeleteLesson(lesson.id)}>Excluir</button>
                  </div>
                </article>
              ))}
            </div>
            {selectedModule && !filteredLessons.length ? (
              <p className="feedback-note">Nenhuma aula encontrada.</p>
            ) : null}
          </article>
          </div>
        ) : null}

        {activeView === "users" ? (
          <div className="admin-grid">
          <article className="admin-panel glass-panel">
            <div className="admin-panel-heading"><div><span className="section-eyebrow">Membros</span><h2 className="section-title">Usuários cadastrados</h2></div></div>
            <label className="admin-field admin-search-field">
              <span>Buscar</span>
              <input
                className="auth-input"
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="Filtrar por nome, e-mail ou documento"
              />
            </label>
            {loadingUsers ? <PageState eyebrow="Admin" title="Carregando usuários" description="Lendo a base principal." tone="loading" /> : null}
            <div className="admin-list">
              {filteredUsers.map((user) => (
                <article key={user.document} className={`admin-list-card ${selectedUserDocument === user.document ? "is-selected" : ""}`}>
                  <div className="admin-product-card-main" onClick={() => setSelectedUserDocument(user.document)}>
                    <div className="admin-user-avatar">
                      {(user.name || user.document).slice(0, 2).toUpperCase()}
                    </div>
                    <div className="admin-product-card-copy">
                      <div className="admin-product-card-topline">
                        <strong>{user.name || user.document}</strong>
                        <div className="admin-product-card-badges">
                          <span className={`admin-product-badge ${selectedUserDocument === user.document ? "is-active" : ""}`}>
                            {selectedUserDocument === user.document ? "Selecionado" : "Membro"}
                          </span>
                          {user.status ? (
                            <span className="admin-product-badge">{user.status}</span>
                          ) : null}
                        </div>
                      </div>
                      <p className="admin-product-card-description">
                        {user.email || "Sem e-mail cadastrado."}
                      </p>
                      <div className="admin-product-card-meta">
                        <span><strong>Documento:</strong> {user.document}</span>
                        <span><strong>Offers:</strong> {user.offer_ids.length}</span>
                        <span><strong>Externos:</strong> {user.external_signup_completed.length}</span>
                      </div>
                    </div>
                  </div>
                  <div className="admin-card-actions">
                    <button type="button" className="secondary-button" onClick={() => setSelectedUserDocument(user.document)}>Editar</button>
                    <button type="button" className="secondary-button" onClick={() => handleDeleteUser(user.document)}>Excluir</button>
                  </div>
                </article>
              ))}
            </div>
            {!loadingUsers && !filteredUsers.length ? (
              <p className="feedback-note">Nenhum usuario encontrado.</p>
            ) : null}
          </article>

          <article className="admin-panel glass-panel">
            {selectedUser ? (
              <>
                <div className="admin-panel-heading"><div><span className="section-eyebrow">Editar</span><h2 className="section-title">{selectedUser.name || selectedUser.document}</h2></div></div>
                <form className="admin-form" onSubmit={handleSaveUser}>
                  <section className="admin-form-checklist">
                    <span className="section-eyebrow">Checklist rapido</span>
                    <div className="admin-form-checklist-grid">
                      <span>Documento bloqueado para referencia</span>
                      <span>Dados pessoais atualizados</span>
                      <span>Offers revisados</span>
                      <span>Status e webhook conferidos</span>
                    </div>
                  </section>

                  <section className="admin-form-section">
                    <div className="admin-form-section-head">
                      <span className="section-eyebrow">Perfil</span>
                      <p className="section-description">Informacoes centrais do membro selecionado.</p>
                    </div>
                    <div className="admin-form-section-grid">
                      <label className="admin-field"><span>Documento</span><input className="auth-input" value={selectedUser.document} disabled /></label>
                      <label className="admin-field"><span>Nome</span><input className="auth-input" value={userForm.name} onChange={(event) => setUserForm((current) => ({ ...current, name: event.target.value }))} /></label>
                      <label className="admin-field"><span>Status</span><input className="auth-input" value={userForm.status} onChange={(event) => setUserForm((current) => ({ ...current, status: event.target.value }))} /></label>
                      <label className="admin-field"><span>E-mail</span><input className="auth-input" value={userForm.email} onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))} /></label>
                      <label className="admin-field"><span>Telefone</span><input className="auth-input" value={userForm.phone_number} onChange={(event) => setUserForm((current) => ({ ...current, phone_number: event.target.value }))} /></label>
                      <label className="admin-field"><span>UTM source</span><input className="auth-input" value={userForm.utm_src} onChange={(event) => setUserForm((current) => ({ ...current, utm_src: event.target.value }))} /></label>
                    </div>
                  </section>

                  <section className="admin-form-section">
                    <div className="admin-form-section-head">
                      <span className="section-eyebrow">Permissões</span>
                      <p className="section-description">Gerencie acessos, ofertas e cadastros externos concluidos.</p>
                    </div>
                    <div className="admin-form-section-grid">
                      <label className="admin-field"><span>Offer IDs</span><input className="auth-input" value={userForm.offer_ids} onChange={(event) => setUserForm((current) => ({ ...current, offer_ids: event.target.value }))} /></label>
                      <label className="admin-field admin-field-span-2"><span>Cadastros externos concluídos</span><input className="auth-input" value={userForm.external_signup_completed} onChange={(event) => setUserForm((current) => ({ ...current, external_signup_completed: event.target.value }))} /></label>
                    </div>
                  </section>

                  <section className="admin-form-section">
                    <div className="admin-form-section-head">
                      <span className="section-eyebrow">Webhook</span>
                      <p className="section-description">Controle a data de criacao/importacao sincronizada.</p>
                    </div>
                    <div className="admin-form-section-grid">
                      <label className="admin-field"><span>Webhook created at</span><input className="auth-input" type="datetime-local" value={userForm.webhook_created_at} onChange={(event) => setUserForm((current) => ({ ...current, webhook_created_at: event.target.value }))} /></label>
                    </div>
                  </section>
                  <button type="submit" className="primary-button" disabled={saving}>Salvar usuário</button>
                </form>
              </>
            ) : (
              <PageState eyebrow="Admin" title="Selecione um usuário" description="Edite dados e permissões do membro selecionado." />
            )}
          </article>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default AdminPage;
