import React, { createContext, useState, useEffect, useContext, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { usePushNotifications } from '../hooks/usePushNotifications';

import { API_BASE_URL } from '../config';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const logoutInProgress = useRef(false);
    // In-memory cache — avoids extra DB calls within the same session
    const profileCache = useRef(null);
    // Track if a SIGNED_IN event is already being handled (prevent double-fire)
    const handlingSignIn = useRef(false);

    const { fcmToken } = usePushNotifications();

    // ── Save push token to backend whenever user or token changes ──
    useEffect(() => {
        const registerDeviceToken = async () => {
            if (user?.id && fcmToken) {
                try {
                    const { data: { session } } = await supabase.auth.getSession();
                    if (!session?.access_token) return;

                    const maskedToken = fcmToken.substring(0, 5) + '...' + fcmToken.substring(fcmToken.length - 5);
                    console.log(`[FCM] Token generated: YES`);
                    console.log(`[FCM] Registration request started to Supabase`);
                    
                    const { error } = await supabase.from('user_devices').upsert({
                        user_id: user.id,
                        fcm_token: fcmToken,
                        platform: Platform.OS,
                        is_active: true
                    }, { onConflict: 'user_id, fcm_token' });
                    
                    if (error) {
                        console.error("[FCM] Registration failure. Error saving FCM token via API:", error.message);
                    } else {
                        console.log("[FCM] Registration success.");
                    }
                } catch (e) {
                    console.error("[FCM] Registration failure. Exception:", e.message);
                }
            }
        };
        registerDeviceToken();
    }, [user?.id, fcmToken]);

    // ─────────────────────────────────────────────────────────────────────────
    // buildFullUser: fetches real role/name/phone from profiles table.
    // CRITICAL: role MUST come from the DB — user_metadata is only a fallback
    // for the case where the DB is completely unreachable.
    // ─────────────────────────────────────────────────────────────────────────
    const buildFullUser = useCallback(async (baseUser, forceRefresh = false) => {
        if (!baseUser?.id) return baseUser;

        // Return in-memory cached version (within same session) unless forced
        if (profileCache.current?.id === baseUser.id && !forceRefresh) {
            return profileCache.current;
        }

        try {
            const t0 = Date.now();
            const { data: profile, error } = await supabase
                .from('profiles')
                .select('id, role, name, phone, email')
                .eq('id', baseUser.id)
                .maybeSingle();

            console.log(`[Auth] DB fetch ${Date.now() - t0}ms | role=${profile?.role}`);

            if (error) console.warn('[Auth] buildFullUser DB error:', error.message);

            const full = {
                ...baseUser,
                // ✅ DB role wins — this is the authoritative source
                role:  profile?.role  || baseUser.user_metadata?.role  || 'customer',
                name:  profile?.name  || baseUser.user_metadata?.full_name || baseUser.user_metadata?.name || baseUser.name || '',
                phone: profile?.phone || baseUser.user_metadata?.phone || baseUser.phone || '',
                email: profile?.email || baseUser.email || '',
            };

            profileCache.current = full;
            return full;
        } catch (e) {
            console.warn('[Auth] buildFullUser exception:', e.message);
            // Only fall back to metadata if DB is completely unreachable
            return {
                ...baseUser,
                role:  baseUser.user_metadata?.role  || 'customer',
                name:  baseUser.user_metadata?.full_name || baseUser.user_metadata?.name || baseUser.name || '',
                phone: baseUser.user_metadata?.phone || baseUser.phone || '',
                email: baseUser.email || '',
            };
        }
    }, []);

    // ─────────────────────────────────────────────────────────────────────────
    // Startup: restore session.
    // Path A (returning user): load from AsyncStorage instantly — cached role
    //   is correct, so navigation fires immediately with the right role.
    // Path B (fresh install): getSession → buildFullUser (awaited) → setUser
    // ─────────────────────────────────────────────────────────────────────────
    useEffect(() => {
        let mounted = true;

        const init = async () => {
            // 1. Try to restore from local cache first (instant — no network)
            try {
                const stored = await AsyncStorage.getItem('user');
                if (stored && mounted) {
                    const parsed = JSON.parse(stored);
                    // Cached user already has the correct role from a previous DB fetch
                    profileCache.current = parsed;
                    setUser(parsed);
                    setIsLoading(false);  // unblock navigation immediately
                    // Still verify the session is valid in the background
                    supabase.auth.getSession().then(async ({ data: { session } }) => {
                        if (!mounted) return;
                        if (!session?.user) {
                            // Session expired — force logout
                            profileCache.current = null;
                            await AsyncStorage.removeItem('user');
                            setUser(null);
                            router.replace('/(auth)/login');
                        }
                        // Session still valid — cached role is correct, no refresh needed
                    });
                    return;
                }
            } catch { /* ignore parse errors */ }

            // 2. No cache — check for an active session (e.g. fresh install with existing session)
            const { data: { session } } = await supabase.auth.getSession();
            if (!mounted) return;

            if (session?.user) {
                const baseUser = {
                    id: session.user.id,
                    email: session.user.email,
                    user_metadata: session.user.user_metadata,
                };
                // Must await here so the role is correct before setIsLoading(false)
                const full = await buildFullUser(baseUser, true);
                if (!mounted) return;
                await AsyncStorage.setItem('user', JSON.stringify(full));
                setUser(full);
            }

            if (mounted) setIsLoading(false);
        };

        init();

        // Listen for auth state changes (login, logout, token refresh)
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            if (!mounted) return;
            console.log(`[Auth] event: ${event}`);

            if (event === 'SIGNED_IN' && session?.user) {
                // Guard against the listener double-firing (Supabase sometimes fires twice)
                if (handlingSignIn.current) return;
                handlingSignIn.current = true;

                try {
                    const baseUser = {
                        id: session.user.id,
                        email: session.user.email,
                        user_metadata: session.user.user_metadata,
                    };

                    // ✅ ALWAYS await the DB fetch before setUser on a new login.
                    // This is the ONLY place that determines which dashboard to show.
                    // The auth layout reads user.role — it MUST be the real DB role.
                    const full = await buildFullUser(baseUser, true);
                    if (!mounted) return;

                    await AsyncStorage.setItem('user', JSON.stringify(full));
                    setUser(full);
                    setIsLoading(false);
                    console.log(`[Auth] SIGNED_IN resolved → role: ${full.role}`);
                } finally {
                    handlingSignIn.current = false;
                }

            } else if (event === 'SIGNED_OUT') {
                profileCache.current = null;
                handlingSignIn.current = false;
                await AsyncStorage.removeItem('user');
                if (mounted) {
                    setUser(null);
                    setIsLoading(false);
                    router.replace('/(auth)/login');
                }

            } else if (event === 'TOKEN_REFRESHED' && session?.user) {
                // Token refresh — keep cached role, just update tokens in storage
                if (profileCache.current?.id === session.user.id) {
                    const updated = {
                        ...profileCache.current,
                        id: session.user.id,
                        email: session.user.email,
                    };
                    profileCache.current = updated;
                    await AsyncStorage.setItem('user', JSON.stringify(updated));
                    if (mounted) setUser(updated);
                }
            }
        });

        return () => {
            mounted = false;
            subscription.unsubscribe();
        };
    }, [buildFullUser]);

    // ─────────────────────────────────────────────────────────────────────────
    // login(): Called from login.js after signInWithPassword succeeds.
    // We just set isLoading = true to show a spinner while onAuthStateChange
    // fires and fetches the real role. No need to do anything else here —
    // the SIGNED_IN listener above handles everything.
    // ─────────────────────────────────────────────────────────────────────────
    const login = useCallback(async (userData) => {
        // onAuthStateChange SIGNED_IN will fire automatically and set the real user.
        // We just need to ensure isLoading blocks the layout from redirecting with
        // a stale/empty role while the DB fetch is in progress.
        // No-op: the listener handles it. This function kept for API compatibility.
        if (userData?.id) {
            // If we already have a good cached role (e.g. returning user), use it
            if (profileCache.current?.id === userData.id) {
                setUser(profileCache.current);
            }
        }
    }, []);

    // ─────────────────────────────────────────────────────────────────────────
    // refreshProfile(): forces a re-fetch from DB and updates cache
    // ─────────────────────────────────────────────────────────────────────────
    const refreshProfile = useCallback(async () => {
        if (!user?.id) return;
        const baseUser = { id: user.id, email: user.email, user_metadata: user.user_metadata };
        const full = await buildFullUser(baseUser, true);
        await AsyncStorage.setItem('user', JSON.stringify(full));
        setUser(full);
    }, [user, buildFullUser]);

    // ─────────────────────────────────────────────────────────────────────────
    // logout()
    // ─────────────────────────────────────────────────────────────────────────
    const performLogout = useCallback(async () => {
        if (logoutInProgress.current) return;
        logoutInProgress.current = true;
        try {
            profileCache.current = null;
            handlingSignIn.current = false;
            setUser(null);
            await AsyncStorage.removeItem('user');
            if (Platform.OS === 'web') {
                localStorage.clear();
                sessionStorage.clear();
            }
            await supabase.auth.signOut();
            router.replace('/(auth)/login');
        } catch {
            router.replace('/(auth)/login');
        } finally {
            logoutInProgress.current = false;
        }
    }, []);

    return (
        <AuthContext.Provider value={{ user, login, logout: performLogout, isLoading, refreshProfile }}>
            {children}
        </AuthContext.Provider>
    );
};
