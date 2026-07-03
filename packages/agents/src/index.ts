// Entry point de los 4 agentes IA propios de la plataforma.
//
// El Daily Coach NO vive aquí — es un servicio externo ya construido.
// Su cliente está en packages/integrations/daily-coach.

export * as onboardingAgent from "./onboarding-agent";
export * as planGenerator from "./plan-generator";
export * as progressAnalyst from "./progress-analyst";
export * as recipeAssistant from "./recipe-assistant";
export * as exchangeRecommender from "./recommend-exchanges";
