"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  MenuItem,
  Order,
  PaymentMethod,
  SplitBillMode,
} from "@/types/canteen";

export interface CartEntry {
  menuItemId: string;
  name: string;
  pricePaise: number;
  isQuickGrab: boolean;
  quantity: number;
}

export interface GroupSplitMemberDraft {
  id: string;
  name: string;
  studentId?: string;
  paymentMethod: PaymentMethod;
  cardLast4?: string;
  paid: boolean;
}

interface StoredStateV1 {
  version: 1;
  cart: CartEntry[];
  selectedSlotId: string;
  studentName: string;
  studentId: string;
  recentOrders: Order[];
}

const STORAGE_KEY = "tiucanteen:state:v1";
export const MAX_ORDER_ITEM_QTY = 20;

const DEFAULT_STATE: StoredStateV1 = {
  version: 1,
  cart: [],
  selectedSlotId: "slot-1245",
  studentName: "",
  studentId: "",
  recentOrders: [],
};

const DEFAULT_GROUP_MEMBERS: GroupSplitMemberDraft[] = [
  {
    id: "member-1",
    name: "You",
    paymentMethod: "card",
    cardLast4: "4242",
    paid: false,
  },
  {
    id: "member-2",
    name: "Friend 2",
    paymentMethod: "upi",
    paid: false,
  },
];

