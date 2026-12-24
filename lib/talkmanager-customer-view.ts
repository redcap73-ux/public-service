export type TalkManagerApiFailureKind = "session" | "device" | "internal" | "other";

export type TrialEntitlementView = {
  planCode: string;
  isTrial: boolean;
  startsOn: string;
  endsOn: string;
  status: string;
  remainingDays: number | null;
  licenseIssued: boolean;
  idempotent: boolean;
};

export type CustomerSubscriptionView = {
  hasSubscription: boolean;
  subscription: null | {
    planCode: string;
    isTrial: boolean;
    startsOn: string;
    endsOn: string;
    remainingDays: number | null;
    status: string;
    contractAmount: number | null;
    nextBillingOn: string | null;
    licenseStatus: string | null;
    licenseValidUntil: string | null;
    refreshRequired: boolean;
  };
};

export type TrialEligibilityView = {
  eligible: boolean;
  reasons: string[];
  trialDays: number;
  trialEnabled: boolean;
};

export type PlanCatalogView = {
  trialDays: number;
  trialEnabled: boolean;
  monthlyPrice: number | null;
  plans: Array<{
    planCode: string;
    months: number;
    listPrice: number;
    discountRate: number;
    discountAmount: number;
    salePrice: number;
    monthlyEquivalent: number;
    saleEnabled: boolean;
  }>;
};

