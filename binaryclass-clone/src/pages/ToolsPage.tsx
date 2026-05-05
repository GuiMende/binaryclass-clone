import React, { useEffect, useMemo, useState } from "react";
import PageState from "../components/PageState";
import {
  createPlanilhaOperation,
  getPlanilhaDailyGoal,
  getPlanilhaOperations,
  getPlanilhaSettings,
  updatePlanilhaSettings,
  type PlanilhaDailyGoal,
  type PlanilhaOperation,
  type PlanilhaSettings,
  type ProductItem,
} from "../services/api";

interface ToolsPageProps {
  planilhaProduct: ProductItem | null;
  planilhaUrl: string;
  hasPlanilhaAccess: boolean | null;
  loadingPlanilhaAccess: boolean;
  planilhaError: string;
  token: string;
}

const ToolsPage: React.FC<ToolsPageProps> = ({
  planilhaProduct,
  planilhaUrl,
  hasPlanilhaAccess,
  loadingPlanilhaAccess,
  planilhaError,
  token,
}) => {
  const [settings, setSettings] = useState<PlanilhaSettings | null>(null);
  const [operations, setOperations] = useState<PlanilhaOperation[]>([]);
  const [dailyGoal, setDailyGoal] = useState<PlanilhaDailyGoal | null>(null);
  const [loadingSnapshot, setLoadingSnapshot] = useState(false);
  const [snapshotError, setSnapshotError] = useState("");
  const [operationType, setOperationType] = useState<"CALL" | "PUT" | null>(
    null,
  );
  const [amountInput, setAmountInput] = useState("");
  const [resultInput, setResultInput] = useState("");
  const [resultMode, setResultMode] = useState<"GAIN" | "LOSS" | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [submittingOperation, setSubmittingOperation] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<PlanilhaSettings | null>(
    null,
  );
  const [settingsError, setSettingsError] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const toolUrl =
    planilhaProduct?.accessUrl || planilhaProduct?.productUrl || planilhaUrl;
  const statusLabel = loadingPlanilhaAccess
    ? "Validando acesso"
    : hasPlanilhaAccess
      ? "Acesso confirmado"
      : "Acesso pendente";

  useEffect(() => {
    let cancelled = false;

    async function loadSnapshot() {
      if (!token || !hasPlanilhaAccess) {
        setSettings(null);
        setOperations([]);
        setDailyGoal(null);
        setSnapshotError("");
        return;
      }

      setLoadingSnapshot(true);
      setSnapshotError("");

      try {
        const [settingsResponse, operationsResponse, goalResponse] =
          await Promise.all([
            getPlanilhaSettings(token),
            getPlanilhaOperations(token),
            getPlanilhaDailyGoal(token),
          ]);

        if (!cancelled) {
          setSettings(settingsResponse.settings);
          setSettingsDraft(settingsResponse.settings);
          setOperations(operationsResponse.operations || []);
          setDailyGoal(goalResponse.dailyGoal);
        }
      } catch (error) {
        if (!cancelled) {
          setSnapshotError(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar os dados internos da planilha",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingSnapshot(false);
        }
      }
    }

    loadSnapshot();

    return () => {
      cancelled = true;
    };
  }, [hasPlanilhaAccess, token]);

  const recentOperations = useMemo(() => operations.slice(0, 5), [operations]);
  const netResult = useMemo(
    () =>
      recentOperations.reduce(
        (total, operation) => total + Number(operation.result || 0),
        0,
      ),
    [recentOperations],
  );
  const positiveOperations = useMemo(
    () =>
      recentOperations.filter((operation) => Number(operation.result || 0) >= 0)
        .length,
    [recentOperations],
  );

  async function refreshSnapshot() {
    if (!token || !hasPlanilhaAccess) return;

    const [settingsResponse, operationsResponse, goalResponse] =
      await Promise.all([
        getPlanilhaSettings(token),
        getPlanilhaOperations(token),
        getPlanilhaDailyGoal(token),
      ]);

    setSettings(settingsResponse.settings);
    setSettingsDraft(settingsResponse.settings);
    setOperations(operationsResponse.operations || []);
    setDailyGoal(goalResponse.dailyGoal);
  }

  function parseCurrencyInput(value: string) {
    const normalized = value
      .replace(/[^0-9,.-]/g, "")
      .replace(/\./g, "")
      .replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function formatCurrencyInput(value: string) {
    const numeric = parseCurrencyInput(value);
    if (!value.trim()) return "";
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
    }).format(numeric);
  }

  async function handleSubmitOperation(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!operationType) {
      setSubmitError("Selecione se a operação foi COMPRA ou VENDA.");
      return;
    }

    if (!resultMode) {
      setSubmitError("Selecione se o resultado foi ganho ou perda.");
      return;
    }

    const amount = parseCurrencyInput(amountInput);
    const resultValue = parseCurrencyInput(resultInput);

    if (!amount || !resultValue) {
      setSubmitError("Informe valores válidos para entrada e resultado.");
      return;
    }

    setSubmittingOperation(true);
    setSubmitError("");

    try {
      await createPlanilhaOperation(token, {
        type: operationType,
        amount,
        result:
          resultMode === "LOSS"
            ? -Math.abs(resultValue)
            : Math.abs(resultValue),
      });

      await refreshSnapshot();
      setAmountInput("");
      setResultInput("");
      setResultMode(null);
      setOperationType(null);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Não foi possível registrar a operação",
      );
    } finally {
      setSubmittingOperation(false);
    }
  }

  function handleSettingsChange<K extends keyof PlanilhaSettings>(
    key: K,
    value: PlanilhaSettings[K],
  ) {
    setSettingsDraft((current) =>
      current ? { ...current, [key]: value } : current,
    );
  }

  async function handleSaveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settingsDraft) return;

    setSavingSettings(true);
    setSettingsError("");

    try {
      await updatePlanilhaSettings(token, settingsDraft);
      await refreshSnapshot();
    } catch (error) {
      setSettingsError(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar as configurações",
      );
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <>
      <section className="tools-premium-shell">
        <aside className="tools-side-rail glass-panel">
          <div className="tools-side-copy">
            <span className="section-eyebrow">Ferramentas</span>

            <p className="section-description">Metas, stop e operações.</p>
          </div>

          <div className="tools-side-stats">
            <article className="tools-side-stat">
              <span>Meta diária</span>
              <strong>
                R$ {Number(dailyGoal?.targetProfit || 0).toFixed(2)}
              </strong>
              <p>
                Atual: R$ {Number(dailyGoal?.currentProfit || 0).toFixed(2)}
              </p>
            </article>
            <article className="tools-side-stat">
              <span>Stop loss</span>
              <strong>R$ {Number(dailyGoal?.maxLoss || 0).toFixed(2)}</strong>
              <p>Atual: R$ {Number(dailyGoal?.currentLoss || 0).toFixed(2)}</p>
            </article>
            <article className="tools-side-stat">
              <span>Operações</span>
              <strong>
                {Number(dailyGoal?.operationsCount || 0)}/
                {Number(dailyGoal?.maxOperations || 0)}
              </strong>
              <p>
                Entrada: R${" "}
                {Number(settings?.defaultEntryAmount || 0).toFixed(2)}
              </p>
            </article>
          </div>
        </aside>

        <div className="tools-main-stack">
          <section className="tools-premium-hero glass-panel">
            <div className="tools-premium-copy">
              <span className="dashboard-hero-kicker">Ferramenta ativa</span>

              <p className="section-description">Abra e siga a rotina.</p>

              <div className="tools-hero-pills">
                <span>Metas</span>
                <span>Stop</span>
                <span>Operações</span>
              </div>

              <div className="home-tool-actions">
                <a
                  href={toolUrl}
                  className="primary-button"
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir planilha
                </a>
                <a href="#/catalogo" className="secondary-button">
                  Abrir catálogo
                </a>
              </div>
            </div>

            <article className="tools-status-card">
              <span className="tools-status-label">Status da integração</span>
              <strong>{statusLabel}</strong>
              <p>
                {loadingPlanilhaAccess && "Consultando backend."}
                {!loadingPlanilhaAccess &&
                  hasPlanilhaAccess &&
                  "Conta liberada."}
                {!loadingPlanilhaAccess &&
                  hasPlanilhaAccess === false &&
                  "Aguardando liberação."}
              </p>
            </article>
          </section>

          {!planilhaProduct && !loadingPlanilhaAccess ? (
            <PageState
              eyebrow="Ferramentas"
              title="Nenhuma ferramenta apareceu no catálogo atual"
              description="Nenhuma ferramenta compatível apareceu para esta conta."
              actionHref="#/catalogo"
              actionLabel="Abrir catálogo"
            />
          ) : null}

          {!loadingPlanilhaAccess && !loadingSnapshot && hasPlanilhaAccess ? (
            <section className="tools-insight-strip">
              <article className="tools-insight-card glass-panel tools-insight-card-primary">
                <span className="section-eyebrow">Leitura do dia</span>
                <strong>
                  {Number(dailyGoal?.currentProfit || 0) > 0
                    ? "Sessão em lucro"
                    : Number(dailyGoal?.currentLoss || 0) > 0
                      ? "Sessão em atenção"
                      : "Sessão iniciando"}
                </strong>
                <p>
                  {Number(dailyGoal?.currentProfit || 0) > 0
                    ? `Lucro atual de R$ ${Number(dailyGoal?.currentProfit || 0).toFixed(2)}.`
                    : Number(dailyGoal?.currentLoss || 0) > 0
                      ? `Perda atual de R$ ${Number(dailyGoal?.currentLoss || 0).toFixed(2)}.`
                      : "Sessão pronta."}
                </p>
                <a
                  href={toolUrl}
                  className="secondary-button tools-insight-link"
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir ambiente completo
                </a>
              </article>
            </section>
          ) : null}

          {loadingPlanilhaAccess ? (
            <PageState
              eyebrow="Ferramentas"
              title="Validando acesso da planilha"
              description="Confirmando o acesso desta conta."
              tone="loading"
            />
          ) : null}

          {!loadingPlanilhaAccess && planilhaError ? (
            <PageState
              eyebrow="Ferramentas"
              title="Não foi possível validar a planilha"
              description={planilhaError}
              tone="error"
              actionHref="#/home"
              actionLabel="Voltar para home"
            />
          ) : null}
        </div>
      </section>

      {/*<section className="planilha-inside-shell">
        <div className="course-section-header">
          <div>
            <span className="section-eyebrow">Painel interno</span>
            <h2 className="section-title">Resumo interno</h2>
            <p className="section-description">Metas, ajustes e registros.</p>
          </div>
          <a
            href={toolUrl}
            className="secondary-button"
            target="_blank"
            rel="noreferrer"
          >
            Abrir externo
          </a>
        </div>

        {loadingPlanilhaAccess || loadingSnapshot ? (
          <PageState
            eyebrow="Planilha"
            title="Carregando painel"
            description="Consultando metas e operações."
            tone="loading"
          />
        ) : null}

        {!loadingPlanilhaAccess && hasPlanilhaAccess === false ? (
          <PageState
            eyebrow="Planilha"
            title="Conta sem acesso à ferramenta"
            description="A sessão ainda não foi liberada."
          />
        ) : null}

        {!loadingPlanilhaAccess && hasPlanilhaAccess && snapshotError ? (
          <PageState
            eyebrow="Planilha"
            title="A ferramenta abriu, mas o painel falhou"
            description={snapshotError}
            tone="error"
            actionHref={toolUrl}
            actionLabel="Abrir planilha externa"
          />
        ) : null}

        {!loadingPlanilhaAccess &&
        hasPlanilhaAccess &&
        !loadingSnapshot &&
        !snapshotError ? (
          <>
            <div className="planilha-summary-grid">
              <article className="planilha-summary-card glass-panel">
                <span>Meta diária</span>
                <strong>
                  R$ {Number(dailyGoal?.targetProfit || 0).toFixed(2)}
                </strong>
                <p>
                  Lucro atual: R${" "}
                  {Number(dailyGoal?.currentProfit || 0).toFixed(2)}
                </p>
              </article>

              <article className="planilha-summary-card glass-panel">
                <span>Stop loss</span>
                <strong>R$ {Number(dailyGoal?.maxLoss || 0).toFixed(2)}</strong>
                <p>
                  Perda atual: R${" "}
                  {Number(dailyGoal?.currentLoss || 0).toFixed(2)}
                </p>
              </article>

              <article className="planilha-summary-card glass-panel">
                <span>Operações</span>
                <strong>
                  {Number(dailyGoal?.operationsCount || 0)}/
                  {Number(dailyGoal?.maxOperations || 0)}
                </strong>
                <p>
                  Entrada padrão: R${" "}
                  {Number(settings?.defaultEntryAmount || 0).toFixed(2)}
                </p>
              </article>
            </div>

            <div className="planilha-content-grid">
              <article className="planilha-panel glass-panel">
                <span className="section-eyebrow">Configurações-base</span>
                <h3>Parâmetros da conta</h3>
                <div className="planilha-config-list">
                  <div className="planilha-config-item">
                    <span>Meta diária</span>
                    <strong>
                      R$ {Number(settings?.dailyTargetProfit || 0).toFixed(2)}
                    </strong>
                  </div>
                  <div className="planilha-config-item">
                    <span>Stop diário</span>
                    <strong>
                      R$ {Number(settings?.dailyMaxLoss || 0).toFixed(2)}
                    </strong>
                  </div>
                  <div className="planilha-config-item">
                    <span>Máx. operações</span>
                    <strong>{Number(settings?.dailyMaxOperations || 0)}</strong>
                  </div>
                  <div className="planilha-config-item">
                    <span>Martingale</span>
                    <strong>
                      {settings?.enableMartingale ? "Ativo" : "Desativado"}
                    </strong>
                  </div>
                </div>
              </article>

              <article className="planilha-panel glass-panel">
                <span className="section-eyebrow">Configurar ferramenta</span>
                <h3>Ajustes</h3>
                {settingsDraft ? (
                  <form className="planilha-form" onSubmit={handleSaveSettings}>
                    <div className="planilha-settings-grid">
                      <div className="planilha-form-field">
                        <label>Meta diária</label>
                        <input
                          className="auth-input"
                          inputMode="decimal"
                          value={String(settingsDraft.dailyTargetProfit)}
                          onChange={(event) =>
                            handleSettingsChange(
                              "dailyTargetProfit",
                              Number(event.target.value || 0),
                            )
                          }
                        />
                      </div>
                      <div className="planilha-form-field">
                        <label>Stop diário</label>
                        <input
                          className="auth-input"
                          inputMode="decimal"
                          value={String(settingsDraft.dailyMaxLoss)}
                          onChange={(event) =>
                            handleSettingsChange(
                              "dailyMaxLoss",
                              Number(event.target.value || 0),
                            )
                          }
                        />
                      </div>
                      <div className="planilha-form-field">
                        <label>Máx. operações</label>
                        <input
                          className="auth-input"
                          inputMode="numeric"
                          value={String(settingsDraft.dailyMaxOperations)}
                          onChange={(event) =>
                            handleSettingsChange(
                              "dailyMaxOperations",
                              Number(event.target.value || 0),
                            )
                          }
                        />
                      </div>
                      <div className="planilha-form-field">
                        <label>Entrada padrão</label>
                        <input
                          className="auth-input"
                          inputMode="decimal"
                          value={String(settingsDraft.defaultEntryAmount)}
                          onChange={(event) =>
                            handleSettingsChange(
                              "defaultEntryAmount",
                              Number(event.target.value || 0),
                            )
                          }
                        />
                      </div>
                    </div>

                    <label className="planilha-checkbox-row">
                      <input
                        type="checkbox"
                        checked={settingsDraft.enableMartingale}
                        onChange={(event) =>
                          handleSettingsChange(
                            "enableMartingale",
                            event.target.checked,
                          )
                        }
                      />
                      <span>Habilitar martingale</span>
                    </label>

                    <div className="planilha-settings-grid">
                      <div className="planilha-form-field">
                        <label>Multiplicador</label>
                        <input
                          className="auth-input"
                          inputMode="decimal"
                          value={String(settingsDraft.martingaleMultiplier)}
                          onChange={(event) =>
                            handleSettingsChange(
                              "martingaleMultiplier",
                              Number(event.target.value || 0),
                            )
                          }
                          disabled={!settingsDraft.enableMartingale}
                        />
                      </div>
                      <div className="planilha-form-field">
                        <label>Nível máximo</label>
                        <input
                          className="auth-input"
                          inputMode="numeric"
                          value={String(settingsDraft.maxMartingaleLevel)}
                          onChange={(event) =>
                            handleSettingsChange(
                              "maxMartingaleLevel",
                              Number(event.target.value || 0),
                            )
                          }
                          disabled={!settingsDraft.enableMartingale}
                        />
                      </div>
                    </div>

                    <button
                      className="primary-button"
                      type="submit"
                      disabled={savingSettings}
                    >
                      {savingSettings ? "Salvando..." : "Salvar configurações"}
                    </button>
                    {settingsError ? (
                      <p className="feedback-error">{settingsError}</p>
                    ) : null}
                  </form>
                ) : (
                  <p className="feedback-note">Configurações indisponíveis.</p>
                )}
              </article>

              <article className="planilha-panel glass-panel">
                <span className="section-eyebrow">Registrar operação</span>
                <h3>Novo registro</h3>
                <form
                  className="planilha-form"
                  onSubmit={handleSubmitOperation}
                >
                  <div className="planilha-toggle-grid">
                    <button
                      type="button"
                      className={`planilha-toggle ${operationType === "CALL" ? "is-active" : ""}`}
                      onClick={() => setOperationType("CALL")}
                    >
                      COMPRA
                    </button>
                    <button
                      type="button"
                      className={`planilha-toggle ${operationType === "PUT" ? "is-active is-danger" : ""}`}
                      onClick={() => setOperationType("PUT")}
                    >
                      VENDA
                    </button>
                  </div>

                  <div className="planilha-form-field">
                    <label>Valor da entrada</label>
                    <input
                      className="auth-input"
                      inputMode="decimal"
                      value={amountInput}
                      onChange={(event) => setAmountInput(event.target.value)}
                      onBlur={() =>
                        setAmountInput(formatCurrencyInput(amountInput))
                      }
                      placeholder="R$ 0,00"
                    />
                  </div>

                  <div className="planilha-form-field">
                    <label>Resultado</label>
                    <div className="planilha-toggle-inline">
                      <button
                        type="button"
                        className={`planilha-mini-toggle ${resultMode === "GAIN" ? "is-active" : ""}`}
                        onClick={() => setResultMode("GAIN")}
                      >
                        Ganho
                      </button>
                      <button
                        type="button"
                        className={`planilha-mini-toggle ${resultMode === "LOSS" ? "is-active is-danger" : ""}`}
                        onClick={() => setResultMode("LOSS")}
                      >
                        Perda
                      </button>
                    </div>
                    <input
                      className="auth-input"
                      inputMode="decimal"
                      value={resultInput}
                      onChange={(event) => setResultInput(event.target.value)}
                      onBlur={() =>
                        setResultInput(formatCurrencyInput(resultInput))
                      }
                      placeholder="R$ 0,00"
                    />
                  </div>

                  <button
                    className="primary-button"
                    type="submit"
                    disabled={submittingOperation}
                  >
                    {submittingOperation
                      ? "Registrando..."
                      : "Registrar operação"}
                  </button>
                  {submitError ? (
                    <p className="feedback-error">{submitError}</p>
                  ) : null}
                </form>
              </article>

              <article className="planilha-panel glass-panel">
                <span className="section-eyebrow">Operações recentes</span>
                <h3>Últimos lançamentos</h3>
                {recentOperations.length ? (
                  <div className="planilha-operations-list">
                    {recentOperations.map((operation) => (
                      <div
                        key={operation.id}
                        className="planilha-operation-item"
                      >
                        <div>
                          <strong>
                            {operation.type === "CALL" ? "COMPRA" : "VENDA"}
                          </strong>
                          <p>
                            {new Date(operation.createdAt).toLocaleString(
                              "pt-BR",
                            )}
                          </p>
                        </div>
                        <div className="planilha-operation-values">
                          <span>
                            Entrada: R$ {Number(operation.amount).toFixed(2)}
                          </span>
                          <strong
                            className={
                              Number(operation.result) >= 0
                                ? "planilha-result-positive"
                                : "planilha-result-negative"
                            }
                          >
                            {Number(operation.result) >= 0 ? "+" : ""}R${" "}
                            {Number(operation.result).toFixed(2)}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="feedback-note">Nenhuma operação registrada.</p>
                )}
              </article>
            </div>
          </>
        ) : null}
      </section>*/}
    </>
  );
};

export default ToolsPage;
