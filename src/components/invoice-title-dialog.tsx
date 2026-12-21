"use client";

import { useCallback, useState, type FormEvent } from "react";
import { ArcoButton, ArcoInput, ArcoSelect } from "@/components/ui/arco";
import { Modal } from "@/components/ui/modal";
import { titleSchema, type InvoiceTitle, type TitleInput } from "@/lib/invoices";
import { accountRequest, requestMessage } from "./account-data";

const field = "flex flex-col gap-2 text-[13px] font-medium";
const required = <span aria-hidden="true" className="text-danger">*</span>;

export function InvoiceTitleDialog({ onClose, onSave }: {
  onClose: () => void;
  onSave: (title: InvoiceTitle) => void;
}) {
  const [subject, setSubject] = useState<TitleInput["subject"]>("personal");
  const [name, setName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const close = useCallback(() => { if (!saving) onClose(); }, [onClose, saving]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const result = titleSchema.safeParse({ subject, name, email, taxId });
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    setError("");
    setSaving(true);
    try {
      onSave(await accountRequest<InvoiceTitle>("invoices/titles", result.data));
    } catch (e) {
      setError(requestMessage(e));
      setSaving(false);
    }
  }

  return (
    <Modal open title="新增发票抬头" onClose={close} showCloseButton={!saving}
      className="max-h-[90dvh] w-[calc(100%-32px)] max-w-[560px] overflow-y-auto bg-surface-elevated p-5 sm:p-6">
      <h3 className="pr-10 text-lg font-semibold">新增发票抬头</h3>
      <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
        保存后可重复使用。每笔申请会保留提交时的抬头和邮箱。
      </p>
      <form onSubmit={save} noValidate>
        <fieldset disabled={saving} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className={field}>
              <span>发票主体 {required}</span>
              <ArcoSelect value={subject} required aria-label="发票主体" className="h-9 bg-surface"
                onChange={(event) => {
                  setSubject(event.target.value === "company" ? "company" : "personal");
                  setName("");
                  setTaxId("");
                  setError("");
                }}>
                <option value="personal">个人</option>
                <option value="company">企业</option>
              </ArcoSelect>
            </label>
            <label className={field}>
              <span>发票类型 {required}</span>
              <ArcoSelect disabled aria-label="发票类型" className="h-9 bg-surface text-muted-foreground">
                <option>普通发票</option>
              </ArcoSelect>
            </label>
          </div>
          <label className={field}>
            <span>发票抬头 {required}</span>
            <ArcoInput required aria-label="发票抬头" value={name} maxLength={120} className="h-9"
              placeholder={subject === "personal" ? "请输入个人姓名" : "请输入企业全称"}
              onChange={(event) => setName(event.target.value)} />
          </label>
          {subject === "company" && (
            <label className={field}>
              <span>纳税人识别号 {required}</span>
              <ArcoInput required aria-label="纳税人识别号" className="h-9" value={taxId} maxLength={20}
                placeholder="请输入企业税号" onChange={(event) => setTaxId(event.target.value)} />
            </label>
          )}
          <label className={field}>
            <span>接收邮箱 {required}</span>
            <ArcoInput required aria-label="接收邮箱" type="email" maxLength={254} value={email} className="h-9"
              placeholder="请输入接收电子发票的邮箱" onChange={(event) => setEmail(event.target.value)} />
          </label>
        </fieldset>
        {error && <p role="alert" className="mt-4 text-[13px] text-danger">{error}</p>}
        <div className="mt-6 flex justify-end gap-3 border-t border-border pt-4">
          <ArcoButton size="large" disabled={saving} onClick={close}>取消</ArcoButton>
          <ArcoButton size="large" variant="primary" type="submit" disabled={saving}>
            {saving ? "保存中…" : "保存"}
          </ArcoButton>
        </div>
      </form>
    </Modal>
  );
}