export type CheckoutPreviewView = {
  user: { name: string | null; email: string | null; phoneLast4: string | null };
  device: { displayDeviceId: string };
  quote: { planCode: string; months: number; listPrice: number; discountAmount: number; salePrice: number };
  currentTrial: { endsOn: string } | null;
  conversionPolicy: { summary: string } | null;
  payment: { mockEnabled: boolean; message: string };
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asIsoDate(value: unknown): string | null {
  const text = asString(value);
  return text && ISO_DATE.test(text) ? text : null;
}

function asBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export function classifyTalkManagerApiFailure(code: string | undefined): TalkManagerApiFailureKind {
  if (code === "UNAUTHORIZED" || code === "SESSION_INACTIVE") return "session";
  if (code === "DEVICE_NOT_REGISTERED") return "device";
  if (code === "INTERNAL_UNAVAILABLE" || code === "SIGNING_KEY_UNAVAILABLE" || code === "LICENSE_ISSUE_FAILED") {
    return "internal";
  }
  return "other";
}

export function describeTrialIneligibility(reasons: string[]): string {
  if (reasons.includes("TRIAL_DISABLED")) return "현재 무료 체험을 제공하지 않습니다.";
  if (reasons.includes("ACTIVE_SUBSCRIPTION_EXISTS")) return "이미 이용 중인 이용권이 있습니다.";
  if (reasons.includes("USER_TRIAL_USED") || reasons.includes("EMAIL_TRIAL_USED") || reasons.includes("DEVICE_TRIAL_USED")) {
    return "무료 체험을 이미 사용했습니다.";
  }
  return "현재 무료 체험을 신청할 수 없습니다.";
}

export function trialIssuedMessage(status: string, justIssued: boolean): string {
  if (status === "trialing") {
    return justIssued ? "무료 체험 이용권을 발급했습니다." : "기존 무료 체험 이용권을 확인했습니다.";
  }
  return "무료 체험 발급 내역을 확인했습니다.";
}

function readEndsOn(source: Record<string, unknown>): string | null {
  return asIsoDate(source.contractEndsOn) ?? asIsoDate(source.endsOn);
}

function readLicenseIssued(source: Record<string, unknown>): boolean {
  if (asString(source.licenseValidUntil) || asString(source.licenseStatus)) return true;
  const license = asRecord(source.license);
  if (!license) return false;
  return Boolean(asString(license.licenseId) || asRecord(license.payload) || asString(license.status));
}

export function parseTrialStartPayload(data: unknown): TrialEntitlementView | null {
  const root = asRecord(data);
  if (!root) return null;
  const nested = asRecord(root.subscription);
  const source = nested ?? root;
  const startsOn = asIsoDate(source.startsOn) ?? asIsoDate(root.startsOn);
  const endsOn = readEndsOn(source) ?? readEndsOn(root);
  const status = asString(source.status) ?? asString(source.subscriptionStatus) ?? asString(root.subscriptionStatus) ?? asString(root.status);
  const planCode = asString(source.planCode) ?? asString(root.planCode);
  if (!startsOn || !endsOn || !status || !planCode) return null;
  const isTrial = asBoolean(source.isTrial) ?? asBoolean(root.isTrial) ?? planCode === "TRIAL";
  return {
    planCode,
    isTrial,
    startsOn,
    endsOn,
    status,
    remainingDays: asNumber(root.remainingDays) ?? asNumber(source.remainingDays),
    licenseIssued: readLicenseIssued(root) || readLicenseIssued(source),
    idempotent: asBoolean(root.idempotent) ?? false,
  };
}

export function parseCustomerSubscriptionPayload(data: unknown): CustomerSubscriptionView | null {
  const root = asRecord(data);
  if (!root) return null;
  const hasSubscription = asBoolean(root.hasSubscription);
  if (hasSubscription == null) return null;
  if (!hasSubscription) return { hasSubscription: false, subscription: null };
  const nested = asRecord(root.subscription);
  if (!nested) return null;
  const startsOn = asIsoDate(nested.startsOn);
  const endsOn = readEndsOn(nested);
  const status = asString(nested.status);
  const planCode = asString(nested.planCode);
  if (!startsOn || !endsOn || !status || !planCode) return null;
  return {
    hasSubscription: true,
    subscription: {
      planCode,
      isTrial: asBoolean(nested.isTrial) ?? planCode === "TRIAL",
      startsOn,
      endsOn,
      remainingDays: asNumber(nested.remainingDays),
      status,
      contractAmount: asNumber(nested.contractAmount),
      nextBillingOn: asIsoDate(nested.nextBillingOn),
      licenseStatus: asString(nested.licenseStatus),
      licenseValidUntil: asString(nested.licenseValidUntil),
      refreshRequired: asBoolean(nested.refreshRequired) ?? false,
    },
  };
}

export function parseTrialEligibilityPayload(data: unknown): TrialEligibilityView | null {
  const root = asRecord(data);
  if (!root) return null;
  const eligible = asBoolean(root.eligible);
  const trialDays = asNumber(root.trialDays);
  const trialEnabled = asBoolean(root.trialEnabled);
  if (eligible == null || trialDays == null || trialEnabled == null) return null;
  return {
    eligible,
    reasons: asStringArray(root.reasons),
    trialDays,
    trialEnabled,
  };
}

export function parsePlanCatalogPayload(data: unknown): PlanCatalogView | null {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.plans)) return null;
  const trialDays = asNumber(root.trialDays);
  const trialEnabled = asBoolean(root.trialEnabled);
  if (trialDays == null || trialEnabled == null) return null;
  const plans = root.plans.flatMap((item) => {
    const plan = asRecord(item);
    if (!plan) return [];
    const planCode = asString(plan.planCode);
    const months = asNumber(plan.months);
    const listPrice = asNumber(plan.listPrice);
    const discountRate = asNumber(plan.discountRate);
    const discountAmount = asNumber(plan.discountAmount);
    const salePrice = asNumber(plan.salePrice);
    const monthlyEquivalent = asNumber(plan.monthlyEquivalent);
    const saleEnabled = asBoolean(plan.saleEnabled);
    if (
      !planCode ||
      months == null ||
      listPrice == null ||
      discountRate == null ||
      discountAmount == null ||
      salePrice == null ||
      monthlyEquivalent == null ||
      saleEnabled == null
    ) {
      return [];
    }
    return [{ planCode, months, listPrice, discountRate, discountAmount, salePrice, monthlyEquivalent, saleEnabled }];
  });
  if (plans.length !== root.plans.length) return null;
  return {
    trialDays,
    trialEnabled,
    monthlyPrice: asNumber(root.monthlyPrice),
    plans,
  };
}

