"use client";

import { useEffect, useState } from "react";
import { ArcoButton } from "@/components/ui/arco";

export class AccountRequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

export async function accountRequest<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/account/" + path, {
    signal, cache: "no-store",
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new AccountRequestError(payload.error?.message ?? "请求失败，请稍后重试", payload.error?.code);
  }
  return payload.data;
}

export function requestMessage(error: unknown) {
  return error instanceof AccountRequestError ? error.message : "网络异常，请稍后重试";
}

export function useAccountData<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  function reload() {
    setError("");
    setData(undefined);
    setAttempt((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    accountRequest<T>(path, undefined, signal)
      .then((result) => { if (!signal.aborted) setData(result); })
      .catch((e) => { if (!signal.aborted) setError(requestMessage(e)); });
    return () => controller.abort();
  }, [path, attempt]);
  const fallback = error ? (
    <div role="alert" className="space-y-3 py-12 text-center text-sm">
      <p>{error}</p>
      <ArcoButton onClick={reload}>重新加载</ArcoButton>
    </div>
  ) : <p role="status" className="py-12 text-center text-sm text-muted-foreground">加载中…</p>;
  return { data, setData, reload, fallback };
}
