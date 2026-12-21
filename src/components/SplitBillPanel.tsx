"use client";

import { useMemo } from "react";
import {
  CheckCircle2,
  CreditCard,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { useCart, type CartEntry } from "@/components/CartContext";
import { distributeEqualSplitPaise, formatPricePaise } from "@/lib/pricing";
import type { MenuItem, PaymentMethod } from "@/types/canteen";

const METHOD_LABELS: Array<{ id: PaymentMethod; label: string }> = [
  { id: "card", label: "Card" },
  { id: "upi", label: "UPI" },
  { id: "campus_wallet", label: "Wallet" },
  { id: "counter_pay", label: "Counter" },
];

export function SplitBillPanel({
  cart,
  menuById,
  liveTotalPaise,
  compact = false,
}: {
  cart: CartEntry[];
  menuById: ReadonlyMap<string, MenuItem>;
  liveTotalPaise: number;
  compact?: boolean;
}) {
  const {
    splitEnabled,
    splitMode,
    splitMembers,
    splitAssignments,
    setSplitEnabled,
    setSplitMode,
    setSplitMembers,
    setSplitAssignment,
  } = useCart();

  const sharesByMember = useMemo(() => {
    const map = new Map<string, number>();
    if (!splitEnabled || splitMembers.length === 0) return map;

    if (splitMode === "equal") {
      const shares = distributeEqualSplitPaise(
        liveTotalPaise,
        splitMembers.length
      );
      splitMembers.forEach((m, idx) => map.set(m.id, shares[idx] ?? 0));
      return map;
    }

    for (const m of splitMembers) {
      map.set(m.id, 0);
    }

    let sharedPool = 0;
    for (const entry of cart) {
      const unit = menuById.get(entry.menuItemId)?.pricePaise ?? entry.pricePaise;
      const lineTotal = unit * entry.quantity;
      const assignedId = splitAssignments[entry.menuItemId];
      if (assignedId && map.has(assignedId)) {
        map.set(assignedId, (map.get(assignedId) ?? 0) + lineTotal);
      } else {
        sharedPool += lineTotal;
      }
    }

    if (sharedPool > 0) {
      const parts = distributeEqualSplitPaise(sharedPool, splitMembers.length);
      splitMembers.forEach((m, idx) =>
        map.set(m.id, (map.get(m.id) ?? 0) + (parts[idx] ?? 0))
      );
    }

    return map;
  }, [
    splitEnabled,
    splitMode,
    splitMembers,
    splitAssignments,
    cart,
    menuById,
    liveTotalPaise,
  ]);

  function addFriend() {
    if (splitMembers.length >= 8) return;
    const nextNum = splitMembers.length + 1;
    setSplitMembers((prev) => [
      ...prev,
      {
        id: `member-${Date.now().toString(36)}-${nextNum}`,
        name: `Friend ${nextNum}`,
        paymentMethod: "card",
        cardLast4: "1234",
        paid: false,
      },
    ]);
  }

  function removeFriend(id: string) {
    if (splitMembers.length <= 2) return;
    setSplitMembers((prev) => prev.filter((m) => m.id !== id));
  }

  function updateMember(
    id: string,
    patch: Partial<(typeof splitMembers)[number]>
  ) {
    setSplitMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  }

  const paidCount = splitMembers.filter((m) => m.paid).length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-tiu-blue" aria-hidden="true" />
          <div>
            <div className="text-xs font-extrabold text-slate-900 sm:text-sm">
              Group Order &amp; Split Bill
            </div>
            <div className="text-xs text-slate-600">
              Each student can pay their own share by Card / UPI before ordering
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-pressed={splitEnabled}
          onClick={() => setSplitEnabled(!splitEnabled)}
          className={`min-h-[44px] rounded-full px-3.5 text-xs font-extrabold transition ${
            splitEnabled
              ? "bg-tiu-navy text-white"
              : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
          }`}
        >
          {splitEnabled ? "Split ON ✓" : "Split Bill"}
        </button>
      </div>

      {splitEnabled && (
        <div className="mt-3 space-y-3 border-t border-slate-200 pt-3">
          {/* Mode Toggle */}
          <div role="group" aria-label="Split bill mode" className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={splitMode === "equal"}
              onClick={() => setSplitMode("equal")}
              className={`min-h-[44px] rounded-xl text-xs font-bold transition ${
                splitMode === "equal"
                  ? "bg-tiu-navy text-white"
                  : "border border-slate-300 bg-white text-slate-800"
              }`}
            >
              Split Equally
            </button>
            <button
              type="button"
              aria-pressed={splitMode === "by_item"}
              onClick={() => setSplitMode("by_item")}
              className={`min-h-[44px] rounded-xl text-xs font-bold transition ${
                splitMode === "by_item"
                  ? "bg-tiu-navy text-white"
                  : "border border-slate-300 bg-white text-slate-800"
              }`}
            >
              Pay My Own Items
            </button>
          </div>

          {/* Item assignment when "Pay My Own Items" is active */}
          {splitMode === "by_item" && (
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-2.5">
              <div className="text-xs font-bold text-slate-600">
                Assign items to a friend (unassigned items split equally):
              </div>
              {cart.map((entry) => (
                <div
                  key={entry.menuItemId}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="truncate font-semibold text-slate-800">
                    {entry.quantity}× {entry.name}
                  </span>
                  <select
                    aria-label={`Assign ${entry.name} to member`}
                    value={splitAssignments[entry.menuItemId] ?? ""}
                    onChange={(e) =>
                      setSplitAssignment(entry.menuItemId, e.target.value)
                    }
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs font-bold text-slate-800"
                  >
                    <option value="">Shared equally</option>
                    {splitMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name || "Student"}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* Member Cards */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>
                Group Members ({splitMembers.length}) • {paidCount}/
                {splitMembers.length} paid
              </span>
              {splitMembers.length < 8 && (
                <button
                  type="button"
                  onClick={addFriend}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-emerald-100 px-3 text-xs font-extrabold text-emerald-900 hover:bg-emerald-200"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Friend
                </button>
              )}
            </div>

            {splitMembers.map((member) => {
              const sharePaise = sharesByMember.get(member.id) ?? 0;
              return (
                <div
                  key={member.id}
                  className={`rounded-xl border bg-white p-2.5 ${
                    member.paid ? "border-emerald-300" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      aria-label={`Name for group member ${member.name || "Student"}`}
                      value={member.name}
                      onChange={(e) =>
                        updateMember(member.id, { name: e.target.value })
                      }
                      placeholder="Student Name"
                      className="min-h-[40px] flex-1 rounded-lg border border-slate-300 px-2.5 text-xs font-bold text-slate-900 focus:border-tiu-navy"
                    />
                    <span className="rounded-lg bg-tiu-navy px-2.5 py-1 text-xs font-extrabold text-white">
                      {formatPricePaise(sharePaise)}
                    </span>
                    {splitMembers.length > 2 && (
                      <button
                        type="button"
                        aria-label={`Remove ${member.name}`}
                        onClick={() => removeFriend(member.id)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 hover:text-rose-900"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div
                    className={`mt-2 flex flex-wrap items-center justify-between gap-1.5 ${
                      compact ? "text-xs" : "text-xs"
                    }`}
                  >
                    <div
                      role="group"
                      aria-label={`Payment method for ${member.name || "student"}`}
                      className="flex flex-wrap gap-1"
                    >
                      {METHOD_LABELS.map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          aria-pressed={member.paymentMethod === pm.id}
                          onClick={() =>
                            updateMember(member.id, {
                              paymentMethod: pm.id,
                              cardLast4:
                                pm.id === "card"
                                  ? member.cardLast4 ?? "4242"
                                  : undefined,
                            })
                          }
                          className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-xs font-bold ${
                            member.paymentMethod === pm.id
                              ? "border-tiu-navy bg-tiu-navy/10 text-tiu-navy"
                              : "border-slate-300 text-slate-700"
                          }`}
                        >
                          {pm.id === "card" ? "💳 " : ""}
                          {pm.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {member.paymentMethod === "card" && (
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          aria-label={`Card last 4 digits for ${member.name || "student"}`}
                          value={member.cardLast4 ?? ""}
                          onChange={(e) =>
                            updateMember(member.id, {
                              cardLast4: e.target.value
                                .replace(/\D/g, "")
                                .slice(0, 4),
                            })
                          }
                          placeholder="Last 4"
                          className="min-h-[36px] w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-900 placeholder:text-slate-500"
                        />
                      )}

                      <button
                        type="button"
                        aria-pressed={member.paid}
                        onClick={() =>
                          updateMember(member.id, { paid: !member.paid })
                        }
                        className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 py-1 text-xs font-extrabold transition ${
                          member.paid
                            ? "bg-emerald-700 text-white"
                            : "bg-tiu-saffron text-tiu-navy hover:bg-amber-400"
                        }`}
                      >
                        {member.paid ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Paid
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                            Pay Share
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
