'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  changeCustomerPassword,
  loginCustomer,
  logoutCustomer,
  logoutCustomerEverywhere,
  refreshCustomerSession,
  registerCustomer,
  setAccessToken,
  updateCustomerProfile,
  type AuthenticatedUser,
} from '@/lib/api/auth-client';
import {
  addCartProduct,
  clearCart,
  createCheckoutOrder,
  getCart,
  removeCartItem,
  setCartItemQuantity,
  type CartView,
  type CheckoutOrderView,
} from '@/lib/api/cart-client';

type SessionState = 'loading' | 'authenticated' | 'unauthenticated';

interface CustomerContextValue {
  user: AuthenticatedUser | null;
  status: SessionState;
  cartCount: number;
  login(input: { identifier: string; password: string }): Promise<void>;
  register(input: {
    fullName: string;
    email?: string;
    phone?: string;
    password: string;
  }): Promise<void>;
  logout(): Promise<void>;
  logoutAll(): Promise<void>;
  updateProfile(input: {
    fullName: string;
    email: string | null;
    phone: string | null;
  }): Promise<void>;
  changePassword(input: { currentPassword: string; newPassword: string }): Promise<void>;
  refreshCart(): Promise<CartView>;
  addToCart(productId: string, quantity?: number): Promise<CartView>;
  setCartQuantity(itemId: string, quantity: number): Promise<CartView>;
  removeFromCart(itemId: string): Promise<void>;
  emptyCart(): Promise<void>;
  placeOrder(
    items: Array<{ cartItemId: string; quantity: number }>,
    idempotencyKey: string,
  ): Promise<CheckoutOrderView>;
}

const CustomerContext = createContext<CustomerContextValue | null>(null);

export function CustomerProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [status, setStatus] = useState<SessionState>('loading');
  const [cartCount, setCartCount] = useState(0);

  const refreshCart = useCallback(async () => {
    const cart = await getCart();
    setCartCount(cart.itemCount);
    return cart;
  }, []);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const session = await refreshCustomerSession();
        if (!active) return;
        if (!session) {
          setUser(null);
          setStatus('unauthenticated');
          setCartCount(0);
          return;
        }
        setUser(session.user);
        setStatus('authenticated');
        try {
          const cart = await getCart();
          if (active) setCartCount(cart.itemCount);
        } catch {
          if (active) setCartCount(0);
        }
      } catch {
        if (active) {
          setUser(null);
          setStatus('unauthenticated');
          setCartCount(0);
        }
      }
    };
    const expired = () => {
      setAccessToken(null);
      setUser(null);
      setStatus('unauthenticated');
      setCartCount(0);
    };
    window.addEventListener('customer-session-expired', expired);
    void restore();
    return () => {
      active = false;
      window.removeEventListener('customer-session-expired', expired);
    };
  }, []);

  const login = useCallback(async (input: { identifier: string; password: string }) => {
    const result = await loginCustomer(input);
    setUser(result.user);
    setStatus('authenticated');
    try {
      const cart = await getCart();
      setCartCount(cart.itemCount);
    } catch {
      setCartCount(0);
    }
  }, []);

  const register = useCallback(
    async (input: { fullName: string; email?: string; phone?: string; password: string }) => {
      const result = await registerCustomer(input);
      setUser(result.user);
      setStatus('authenticated');
      try {
        const cart = await getCart();
        setCartCount(cart.itemCount);
      } catch {
        setCartCount(0);
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await logoutCustomer();
    } finally {
      setUser(null);
      setStatus('unauthenticated');
      setCartCount(0);
    }
  }, []);

  const logoutAll = useCallback(async () => {
    await logoutCustomerEverywhere();
    setUser(null);
    setStatus('unauthenticated');
    setCartCount(0);
  }, []);

  const updateProfile = useCallback(
    async (input: { fullName: string; email: string | null; phone: string | null }) => {
      setUser(await updateCustomerProfile(input));
    },
    [],
  );

  const changePassword = useCallback(
    async (input: { currentPassword: string; newPassword: string }) => {
      await changeCustomerPassword(input);
      setAccessToken(null);
      setUser(null);
      setStatus('unauthenticated');
      setCartCount(0);
    },
    [],
  );

  const addToCart = useCallback(async (productId: string, quantity = 1) => {
    const cart = await addCartProduct(productId, quantity);
    setCartCount(cart.itemCount);
    return cart;
  }, []);

  const placeOrder = useCallback(
    async (items: Array<{ cartItemId: string; quantity: number }>, idempotencyKey: string) => {
      const order = await createCheckoutOrder(items, idempotencyKey);
      setCartCount(0);
      return order;
    },
    [],
  );

  const setCartQuantity = useCallback(async (itemId: string, quantity: number) => {
    const cart = await setCartItemQuantity(itemId, quantity);
    setCartCount(cart.itemCount);
    return cart;
  }, []);

  const removeFromCart = useCallback(
    async (itemId: string) => {
      await removeCartItem(itemId);
      await refreshCart();
    },
    [refreshCart],
  );

  const emptyCart = useCallback(async () => {
    await clearCart();
    setCartCount(0);
  }, []);

  const value = useMemo<CustomerContextValue>(
    () => ({
      user,
      status,
      cartCount,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      changePassword,
      refreshCart,
      addToCart,
      setCartQuantity,
      removeFromCart,
      emptyCart,
      placeOrder,
    }),
    [
      user,
      status,
      cartCount,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      changePassword,
      refreshCart,
      addToCart,
      setCartQuantity,
      removeFromCart,
      emptyCart,
      placeOrder,
    ],
  );

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export function useCustomer(): CustomerContextValue {
  const context = useContext(CustomerContext);
  if (!context) throw new Error('useCustomer must be used within CustomerProvider.');
  return context;
}
