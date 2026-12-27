/** '내 이용권'의 등록 PC 목록. 이용권은 한 번에 한 PC(사용 중)에서만 작동한다. */

export type CustomerDevice = {
  id?: string;
  inUse?: boolean;
  displayDeviceId: string;
  status: string;
  lastSeenAt: string | null;
  appVersion: string | null;
  registeredAt?: string | null;
};

export type DeviceRow = CustomerDevice & {
  id: string;
  inUse: boolean;
  canSwitch: boolean;
  canRemove: boolean;
};

/** 해제된 PC는 빼고, 사용 중인 PC를 맨 위에, 나머지는 최근에 쓴 순서로 보여 준다. */
export function deviceRows(devices: CustomerDevice[] | null | undefined, hasOpenSubscription: boolean): DeviceRow[] {
  if (!Array.isArray(devices)) return [];
  const seen = (row: CustomerDevice) => Date.parse(row.lastSeenAt ?? row.registeredAt ?? "") || 0;
  return devices
    .filter((row) => row.status === "active" && typeof row.id === "string" && row.id)
    .map((row) => {
      const inUse = Boolean(row.inUse);
      return {
        ...row,
        id: row.id as string,
        inUse,
        canSwitch: hasOpenSubscription && !inUse,
        canRemove: !inUse,
      };
    })
    .sort((a, b) => Number(b.inUse) - Number(a.inUse) || seen(b) - seen(a));
}

export function inUseDevice(rows: DeviceRow[]): DeviceRow | null {
  return rows.find((row) => row.inUse) ?? null;
}

/** 'TM-V1-ABCD-…-WXYZ' 같은 긴 인증번호를 목록에서 알아보기 쉽게 앞뒤만 남긴다. */
export function shortDeviceId(displayDeviceId: string): string {
  const parts = displayDeviceId.split("-").filter(Boolean);
  if (parts.length <= 4) return displayDeviceId;
  return `${parts.slice(0, 3).join("-")}-…-${parts[parts.length - 1]}`;
}

export function formatSeen(value: string | null | undefined): string {
  if (!value) return "-";
  const time = Date.parse(value);
  if (Number.isNaN(time)) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(time));
}
