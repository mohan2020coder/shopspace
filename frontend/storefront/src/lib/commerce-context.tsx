"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { apiErrorMessage, cartApi, wishlistApi } from "./api";
import { useAuth } from "./auth-context";
import type { Cart, Product, WishlistItem } from "./types";

interface CommerceContextValue {
  cart: Cart | null;
  wishlist: WishlistItem[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addToCart: (productSlug: string, quantity?: number) => Promise<Cart>;
  updateQuantity: (itemId: number, quantity: number) => Promise<Cart>;
  removeItem: (itemId: number) => Promise<Cart>;
  clearCart: () => Promise<void>;
  applyCoupon: (code: string) => Promise<Cart>;
  removeCoupon: () => Promise<Cart>;
  setShipping: (code: string) => Promise<Cart>;
  isWishlisted: (productSlug: string) => boolean;
  toggleWishlist: (product: Product) => Promise<boolean>;
}

const CommerceContext = createContext<CommerceContextValue | null>(null);

export function CommerceProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setCart(null);
    setWishlist([]);
    setError(null);
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    if (!user) {
      reset();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [nextCart, nextWishlist] = await Promise.all([
        cartApi.get(),
        wishlistApi.list(),
      ]);
      setCart(nextCart);
      setWishlist(nextWishlist);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load your cart."));
    } finally {
      setLoading(false);
    }
  }, [user, reset]);

  useEffect(() => {
    if (authLoading) return;
    if (user) {
      void refresh();
    } else {
      reset();
    }
  }, [authLoading, user, refresh, reset]);

  const addToCart = useCallback(
    async (productSlug: string, quantity = 1) => {
      if (!user) throw new Error("Please sign in to add items to your cart.");
      const nextCart = await cartApi.add(productSlug, quantity);
      setCart(nextCart);
      return nextCart;
    },
    [user],
  );

  const updateQuantity = useCallback(
    async (itemId: number, quantity: number) => {
      if (!user) throw new Error("Please sign in to update your cart.");
      const nextCart = await cartApi.update(itemId, quantity);
      setCart(nextCart);
      return nextCart;
    },
    [user],
  );

  const removeItem = useCallback(
    async (itemId: number) => {
      if (!user) throw new Error("Please sign in to update your cart.");
      const nextCart = await cartApi.remove(itemId);
      setCart(nextCart);
      return nextCart;
    },
    [user],
  );

  const clearCart = useCallback(async () => {
    if (!user) throw new Error("Please sign in to update your cart.");
    await cartApi.clear();
    setCart((current) =>
      current
        ? {
            ...current,
            items: [],
            item_count: 0,
            distinct_item_count: 0,
            totals: [],
            coupon: null,
            coupon_message: null,
            updated_at: new Date().toISOString(),
          }
        : current,
    );
  }, [user]);

  const applyCoupon = useCallback(
    async (code: string) => {
      if (!user) throw new Error("Please sign in to use a coupon.");
      const nextCart = await cartApi.applyCoupon(code);
      setCart(nextCart);
      return nextCart;
    },
    [user],
  );

  const removeCoupon = useCallback(async () => {
    if (!user) throw new Error("Please sign in to update your cart.");
    const nextCart = await cartApi.removeCoupon();
    setCart(nextCart);
    return nextCart;
  }, [user]);

  const setShipping = useCallback(
    async (code: string) => {
      if (!user) throw new Error("Please sign in to update shipping.");
      const nextCart = await cartApi.setShipping(code);
      setCart(nextCart);
      return nextCart;
    },
    [user],
  );

  const isWishlisted = useCallback(
    (productSlug: string) =>
      wishlist.some((item) => item.product.slug === productSlug),
    [wishlist],
  );

  const toggleWishlist = useCallback(
    async (product: Product) => {
      if (!user) throw new Error("Please sign in to save products.");
      if (wishlist.some((item) => item.product.slug === product.slug)) {
        await wishlistApi.remove(product.slug);
        setWishlist((current) =>
          current.filter((item) => item.product.slug !== product.slug),
        );
        return false;
      }
      const item = await wishlistApi.add(product.slug);
      setWishlist((current) =>
        current.some((entry) => entry.id === item.id)
          ? current
          : [item, ...current],
      );
      return true;
    },
    [user, wishlist],
  );

  return (
    <CommerceContext.Provider
      value={{
        cart,
        wishlist,
        loading,
        error,
        refresh,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        applyCoupon,
        removeCoupon,
        setShipping,
        isWishlisted,
        toggleWishlist,
      }}
    >
      {children}
    </CommerceContext.Provider>
  );
}

export function useCommerce(): CommerceContextValue {
  const ctx = useContext(CommerceContext);
  if (!ctx) {
    throw new Error("useCommerce must be used within a CommerceProvider");
  }
  return ctx;
}
