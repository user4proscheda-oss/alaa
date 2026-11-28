import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  buildSampleTransactions,
  buildWifeSampleTransactions,
  DEFAULT_CATEGORIES,
} from '../lib/defaults';
import {
  ALLOWED_CURRENCIES,
  LIMITS,
  sanitizeKeywords,
  sanitizeString,
  validateCategoryInput,
  validateTransactionInput,
} from '../lib/validation';
import type {
  Category,
  CurrencyCode,
  HouseholdLink,
  HouseholdRole,
  PaymentMethod,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types/finance';

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  merchant: string;
  description: string;
  categoryId: string;
  date: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

export interface CategoryInput {
  name: string;
  type: TransactionType;
  color: string;
  monthlyBudget: number;
  keywords: string[];
}

export interface HouseholdSettingsInput {
  displayName: string;
  role: HouseholdRole;
  authorizedViewerEmail: string;
}

export function useFinanceStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [demoRole, setDemoRole] = useState<HouseholdRole>('husband');
  const [dataLoading, setDataLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Wife section data visible ONLY to an authorized Husband
  const [wifeLinks, setWifeLinks] = useState<HouseholdLink[]>([]);
  const [wifeCategories, setWifeCategories] = useState<Category[]>([]);
  const [wifeTransactions, setWifeTransactions] = useState<Transaction[]>([]);

  const seededRef = useRef<string | null>(null);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setDemoMode(false);
      } else {
        setProfile(null);
        setWifeLinks([]);
        setWifeCategories([]);
        setWifeTransactions([]);
        seededRef.current = null;
      }
    });
    return () => unsub();
  }, []);

  // Initialize user profile + seed default categories on first login
  const ensureUserProvisioned = useCallback(async (firebaseUser: User) => {
    const userPath = `users/${firebaseUser.uid}`;
    const userRef = doc(db, 'users', firebaseUser.uid);

    let activeOwnerName = sanitizeString(
      firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Account Owner',
      LIMITS.DISPLAY_NAME_MAX
    );
    let activeViewerEmail = '';

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const email = sanitizeString(firebaseUser.email || 'user@example.com', LIMITS.EMAIL_MAX);
        await setDoc(userRef, {
          uid: firebaseUser.uid,
          displayName: activeOwnerName,
          email,
          currency: 'USD',
          role: 'husband',
          roleConfigured: false,
          authorizedViewerEmail: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile({
          uid: firebaseUser.uid,
          displayName: activeOwnerName,
          email,
          currency: 'USD',
          role: 'husband',
          roleConfigured: false,
          authorizedViewerEmail: '',
        });
      } else {
        const d = snap.data();
        const role: HouseholdRole = d.role === 'wife' ? 'wife' : 'husband';
        const roleConfigured = typeof d.roleConfigured === 'boolean' ? d.roleConfigured : false;
        const authorizedViewerEmail =
          role === 'wife' && typeof d.authorizedViewerEmail === 'string'
            ? d.authorizedViewerEmail.toLowerCase()
            : '';

        activeOwnerName = sanitizeString(d.displayName || activeOwnerName, LIMITS.DISPLAY_NAME_MAX);
        activeViewerEmail = authorizedViewerEmail;

        // Migrate legacy profile docs missing role fields
        if (typeof d.role !== 'string' || typeof d.roleConfigured !== 'boolean' || typeof d.authorizedViewerEmail !== 'string') {
          await updateDoc(userRef, {
            displayName: activeOwnerName,
            role,
            roleConfigured,
            authorizedViewerEmail,
            updatedAt: serverTimestamp(),
          });
        }

        setProfile({
          uid: d.uid,
          displayName: activeOwnerName,
          email: d.email,
          currency: ALLOWED_CURRENCIES.includes(d.currency) ? d.currency : 'USD',
          role,
          roleConfigured,
          authorizedViewerEmail,
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    // Seed default categories once if empty (or backfill legacy categories missing ownerName)
    const catsPath = `users/${firebaseUser.uid}/categories`;
    let catSnap;
    try {
      catSnap = await getDocs(
        query(collection(db, catsPath), where('userId', '==', firebaseUser.uid))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, catsPath);
    }

    if (catSnap.empty) {
      try {
        const batch = writeBatch(db);
        for (const seed of DEFAULT_CATEGORIES) {
          const catRef = doc(db, catsPath, seed.id);
          batch.set(catRef, {
            userId: firebaseUser.uid,
            ownerName: activeOwnerName,
            authorizedViewerEmail: activeViewerEmail,
            name: sanitizeString(seed.name, LIMITS.CATEGORY_NAME_MAX),
            type: seed.type,
            color: seed.color,
            monthlyBudget: seed.monthlyBudget,
            keywords: sanitizeKeywords(seed.keywords),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, catsPath);
      }
    } else {
      const needsBackfill = catSnap.docs.some((docSnap) => {
        const d = docSnap.data();
        return typeof d.ownerName !== 'string' || typeof d.authorizedViewerEmail !== 'string';
      });
      if (needsBackfill) {
        try {
          const batch = writeBatch(db);
          for (const docSnap of catSnap.docs) {
            const d = docSnap.data();
            if (typeof d.ownerName !== 'string' || typeof d.authorizedViewerEmail !== 'string') {
              batch.update(docSnap.ref, {
                ownerName: activeOwnerName,
                authorizedViewerEmail: activeViewerEmail,
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, catsPath);
        }
      }
    }
  }, []);

  // Attach Firestore real-time listeners only when auth is ready & user is signed in
  useEffect(() => {
    if (!authReady || !user) {
      return;
    }

    let cancelled = false;
    setDataLoading(true);

    if (seededRef.current !== user.uid) {
      seededRef.current = user.uid;
      void ensureUserProvisioned(user).catch((err) => {
        if (!cancelled) {
          setActionError(err instanceof Error ? err.message : 'Failed to initialize account.');
        }
      });
    }

    const catsPath = `users/${user.uid}/categories`;
    const txPath = `users/${user.uid}/transactions`;

    const unsubCats = onSnapshot(
      query(collection(db, catsPath), where('userId', '==', user.uid)),
      (snapshot) => {
        if (cancelled) return;
        const nextCats: Category[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: d.userId,
              ownerName: d.ownerName ?? 'Member',
              authorizedViewerEmail: d.authorizedViewerEmail ?? '',
              name: d.name,
              type: d.type,
              color: d.color,
              monthlyBudget: Number(d.monthlyBudget ?? 0),
              keywords: Array.isArray(d.keywords) ? d.keywords : [],
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        setCategories(nextCats);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, catsPath);
      }
    );

    const unsubTx = onSnapshot(
      query(collection(db, txPath), where('userId', '==', user.uid)),
      (snapshot) => {
        if (cancelled) return;
        const nextTx: Transaction[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: d.userId,
              ownerName: d.ownerName ?? 'Member',
              authorizedViewerEmail: d.authorizedViewerEmail ?? '',
              type: d.type,
              amount: Number(d.amount ?? 0),
              merchant: d.merchant,
              description: d.description ?? '',
              categoryId: d.categoryId,
              date: d.date,
              month: d.month,
              paymentMethod: d.paymentMethod,
              notes: d.notes ?? '',
            };
          })
          .sort((a, b) => b.date.localeCompare(a.date));
        setTransactions(nextTx);
        setDataLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, txPath);
      }
    );

    return () => {
      cancelled = true;
      unsubCats();
      unsubTx();
    };
  }, [authReady, user, ensureUserProvisioned]);

  // Husband-only listener for linked Wife sections via householdLinks
  useEffect(() => {
    if (!authReady || !user || !user.email || profile?.role !== 'husband') {
      if (!demoMode) {
        setWifeLinks([]);
        setWifeCategories([]);
        setWifeTransactions([]);
      }
      return;
    }

    const husbandEmail = user.email.toLowerCase();
    const linksPath = 'householdLinks';
    const unsubLinks = onSnapshot(
      query(collection(db, linksPath), where('husbandEmail', '==', husbandEmail)),
      (snapshot) => {
        const nextLinks: HouseholdLink[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            wifeUid: d.wifeUid,
            wifeName: d.wifeName,
            husbandEmail: d.husbandEmail,
          };
        });
        setWifeLinks(nextLinks);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, linksPath);
      }
    );

    return () => unsubLinks();
  }, [authReady, user, profile?.role, demoMode]);

  // Husband-only read listeners for the linked Wife's categories & transactions
  const primaryWifeUid = wifeLinks[0]?.wifeUid ?? null;

  useEffect(() => {
    if (!authReady || !user || !user.email || profile?.role !== 'husband' || !primaryWifeUid) {
      if (!demoMode) {
        setWifeCategories([]);
        setWifeTransactions([]);
      }
      return;
    }

    const husbandEmail = user.email.toLowerCase();
    const wifeCatsPath = `users/${primaryWifeUid}/categories`;
    const wifeTxPath = `users/${primaryWifeUid}/transactions`;

    const unsubWifeCats = onSnapshot(
      query(collection(db, wifeCatsPath), where('authorizedViewerEmail', '==', husbandEmail)),
      (snapshot) => {
        const nextCats: Category[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: d.userId,
              ownerName: d.ownerName ?? 'Wife',
              authorizedViewerEmail: d.authorizedViewerEmail ?? '',
              name: d.name,
              type: d.type,
              color: d.color,
              monthlyBudget: Number(d.monthlyBudget ?? 0),
              keywords: Array.isArray(d.keywords) ? d.keywords : [],
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        setWifeCategories(nextCats);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, wifeCatsPath);
      }
    );

    const unsubWifeTx = onSnapshot(
      query(collection(db, wifeTxPath), where('authorizedViewerEmail', '==', husbandEmail)),
      (snapshot) => {
        const nextTx: Transaction[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: d.userId,
              ownerName: d.ownerName ?? 'Wife',
              authorizedViewerEmail: d.authorizedViewerEmail ?? '',
              type: d.type,
              amount: Number(d.amount ?? 0),
              merchant: d.merchant,
              description: d.description ?? '',
              categoryId: d.categoryId,
              date: d.date,
              month: d.month,
              paymentMethod: d.paymentMethod,
              notes: d.notes ?? '',
            };
          })
          .sort((a, b) => b.date.localeCompare(a.date));
        setWifeTransactions(nextTx);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, wifeTxPath);
      }
    );

    return () => {
      unsubWifeCats();
      unsubWifeTx();
    };
  }, [authReady, user, profile?.role, primaryWifeUid, demoMode]);

  // Populate demo workspace (with asymmetric Husband vs Wife role switching)
  const applyDemoWorkspace = useCallback((role: HouseholdRole) => {
    setDemoRole(role);
    const husbandCats: Category[] = DEFAULT_CATEGORIES.map((c) => ({
      ...c,
      userId: 'demo_husband',
      ownerName: 'Omar',
      authorizedViewerEmail: '',
    }));
    const husbandTxs: Transaction[] = buildSampleTransactions('demo_husband', 'Omar', '')
      .map((t, idx) => ({ ...t, id: `demo_h_tx_${idx + 1}` }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const wifeCats: Category[] = DEFAULT_CATEGORIES.filter((c) =>
      ['cat_groceries', 'cat_dining', 'cat_transport', 'cat_healthcare', 'cat_shopping', 'cat_salary'].includes(c.id)
    ).map((c) => ({
      ...c,
      id: `wife_${c.id}`,
      userId: 'demo_wife',
      ownerName: 'Sara',
      authorizedViewerEmail: 'omar@example.com',
      monthlyBudget: c.id === 'cat_groceries' ? 450 : c.id === 'cat_shopping' ? 250 : c.monthlyBudget,
    }));
    const wifeTxs: Transaction[] = buildWifeSampleTransactions('demo_wife', 'Sara', 'omar@example.com')
      .map((t, idx) => ({ ...t, id: `demo_w_tx_${idx + 1}` }))
      .sort((a, b) => b.date.localeCompare(a.date));

    if (role === 'husband') {
      setProfile({
        uid: 'demo_husband',
        displayName: 'Omar',
        email: 'omar@example.com',
        currency: 'USD',
        role: 'husband',
        roleConfigured: true,
        authorizedViewerEmail: '',
      });
      setCategories(husbandCats);
      setTransactions(husbandTxs);
      setWifeLinks([{ wifeUid: 'demo_wife', wifeName: 'Sara', husbandEmail: 'omar@example.com' }]);
      setWifeCategories(wifeCats);
      setWifeTransactions(wifeTxs);
    } else {
      // Wife ONLY sees her own section — husband data is strictly absent
      setProfile({
        uid: 'demo_wife',
        displayName: 'Sara',
        email: 'sara@example.com',
        currency: 'USD',
        role: 'wife',
        roleConfigured: true,
        authorizedViewerEmail: 'omar@example.com',
      });
      setCategories(wifeCats);
      setTransactions(wifeTxs);
      setWifeLinks([]);
      setWifeCategories([]);
      setWifeTransactions([]);
    }
  }, []);

  const enterDemoMode = useCallback(() => {
    setAuthError(null);
    setDemoMode(true);
    applyDemoWorkspace('husband');
  }, [applyDemoWorkspace]);

  const switchDemoRole = useCallback(
    (role: HouseholdRole) => {
      if (!demoMode || user) return;
      applyDemoWorkspace(role);
    },
    [demoMode, user, applyDemoWorkspace]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setActionError(null);
    if (demoMode && !user) {
      setDemoMode(false);
      setCategories([]);
      setTransactions([]);
      setWifeLinks([]);
      setWifeCategories([]);
      setWifeTransactions([]);
      setProfile(null);
      return;
    }
    await signOut(auth);
    setCategories([]);
    setTransactions([]);
    setWifeLinks([]);
    setWifeCategories([]);
    setWifeTransactions([]);
    setProfile(null);
  }, [demoMode, user]);

  // Update Name, Household Role (Husband/Wife), and Wife -> Husband access email
  const updateHouseholdSettings = useCallback(
    async (input: HouseholdSettingsInput) => {
      const cleanName = sanitizeString(input.displayName, LIMITS.DISPLAY_NAME_MAX);
      if (!cleanName) throw new Error('Please enter your name.');

      const role: HouseholdRole = input.role === 'wife' ? 'wife' : 'husband';
      const cleanViewerEmail =
        role === 'wife'
          ? sanitizeString(input.authorizedViewerEmail.toLowerCase(), LIMITS.EMAIL_MAX)
          : '';

      if (role === 'wife' && cleanViewerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanViewerEmail)) {
        throw new Error('Enter a valid email address for your husband.');
      }

      if (demoMode && !user) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: cleanName,
                role,
                roleConfigured: true,
                authorizedViewerEmail: cleanViewerEmail,
              }
            : prev
        );
        setCategories((prev) =>
          prev.map((c) => ({ ...c, ownerName: cleanName, authorizedViewerEmail: cleanViewerEmail }))
        );
        setTransactions((prev) =>
          prev.map((t) => ({ ...t, ownerName: cleanName, authorizedViewerEmail: cleanViewerEmail }))
        );
        return;
      }

      if (!user) return;

      const userPath = `users/${user.uid}`;
      const catsPath = `users/${user.uid}/categories`;
      const txPath = `users/${user.uid}/transactions`;
      const linkRef = doc(db, 'householdLinks', user.uid);

      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanName,
          role,
          roleConfigured: true,
          authorizedViewerEmail: cleanViewerEmail,
          updatedAt: serverTimestamp(),
        });

        // Manage householdLinks doc
        if (role === 'wife' && cleanViewerEmail) {
          const existingLink = await getDoc(linkRef);
          if (existingLink.exists()) {
            await updateDoc(linkRef, {
              wifeName: cleanName,
              husbandEmail: cleanViewerEmail,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(linkRef, {
              wifeUid: user.uid,
              wifeName: cleanName,
              husbandEmail: cleanViewerEmail,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          const existingLink = await getDoc(linkRef);
          if (existingLink.exists()) {
            await deleteDoc(linkRef);
          }
        }

        // Propagate ownerName and authorizedViewerEmail to all owned categories and transactions
        const [catSnap, txSnap] = await Promise.all([
          getDocs(query(collection(db, catsPath), where('userId', '==', user.uid))),
          getDocs(query(collection(db, txPath), where('userId', '==', user.uid))),
        ]);

        const allRefs = [...catSnap.docs.map((d) => d.ref), ...txSnap.docs.map((d) => d.ref)];
        for (let i = 0; i < allRefs.length; i += 400) {
          const batch = writeBatch(db);
          for (const ref of allRefs.slice(i, i + 400)) {
            batch.update(ref, {
              ownerName: cleanName,
              authorizedViewerEmail: cleanViewerEmail,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }

        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: cleanName,
                role,
                roleConfigured: true,
                authorizedViewerEmail: cleanViewerEmail,
              }
            : prev
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [demoMode, user]
  );

  // Load sample ledger transactions into authenticated account
  const loadSampleTransactions = useCallback(async () => {
    const ownerName = profile?.displayName || 'Member';
    const viewerEmail = profile?.role === 'wife' ? profile.authorizedViewerEmail : '';

    if (demoMode && !user) {
      const sampleTxs = buildSampleTransactions('demo_user', ownerName, viewerEmail).map((t, idx) => ({
        ...t,
        id: `demo_tx_${idx + 1}`,
      }));
      sampleTxs.sort((a, b) => b.date.localeCompare(a.date));
      setTransactions(sampleTxs);
      return;
    }
    if (!user) return;
    setActionError(null);
    const catsPath = `users/${user.uid}/categories`;
    const txPath = `users/${user.uid}/transactions`;

    try {
      const batch = writeBatch(db);
      const existingCatIds = new Set(categories.map((c) => c.id));

      for (const seed of DEFAULT_CATEGORIES) {
        if (!existingCatIds.has(seed.id)) {
          batch.set(doc(db, catsPath, seed.id), {
            userId: user.uid,
            ownerName,
            authorizedViewerEmail: viewerEmail,
            name: sanitizeString(seed.name, LIMITS.CATEGORY_NAME_MAX),
            type: seed.type,
            color: seed.color,
            monthlyBudget: seed.monthlyBudget,
            keywords: sanitizeKeywords(seed.keywords),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const samples = buildSampleTransactions(user.uid, ownerName, viewerEmail);
      for (const item of samples) {
        const txId = generateId('tx');
        batch.set(doc(db, txPath, txId), {
          ...item,
          merchant: sanitizeString(item.merchant, LIMITS.MERCHANT_MAX),
          description: sanitizeString(item.description, LIMITS.DESCRIPTION_MAX),
          notes: sanitizeString(item.notes, LIMITS.NOTES_MAX),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, txPath);
    }
  }, [demoMode, user, categories, profile]);

  const updateCurrency = useCallback(
    async (currency: CurrencyCode) => {
      if (!ALLOWED_CURRENCIES.includes(currency)) return;
      if (demoMode && !user) {
        setProfile((prev) => (prev ? { ...prev, currency } : prev));
        return;
      }
      if (!user) return;
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          currency,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, currency } : prev));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [demoMode, user]
  );

  const addTransaction = useCallback(
    async (input: TransactionInput) => {
      const check = validateTransactionInput(input);
      if (!check.valid) throw new Error(check.error);

      const ownerName = profile?.displayName || 'Member';
      const viewerEmail = profile?.role === 'wife' ? profile.authorizedViewerEmail : '';

      const clean = {
        ownerName,
        authorizedViewerEmail: viewerEmail,
        type: input.type,
        amount: Math.round(input.amount * 100) / 100,
        merchant: sanitizeString(input.merchant, LIMITS.MERCHANT_MAX),
        description: sanitizeString(input.description, LIMITS.DESCRIPTION_MAX),
        categoryId: input.categoryId,
        date: input.date,
        month: input.date.slice(0, 7),
        paymentMethod: input.paymentMethod,
        notes: sanitizeString(input.notes, LIMITS.NOTES_MAX),
      };

      if (demoMode && !user) {
        const next: Transaction = {
          id: generateId('tx'),
          userId: profile?.uid || 'demo_user',
          ...clean,
        };
        setTransactions((prev) => [next, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
        return;
      }
      if (!user) return;
      const txId = generateId('tx');
      const path = `users/${user.uid}/transactions/${txId}`;
      try {
        await setDoc(doc(db, `users/${user.uid}/transactions`, txId), {
          userId: user.uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [demoMode, user, profile]
  );

  const updateTransaction = useCallback(
    async (txId: string, input: TransactionInput) => {
      const check = validateTransactionInput(input);
      if (!check.valid) throw new Error(check.error);

      const ownerName = profile?.displayName || 'Member';
      const viewerEmail = profile?.role === 'wife' ? profile.authorizedViewerEmail : '';

      const clean = {
        ownerName,
        authorizedViewerEmail: viewerEmail,
        type: input.type,
        amount: Math.round(input.amount * 100) / 100,
        merchant: sanitizeString(input.merchant, LIMITS.MERCHANT_MAX),
        description: sanitizeString(input.description, LIMITS.DESCRIPTION_MAX),
        categoryId: input.categoryId,
        date: input.date,
        month: input.date.slice(0, 7),
        paymentMethod: input.paymentMethod,
        notes: sanitizeString(input.notes, LIMITS.NOTES_MAX),
      };

      if (demoMode && !user) {
        setTransactions((prev) =>
          prev
            .map((t) => (t.id === txId ? { ...t, ...clean } : t))
            .sort((a, b) => b.date.localeCompare(a.date))
        );
        return;
      }
      if (!user) return;
      const path = `users/${user.uid}/transactions/${txId}`;
      try {
        await updateDoc(doc(db, `users/${user.uid}/transactions`, txId), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [demoMode, user, profile]
  );

  const reassignTransactionCategory = useCallback(
    async (txId: string, categoryId: string) => {
      if (demoMode && !user) {
        setTransactions((prev) =>
          prev.map((t) => (t.id === txId ? { ...t, categoryId } : t))
        );
        return;
      }
      if (!user) return;
      const path = `users/${user.uid}/transactions/${txId}`;
      try {
        await updateDoc(doc(db, `users/${user.uid}/transactions`, txId), {
          categoryId,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [demoMode, user]
  );

  const deleteTransaction = useCallback(
    async (txId: string) => {
      if (demoMode && !user) {
        setTransactions((prev) => prev.filter((t) => t.id !== txId));
        return;
      }
      if (!user) return;
      const path = `users/${user.uid}/transactions/${txId}`;
      try {
        await deleteDoc(doc(db, `users/${user.uid}/transactions`, txId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [demoMode, user]
  );

  const batchImportTransactions = useCallback(
    async (items: TransactionInput[]) => {
      if (items.length === 0) return;
      const ownerName = profile?.displayName || 'Member';
      const viewerEmail = profile?.role === 'wife' ? profile.authorizedViewerEmail : '';

      if (demoMode && !user) {
        const nextItems: Transaction[] = items.map((input) => ({
          id: generateId('tx'),
          userId: profile?.uid || 'demo_user',
          ownerName,
          authorizedViewerEmail: viewerEmail,
          type: input.type,
          amount: Math.round(input.amount * 100) / 100,
          merchant: sanitizeString(input.merchant, LIMITS.MERCHANT_MAX),
          description: sanitizeString(input.description, LIMITS.DESCRIPTION_MAX),
          categoryId: input.categoryId,
          date: input.date,
          month: input.date.slice(0, 7),
          paymentMethod: input.paymentMethod,
          notes: sanitizeString(input.notes, LIMITS.NOTES_MAX),
        }));
        setTransactions((prev) =>
          [...nextItems, ...prev].sort((a, b) => b.date.localeCompare(a.date))
        );
        return;
      }
      if (!user) return;
      const txPath = `users/${user.uid}/transactions`;
      try {
        for (let i = 0; i < items.length; i += 400) {
          const chunk = items.slice(i, i + 400);
          const batch = writeBatch(db);
          for (const input of chunk) {
            const check = validateTransactionInput(input);
            if (!check.valid) throw new Error(check.error);
            const txId = generateId('tx');
            batch.set(doc(db, txPath, txId), {
              userId: user.uid,
              ownerName,
              authorizedViewerEmail: viewerEmail,
              type: input.type,
              amount: Math.round(input.amount * 100) / 100,
              merchant: sanitizeString(input.merchant, LIMITS.MERCHANT_MAX),
              description: sanitizeString(input.description, LIMITS.DESCRIPTION_MAX),
              categoryId: input.categoryId,
              date: input.date,
              month: input.date.slice(0, 7),
              paymentMethod: input.paymentMethod,
              notes: sanitizeString(input.notes, LIMITS.NOTES_MAX),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, txPath);
      }
    },
    [demoMode, user, profile]
  );

  const addCategory = useCallback(
    async (input: CategoryInput) => {
      const keywords = sanitizeKeywords(input.keywords);
      const check = validateCategoryInput({ ...input, keywords });
      if (!check.valid) throw new Error(check.error);

      const ownerName = profile?.displayName || 'Member';
      const viewerEmail = profile?.role === 'wife' ? profile.authorizedViewerEmail : '';

      const clean = {
        ownerName,
        authorizedViewerEmail: viewerEmail,
        name: sanitizeString(input.name, LIMITS.CATEGORY_NAME_MAX),
        type: input.type,
        color: input.color,
        monthlyBudget: input.type === 'income' ? 0 : Math.round(input.monthlyBudget * 100) / 100,
        keywords,
      };

      if (demoMode && !user) {
        const next: Category = {
          id: generateId('cat'),
          userId: profile?.uid || 'demo_user',
          ...clean,
        };
        setCategories((prev) => [...prev, next].sort((a, b) => a.name.localeCompare(b.name)));
        return;
      }
      if (!user) return;
      const catId = generateId('cat');
      const path = `users/${user.uid}/categories/${catId}`;
      try {
        await setDoc(doc(db, `users/${user.uid}/categories`, catId), {
          userId: user.uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [demoMode, user, profile]
  );

  const updateCategory = useCallback(
    async (catId: string, input: CategoryInput) => {
      const keywords = sanitizeKeywords(input.keywords);
      const check = validateCategoryInput({ ...input, keywords });
      if (!check.valid) throw new Error(check.error);

      const ownerName = profile?.displayName || 'Member';
      const viewerEmail = profile?.role === 'wife' ? profile.authorizedViewerEmail : '';

      const clean = {
        ownerName,
        authorizedViewerEmail: viewerEmail,
        name: sanitizeString(input.name, LIMITS.CATEGORY_NAME_MAX),
        type: input.type,
        color: input.color,
        monthlyBudget: input.type === 'income' ? 0 : Math.round(input.monthlyBudget * 100) / 100,
        keywords,
      };

      if (demoMode && !user) {
        setCategories((prev) =>
          prev
            .map((c) => (c.id === catId ? { ...c, ...clean } : c))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
        return;
      }
      if (!user) return;
      const path = `users/${user.uid}/categories/${catId}`;
      try {
        await updateDoc(doc(db, `users/${user.uid}/categories`, catId), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [demoMode, user, profile]
  );

  const updateCategoryBudget = useCallback(
    async (catId: string, monthlyBudget: number) => {
      const clamped = Math.max(0, Math.min(LIMITS.MONTHLY_BUDGET_MAX, Math.round(monthlyBudget * 100) / 100));
      if (demoMode && !user) {
        setCategories((prev) =>
          prev.map((c) => (c.id === catId ? { ...c, monthlyBudget: clamped } : c))
        );
        return;
      }
      if (!user) return;
      const path = `users/${user.uid}/categories/${catId}`;
      try {
        await updateDoc(doc(db, `users/${user.uid}/categories`, catId), {
          monthlyBudget: clamped,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [demoMode, user]
  );

  const deleteCategoryAndReassign = useCallback(
    async (catId: string, fallbackCategoryId: string | null) => {
      const affected = transactions.filter((t) => t.categoryId === catId);
      if (affected.length > 0 && !fallbackCategoryId) {
        throw new Error('Select a replacement category for existing transactions first.');
      }

      if (demoMode && !user) {
        if (affected.length > 0 && fallbackCategoryId) {
          setTransactions((prev) =>
            prev.map((t) => (t.categoryId === catId ? { ...t, categoryId: fallbackCategoryId } : t))
          );
        }
        setCategories((prev) => prev.filter((c) => c.id !== catId));
        return;
      }
      if (!user) return;
      const path = `users/${user.uid}/categories/${catId}`;
      try {
        const batch = writeBatch(db);
        for (const tx of affected) {
          if (fallbackCategoryId) {
            batch.update(doc(db, `users/${user.uid}/transactions`, tx.id), {
              categoryId: fallbackCategoryId,
              updatedAt: serverTimestamp(),
            });
          }
        }
        batch.delete(doc(db, `users/${user.uid}/categories`, catId));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [demoMode, user, transactions]
  );

  return {
    user,
    authReady,
    demoMode,
    demoRole,
    switchDemoRole,
    isAuthenticatedOrDemo: Boolean(user || demoMode),
    dataLoading,
    authError,
    actionError,
    setActionError,
    profile,
    categories,
    transactions,
    wifeLinks,
    wifeCategories,
    wifeTransactions,
    enterDemoMode,
    signInWithGoogle,
    signOutUser,
    updateHouseholdSettings,
    loadSampleTransactions,
    updateCurrency,
    addTransaction,
    updateTransaction,
    reassignTransactionCategory,
    deleteTransaction,
    batchImportTransactions,
    addCategory,
    updateCategory,
    updateCategoryBudget,
    deleteCategoryAndReassign,
  };
}