export function parseCheckoutPreviewPayload(data: unknown): CheckoutPreviewView | null {
  const root = asRecord(data);
  if (!root) return null;
  const user = asRecord(root.user);
  const device = asRecord(root.device);
  const quote = asRecord(root.quote);
  const payment = asRecord(root.payment);
  if (!user || !device || !quote || !payment) return null;
  const displayDeviceId = asString(device.displayDeviceId);
  const planCode = asString(quote.planCode);
  const months = asNumber(quote.months);
  const listPrice = asNumber(quote.listPrice);
  const discountAmount = asNumber(quote.discountAmount);
  const salePrice = asNumber(quote.salePrice);
  const mockEnabled = asBoolean(payment.mockEnabled);
  const message = asString(payment.message) ?? "";
  if (!displayDeviceId || !planCode || months == null || listPrice == null || discountAmount == null || salePrice == null || mockEnabled == null) {
    return null;
  }
  let currentTrial: { endsOn: string } | null = null;
  if (root.currentTrial != null) {
    const trial = asRecord(root.currentTrial);
    const endsOn = trial ? readEndsOn(trial) : null;
    if (!endsOn) return null;
    currentTrial = { endsOn };
  }
  const conversion = asRecord(root.conversionPolicy);
  return {
    user: {
      name: asString(user.name),
      email: asString(user.email),
      phoneLast4: asString(user.phoneLast4),
    },
    device: { displayDeviceId },
    quote: { planCode, months, listPrice, discountAmount, salePrice },
    currentTrial,
    conversionPolicy: conversion && asString(conversion.summary) ? { summary: asString(conversion.summary)! } : null,
    payment: { mockEnabled, message },
  };
}

export function parseCheckoutPreparedPayload(data: unknown): (CheckoutPreviewView & { orderNo: string | null; prepared: boolean }) | null {
  const preview = parseCheckoutPreviewPayload(data);
  const root = asRecord(data);
  if (!root) return null;
  if (preview) {
    return {
      ...preview,
      orderNo: asString(root.orderNo),
      prepared: asBoolean(root.prepared) ?? false,
    };
  }
  const device = asRecord(root.device);
  const quote = asRecord(root.quote);
  const payment = asRecord(root.payment);
  if (!device || !quote || !payment) return null;
  const displayDeviceId = asString(device.displayDeviceId);
  const planCode = asString(quote.planCode);
  const months = asNumber(quote.months);
  const listPrice = asNumber(quote.listPrice);
  const discountAmount = asNumber(quote.discountAmount);
  const salePrice = asNumber(quote.salePrice);
  const mockEnabled = asBoolean(payment.mockEnabled);
  if (!displayDeviceId || !planCode || months == null || listPrice == null || discountAmount == null || salePrice == null || mockEnabled == null) {
    return null;
  }
  return {
    user: { name: null, email: null, phoneLast4: null },
    device: { displayDeviceId },
    quote: { planCode, months, listPrice, discountAmount, salePrice },
    currentTrial: null,
    conversionPolicy: null,
    payment: { mockEnabled, message: asString(payment.message) ?? "" },
    orderNo: asString(root.orderNo),
    prepared: asBoolean(root.prepared) ?? false,
  };
}

export function entitlementFromCustomerSubscription(
  payload: CustomerSubscriptionView | null,
): TrialEntitlementView | null {
  if (!payload?.hasSubscription || !payload.subscription) return null;
  return {
    planCode: payload.subscription.planCode,
    isTrial: payload.subscription.isTrial,
    startsOn: payload.subscription.startsOn,
    endsOn: payload.subscription.endsOn,
    status: payload.subscription.status,
    remainingDays: payload.subscription.remainingDays,
    licenseIssued: Boolean(payload.subscription.licenseStatus || payload.subscription.licenseValidUntil),
    idempotent: true,
  };
}
