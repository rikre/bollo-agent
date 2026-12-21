import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountDialog } from "./account-dialog";

vi.mock("@/components/auth-provider", () => ({
  useAuth: () => ({ user: { id: "personal-user", roles: [], team: null } }),
}));

const overview = { totalCent: 1000, availableCent: 1000, titles: [], records: [] };
const ok = (data: unknown) => Response.json({ data });

function renderDialog() {
  const onClose = vi.fn();
  render(<AccountDialog open initialTab="invoice" onClose={onClose} onOpenWatermark={vi.fn()} />);
  return onClose;
}

describe("个人用户自助开票", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("关闭新增抬头只关闭最上层，切回个人时清除企业税号，超额不提交", async () => {
    const user = userEvent.setup();
    const fetcher = vi.fn().mockResolvedValueOnce(ok(overview));
    vi.stubGlobal("fetch", fetcher);
    const close = renderDialog();
    await user.click(await screen.findByRole("button", { name: "申请开票" }));
    await user.type(screen.getByLabelText("开票金额"), "10.01");
    await user.click(screen.getByRole("button", { name: "新增抬头" }));
    const modal = within(screen.getByRole("dialog", { name: "新增发票抬头" }));
    await user.selectOptions(modal.getByLabelText("发票主体"), "company");
    await user.type(modal.getByLabelText("纳税人识别号"), "TEST123");
    await user.selectOptions(modal.getByLabelText("发票主体"), "personal");
    expect(modal.queryByLabelText("纳税人识别号")).not.toBeInTheDocument();
    expect(modal.getByLabelText("发票类型")).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(close).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "提交申请" }));
    expect(screen.getByRole("alert")).toHaveTextContent("不能超过");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("保存并选中抬头，提交成功才刷新额度", async () => {
    const user = userEvent.setup();
    const title = { id: "title-id", subject: "personal", name: "示例", email: "user@example.com", taxId: "" };
    const fetcher = vi.fn()
      .mockResolvedValueOnce(ok(overview))
      .mockResolvedValueOnce(ok(title))
      .mockResolvedValueOnce(ok({ id: "application-id" }))
      .mockResolvedValueOnce(ok({ ...overview, availableCent: 0, titles: [title] }));
    vi.stubGlobal("fetch", fetcher);
    renderDialog();
    await user.click(await screen.findByRole("button", { name: "申请开票" }));
    await user.click(screen.getByRole("button", { name: "全部开票" }));
    await user.click(screen.getByRole("button", { name: "新增抬头" }));
    await user.type(screen.getByLabelText("发票抬头"), title.name);
    await user.type(screen.getByLabelText("接收邮箱"), title.email);
    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByRole("radio")).toBeChecked();
    await user.click(screen.getByRole("button", { name: "提交申请" }));
    expect(await screen.findByRole("button", { name: "申请开票" })).toBeDisabled();
    expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({
      titleId: title.id, note: "", amountCent: 1000, requestId: expect.any(String),
    });
  });
});