interface CartContextValue {
  cart: CartEntry[];
  totalItems: number;
  totalPaise: number;
  isAllQuickGrab: boolean;
  selectedSlotId: string;
  studentName: string;
  studentId: string;
  recentOrders: Order[];
  isDrawerOpen: boolean;
  splitEnabled: boolean;
  splitMode: SplitBillMode;
  splitMembers: GroupSplitMemberDraft[];
  splitAssignments: Record<string, string>;
  setSplitEnabled: (enabled: boolean) => void;
  setSplitMode: (mode: SplitBillMode) => void;
  setSplitMembers: React.Dispatch<React.SetStateAction<GroupSplitMemberDraft[]>>;
  setSplitAssignment: (menuItemId: string, memberId: string) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: MenuItem) => void;
  decrementItem: (menuItemId: string) => void;
  setQuantity: (menuItemId: string, quantity: number) => void;
  replaceCartWithOrder: (order: Order, menu: MenuItem[]) => boolean;
  clearCart: () => void;
  setSelectedSlotId: (slotId: string) => void;
  setStudentProfile: (name: string, id: string) => void;
  savePlacedOrder: (order: Order) => void;
  removeSavedOrder: (id: string) => void;
  reconcileRecentOrders: (liveOrders: Order[]) => void;
  getSavedOrder: (id: string) => Order | null;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoredStateV1>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitMode, setSplitMode] = useState<SplitBillMode>("equal");
  const [splitMembers, setSplitMembers] = useState<GroupSplitMemberDraft[]>(
    DEFAULT_GROUP_MEMBERS
  );
  const [splitAssignments, setSplitAssignments] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredStateV1>;
        if (parsed && parsed.version === 1) {
          const safeCart = Array.isArray(parsed.cart)
            ? parsed.cart
                .filter(
                  (c): c is CartEntry =>
                    Boolean(c) &&
                    typeof c.menuItemId === "string" &&
                    typeof c.name === "string" &&
                    typeof c.pricePaise === "number" &&
                    Number.isFinite(c.pricePaise) &&
                    c.pricePaise >= 0 &&
                    typeof c.quantity === "number" &&
                    Number.isFinite(c.quantity) &&
                    c.quantity > 0
                )
                .map((c) => ({
                  ...c,
                  quantity: Math.min(Math.floor(c.quantity), MAX_ORDER_ITEM_QTY),
                }))
            : [];
          const validStatuses = new Set([
            "pending",
            "preparing",
            "ready",
            "picked_up",
            "completed",
            "cancelled",
          ]);
          const safeRecentOrders = Array.isArray(parsed.recentOrders)
            ? parsed.recentOrders.filter(
                (o): o is Order =>
                  Boolean(o) &&
                  typeof o.id === "string" &&
                  typeof o.tokenCode === "string" &&
                  typeof o.slotLabel === "string" &&
                  typeof o.createdAt === "string" &&
                  typeof o.status === "string" &&
                  validStatuses.has(o.status) &&
                  typeof o.totalPaise === "number" &&
                  Number.isFinite(o.totalPaise) &&
                  o.totalPaise >= 0 &&
                  Array.isArray(o.items)
              )
            : [];
          setState({
            version: 1,
            cart: safeCart,
            selectedSlotId:
              typeof parsed.selectedSlotId === "string"
                ? parsed.selectedSlotId
                : DEFAULT_STATE.selectedSlotId,
            studentName:
              typeof parsed.studentName === "string" ? parsed.studentName : "",
            studentId:
              typeof parsed.studentId === "string" ? parsed.studentId : "",
            recentOrders: safeRecentOrders,
          });
        }
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated]);

  useEffect(() => {
    const activeIds = new Set(state.cart.map((c) => c.menuItemId));
    setSplitAssignments((prev) => {
      const keys = Object.keys(prev);
      if (keys.every((id) => activeIds.has(id))) return prev;
      const next: Record<string, string> = {};
      for (const id of keys) {
        if (activeIds.has(id)) next[id] = prev[id];
      }
      return next;
    });
  }, [state.cart]);

  const addItem = useCallback((item: MenuItem) => {
    if (!item.isAvailable || item.dailyStock <= 0) return;
    const cap = Math.min(item.dailyStock, MAX_ORDER_ITEM_QTY);
    setState((prev) => {
      const existing = prev.cart.find((c) => c.menuItemId === item.id);
      if (existing) {
        if (existing.quantity >= cap) return prev;
        return {
          ...prev,
          cart: prev.cart.map((c) =>
            c.menuItemId === item.id
              ? {
                  ...c,
                  name: item.name,
                  pricePaise: item.pricePaise,
                  isQuickGrab: item.isQuickGrab,
                  quantity: c.quantity + 1,
                }
              : c
          ),
        };
      }
      return {
        ...prev,
        cart: [
          ...prev.cart,
          {
            menuItemId: item.id,
            name: item.name,
            pricePaise: item.pricePaise,
            isQuickGrab: item.isQuickGrab,
            quantity: 1,
          },
        ],
      };
    });
  }, []);

  const decrementItem = useCallback((menuItemId: string) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart
        .map((c) =>
          c.menuItemId === menuItemId ? { ...c, quantity: c.quantity - 1 } : c
        )
        .filter((c) => c.quantity > 0),
    }));
  }, []);

  const setQuantity = useCallback((menuItemId: string, quantity: number) => {
    if (!Number.isFinite(quantity)) return;
    const clamped = Math.min(Math.floor(quantity), MAX_ORDER_ITEM_QTY);
    setState((prev) => ({
      ...prev,
      cart:
        clamped <= 0
          ? prev.cart.filter((c) => c.menuItemId !== menuItemId)
          : prev.cart.map((c) =>
              c.menuItemId === menuItemId ? { ...c, quantity: clamped } : c
            ),
    }));
  }, []);

  const replaceCartWithOrder = useCallback((order: Order, menu: MenuItem[]) => {
    if (menu.length === 0) return false;
    const byId = new Map(menu.map((m) => [m.id, m]));
    const qtyByItemId = new Map<string, number>();
    for (const item of order.items) {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) continue;
      qtyByItemId.set(
        item.menuItemId,
        (qtyByItemId.get(item.menuItemId) ?? 0) + Math.floor(item.quantity)
      );
    }
    const nextCart: CartEntry[] = [];
    for (const [menuItemId, requestedQty] of qtyByItemId.entries()) {
      const live = byId.get(menuItemId);
      if (live && live.isAvailable && live.dailyStock > 0) {
        nextCart.push({
          menuItemId: live.id,
          name: live.name,
          pricePaise: live.pricePaise,
          isQuickGrab: live.isQuickGrab,
          quantity: Math.min(requestedQty, live.dailyStock, MAX_ORDER_ITEM_QTY),
        });
      }
    }
    if (nextCart.length === 0) return false;
    setSplitEnabled(false);
    setSplitMembers(DEFAULT_GROUP_MEMBERS);
    setSplitAssignments({});
    setState((prev) => ({
      ...prev,
      cart: nextCart,
    }));
    return true;
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
    setSplitEnabled(false);
    setSplitMembers(DEFAULT_GROUP_MEMBERS);
    setSplitAssignments({});
  }, []);

  const setSelectedSlotId = useCallback((slotId: string) => {
    setState((prev) => ({ ...prev, selectedSlotId: slotId }));
  }, []);

  const setStudentProfile = useCallback((studentName: string, studentId: string) => {
    setState((prev) => ({ ...prev, studentName, studentId }));
  }, []);

  const savePlacedOrder = useCallback((order: Order) => {
    setState((prev) => {
      const existing = prev.recentOrders.find((o) => o.id === order.id);
      const merged: Order =
        !order.qrToken && existing?.qrToken
          ? { ...order, qrToken: existing.qrToken }
          : order;
      const filtered = prev.recentOrders.filter((o) => o.id !== order.id);
      return {
        ...prev,
        studentName: merged.studentName,
        studentId: merged.studentId,
        recentOrders: [merged, ...filtered].slice(0, 8),
      };
    });
  }, []);

  const removeSavedOrder = useCallback((id: string) => {
    setState((prev) => {
      if (!prev.recentOrders.some((o) => o.id === id)) return prev;
      return {
        ...prev,
        recentOrders: prev.recentOrders.filter((o) => o.id !== id),
      };
    });
  }, []);

  const reconcileRecentOrders = useCallback((liveOrders: Order[]) => {
    if (liveOrders.length === 0) return;
    const byId = new Map(liveOrders.map((o) => [o.id, o]));
    setState((prev) => {
      if (prev.recentOrders.length === 0) return prev;
      let changed = false;
      const nextOrders = prev.recentOrders.map((saved) => {
        const live = byId.get(saved.id);
        if (!live) return saved;
        if (
          live.status === saved.status &&
          live.readyAt === saved.readyAt &&
          live.pickedUpAt === saved.pickedUpAt &&
          live.slotLabel === saved.slotLabel
        ) {
          return saved;
        }
        changed = true;
        return {
          ...live,
          ...(saved.qrToken && !live.qrToken ? { qrToken: saved.qrToken } : {}),
        };
      });
      return changed ? { ...prev, recentOrders: nextOrders } : prev;
    });
  }, []);

  const getSavedOrder = useCallback(
    (id: string) => state.recentOrders.find((o) => o.id === id) ?? null,
    [state.recentOrders]
  );

  const setSplitAssignment = useCallback(
    (menuItemId: string, memberId: string) => {
      setSplitAssignments((prev) => {
        const next = { ...prev };
        if (!memberId) {
          delete next[menuItemId];
        } else {
          next[menuItemId] = memberId;
        }
        return next;
      });
    },
    []
  );

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const value = useMemo<CartContextValue>(() => {
    const totalItems = state.cart.reduce((sum, c) => sum + c.quantity, 0);
    const totalPaise = state.cart.reduce(
      (sum, c) => sum + c.pricePaise * c.quantity,
      0
    );
    const isAllQuickGrab =
      state.cart.length > 0 && state.cart.every((c) => c.isQuickGrab);

    return {
      cart: state.cart,
      totalItems,
      totalPaise,
      isAllQuickGrab,
      selectedSlotId: state.selectedSlotId,
      studentName: state.studentName,
      studentId: state.studentId,
      recentOrders: state.recentOrders,
      isDrawerOpen,
      splitEnabled,
      splitMode,
      splitMembers,
      splitAssignments,
      setSplitEnabled,
      setSplitMode,
      setSplitMembers,
      setSplitAssignment,
      openDrawer,
      closeDrawer,
      addItem,
      decrementItem,
      setQuantity,
      replaceCartWithOrder,
      clearCart,
      setSelectedSlotId,
      setStudentProfile,
      savePlacedOrder,
      removeSavedOrder,
      reconcileRecentOrders,
      getSavedOrder,
    };
  }, [
    state,
    isDrawerOpen,
    splitEnabled,
    splitMode,
    splitMembers,
    splitAssignments,
    setSplitAssignment,
    openDrawer,
    closeDrawer,
    addItem,
    decrementItem,
    setQuantity,
    replaceCartWithOrder,
    clearCart,
    setSelectedSlotId,
    setStudentProfile,
    savePlacedOrder,
    removeSavedOrder,
    reconcileRecentOrders,
    getSavedOrder,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}
