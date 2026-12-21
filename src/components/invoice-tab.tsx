"use client";

import { useCallback, useState, type FormEvent } from "react";
import { ArcoButton, ArcoInput, ArcoSelect, ArcoTag } from "@/components/ui/arco";
import { ArrowLeftIcon, FileTextIcon, PlusIcon, RefreshCwIcon } from "@/components/icons";
import {
  money, parseAmount, statusLabels, subjectLabels, type InvoiceOverview, type InvoiceTitle,
} from "@/lib/invoices";
import { accountRequest, AccountRequestError, requestMessage, useAccountData } from "./account-data";
import { InvoiceTitleDialog } from "./invoice-title-dialog";

function Records({ data, status, setStatus, onApply, onRefresh }: {
  status: string;
  setStatus: (value: string) => void;
  data: InvoiceOverview;
  onApply: () => void;
  onRefresh: () => void;
}) {
  const records = data.records.filter((row) => !status || row.status === status);
  return (
    <>
      <dl className="grid grid-cols-2 divide-x divide-border border-b border-border pb-6">
        <div className="pr-2">
          <dt className="text-[13px] text-muted-foreground">累计可开票充值</dt>
          <dd className="mt-1 break-all text-xl font-semibold tabular-nums sm:text-2xl">{money(data.totalCent)}</dd>
        </div>
        <div className="pl-4 sm:pl-8">
          <dt className="text-[13px] text-muted-foreground">当前可申请金额</dt>
          <dd className="mt-1 break-all text-xl font-semibold tabular-nums sm:text-2xl">{money(data.availableCent)}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div>
          <h3 className="text-base font-semibold">申请记录</h3>
          <p className="mt-1 text-[13px] text-muted-foreground">查看申请进度，下载已开具的电子发票。</p>
        </div>
        <ArcoButton variant="primary" size="large" onClick={onApply} disabled={!data.availableCent}>
          <PlusIcon className="size-4" />申请开票
        </ArcoButton>
      </div>
      {!data.availableCent && (
        <p className="mb-4 text-[13px] text-muted-foreground">
          {data.totalCent ? "额度已用完，处理中和已开票的金额已扣除。" : "暂无可开票的个人积分充值订单。"}
        </p>
      )}
      <div className="flex items-center justify-between gap-2 border-y border-border py-4">
        <ArcoSelect aria-label="申请状态" value={status} className="w-32"
          onChange={(event) => setStatus(event.target.value)}>
          <option value="">全部状态</option>
          {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </ArcoSelect>
        <ArcoButton variant="text" onClick={onRefresh}><RefreshCwIcon className="size-3.5" />刷新</ArcoButton>
      </div>
      {!records.length ? (
        <div className="flex flex-col items-center gap-2 py-16 text-center">
          <FileTextIcon className="mb-1 size-8 text-muted-foreground" />
          <p className="font-medium">{status ? "没有符合条件的申请" : "暂无开票申请记录"}</p>
          {status ? <ArcoButton variant="text" onClick={() => setStatus("")}>查看全部状态</ArcoButton>
            : <p className="text-[13px] text-muted-foreground">提交开票申请后，记录会显示在这里。</p>}
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {records.map((row) => (
            <li key={row.id} className="space-y-2 py-5 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <strong className="break-all text-sm font-medium">{row.name}</strong>
                  <ArcoTag tone={row.status === "issued" ? "success" : row.status === "rejected" ? "danger" : "brand"}>
                    {statusLabels[row.status]}
                  </ArcoTag>
                </div>
                <strong className="text-base tabular-nums">{money(row.amountCent)}</strong>
              </div>
              <p className="break-all text-muted-foreground">{subjectLabels[row.subject]} · 普通发票 · {row.email}</p>
              {row.status === "rejected" && <p className="break-words text-danger">{row.rejectionReason || "申请已驳回，额度已退回。"}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <details className="min-w-0 break-all text-muted-foreground">
                  <summary className="cursor-pointer hover:text-foreground">
                    {new Date(row.createdAt).toLocaleString("zh-CN", { hour12: false })} · 申请详情
                  </summary>
                  <p className="mt-2">申请编号　{row.id}</p>
                  {row.taxId && <p>企业税号　{row.taxId}</p>}
                  {row.note && <p className="whitespace-pre-wrap">备注　{row.note}</p>}
                </details>
                {row.hasFile && <a className="text-brand" href={`/api/account/invoices/${row.id}/file`} download>下载发票</a>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        仅统计本人已支付且未退款的积分充值。会员订阅不计入额度，团队订单请联系客服。
      </p>
    </>
  );
}

type Draft = { amount: string; titleId: string; note: string; requestId: string };

export function InvoiceTab() {
  const { data, setData, fallback, reload } = useAccountData<InvoiceOverview>("invoices");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [adding, setAdding] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [success, setSuccess] = useState(false);
  const closeTitle = useCallback(() => setAdding(false), []);

  function saved(title: InvoiceTitle) {
    setData((current) => current && {
      ...current, titles: [title, ...current.titles.filter((t) => t.id !== title.id)],
    });
    setDraft((current) => current && { ...current, titleId: title.id });
    setError("");
    closeTitle();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || !data || sending) return;
    const amountCent = parseAmount(draft.amount);
    if (!amountCent) return setError("请输入大于零的金额，最多保留两位小数");
    if (amountCent > data.availableCent) return setError("开票金额不能超过当前可申请金额");
    if (!draft.titleId) return setError("请新增或选择发票抬头");
    setSending(true);
    setError("");
    try {
      await accountRequest("invoices", {
        titleId: draft.titleId, amountCent, note: draft.note, requestId: draft.requestId,
      });
      setDraft(null);
      setStatus("");
      setSuccess(true);
      reload();
    } catch (e) {
      setError(requestMessage(e));
      if (e instanceof AccountRequestError && e.code === "INSUFFICIENT_AMOUNT") reload();
    } finally {
      setSending(false);
    }
  }

  if (!data) return <>{success && <p role="status">开票申请已提交</p>}{fallback}</>;
  if (!draft) return (
    <div className="mx-auto max-w-[960px] text-sm">
      {success && <p role="status" className="mb-5 text-success">开票申请已提交，可在下方查看进度。</p>}
      <Records data={data} status={status} setStatus={setStatus} onRefresh={() => { setSuccess(false); reload(); }} onApply={() => {
        setSuccess(false);
        setError("");
        setDraft({ amount: "", note: "", titleId: data.titles[0]?.id ?? "", requestId: crypto.randomUUID() });
      }} />
    </div>
  );

  function back() {
    setDraft(null);
    setError("");
  }

  return (
    <div className="mx-auto max-w-[960px] text-sm">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <ArcoButton aria-label="返回申请记录" variant="text" className="px-2" disabled={sending} onClick={back}>
          <ArrowLeftIcon className="size-4" />
        </ArcoButton>
        <h3 className="text-base font-semibold">申请开票</h3>
      </div>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={sending} className="min-w-0 divide-y divide-border">
          <div className="space-y-3 py-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="invoice-amount" className="font-medium">开票金额 <span className="text-danger">*</span></label>
              <span className="text-xs text-muted-foreground">当前可申请金额　{money(data.availableCent)}</span>
            </div>
            <div className="flex items-center gap-3">
              <ArcoInput id="invoice-amount" aria-label="开票金额" required inputMode="decimal"
                value={draft.amount} placeholder="0.00" className="h-9 flex-1 tabular-nums"
                onChange={(event) => setDraft({ ...draft, amount: event.target.value })} />
              <ArcoButton size="large" disabled={!data.availableCent}
                onClick={() => setDraft({ ...draft, amount: (data.availableCent / 100).toFixed(2) })}>全部开票</ArcoButton>
            </div>
          </div>
          <div className="space-y-4 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-medium">选择发票抬头 <span className="text-danger">*</span></h4>
                <p className="mt-1 text-[13px] text-muted-foreground">抬头和接收邮箱可在下次申请时复用。</p>
              </div>
              {!!data.titles.length && <AddTitle onClick={() => setAdding(true)} />}
            </div>
            {!data.titles.length ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-surface p-4">
                <div>
                  <p className="font-medium">还没有保存发票抬头</p>
                  <p className="mt-1 text-[13px] text-muted-foreground">请先添加个人或企业抬头。</p>
                </div>
                <AddTitle onClick={() => setAdding(true)} />
              </div>
            ) : (
              <div role="radiogroup" aria-label="选择发票抬头" className="grid gap-3 sm:grid-cols-2">
                {data.titles.map((title) => (
                  <label key={title.id} className="flex min-w-0 cursor-pointer items-start gap-3 rounded-lg border border-border p-4 has-checked:border-brand/60 has-checked:bg-brand/5">
                    <input type="radio" className="mt-1 accent-brand" name="invoiceTitle" value={title.id}
                      checked={draft.titleId === title.id} onChange={() => setDraft({ ...draft, titleId: title.id })} />
                    <span className="min-w-0 space-y-1 break-all text-[13px] text-muted-foreground">
                      <span className="block font-medium text-foreground">{title.name}</span>
                      <span className="block">{subjectLabels[title.subject]} · 普通发票</span>
                      {title.taxId && <span className="block">税号　{title.taxId}</span>}
                      <span className="block">{title.email}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <label className="block space-y-2 py-5">
            <span className="flex justify-between font-medium">备注<span className="text-xs text-muted-foreground">{draft.note.length}/300</span></span>
            <textarea aria-label="备注" value={draft.note} rows={4} maxLength={300}
              onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              placeholder="选填，如有特殊说明请填写"
              className="block w-full rounded-[6px] bg-white/[0.05] p-3 text-[13px] outline-none ring-1 ring-white/[0.12] placeholder:text-muted-foreground focus:ring-2 focus:ring-brand/60" />
          </label>
          <div className="flex flex-wrap items-center justify-end gap-3 pt-5">
            {error && <p role="alert" className="mr-auto text-[13px] text-danger">{error}</p>}
            <ArcoButton size="large" disabled={sending} onClick={back}>取消</ArcoButton>
            <ArcoButton variant="primary" size="large" type="submit" disabled={sending || !data.availableCent}>
              {sending ? "提交中…" : "提交申请"}
            </ArcoButton>
          </div>
        </fieldset>
      </form>
      {adding && <InvoiceTitleDialog onClose={closeTitle} onSave={saved} />}
    </div>
  );
}

function AddTitle({ onClick }: { onClick: () => void }) {
  return <ArcoButton onClick={onClick}><PlusIcon className="size-4" />新增抬头</ArcoButton>;
}
