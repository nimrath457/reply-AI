import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  AvailabilityStatus,
  BusinessProfile,
  FaqEntry,
  FeedbackRating,
  GenerationItem,
  LanguageOption,
  ProductItem,
  ResponseLengthOption,
  SubscriptionInfo,
  ToneOption,
  UsageDaily,
  UserProfile,
} from '../types.ts';
import { OperationType, db, handleFirestoreError } from './firebase.ts';

export function getKolkataDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function createEntityId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${rand}`;
}

function clampStr(val: string, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export async function ensureUserWorkspace(user: User): Promise<{
  profile: UserProfile;
  subscription: SubscriptionInfo;
  businesses: BusinessProfile[];
}> {
  const uid = user.uid;
  const email = clampStr(user.email || 'owner@replypilot.app', 254);
  const fullName = clampStr(user.displayName || email.split('@')[0] || 'Business Owner', 120);

  // 1. Profile
  const profilePath = `profiles/${uid}`;
  let profile: UserProfile;
  try {
    const profRef = doc(db, 'profiles', uid);
    const profSnap = await getDoc(profRef);
    if (!profSnap.exists()) {
      const payload = {
        uid,
        fullName,
        email,
        timezone: 'Asia/Kolkata',
        currency: 'INR',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(profRef, payload);
      profile = {
        uid,
        fullName,
        email,
        timezone: 'Asia/Kolkata',
        currency: 'INR',
      };
    } else {
      profile = profSnap.data() as UserProfile;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }

  // 2. Subscription (FREE tier by default)
  const subPath = `subscriptions/${uid}`;
  let subscription: SubscriptionInfo;
  try {
    const subRef = doc(db, 'subscriptions', uid);
    const subSnap = await getDoc(subRef);
    if (!subSnap.exists()) {
      const subPayload = {
        userId: uid,
        planName: 'FREE',
        status: 'active',
        dailyLimit: 10,
        provider: 'manual',
        updatedAt: serverTimestamp(),
      };
      await setDoc(subRef, subPayload);
      subscription = {
        userId: uid,
        planName: 'FREE',
        status: 'active',
        dailyLimit: 10,
        provider: 'manual',
      };
    } else {
      subscription = subSnap.data() as SubscriptionInfo;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, subPath);
  }

  // 3. Businesses
  let businesses: BusinessProfile[] = [];
  try {
    const q = query(collection(db, 'businesses'), where('userId', '==', uid), limit(10));
    const snap = await getDocs(q);
    businesses = snap.docs.map((d) => d.data() as BusinessProfile);
    if (businesses.length === 0) {
      const defaultBizId = uid;
      const bizPayload = {
        id: defaultBizId,
        userId: uid,
        businessName: `${fullName}'s Business`,
        businessType: 'Retail & Boutique',
        description: '',
        location: 'Hyderabad, India',
        website: '',
        contactInformation: email,
        defaultLanguage: 'English' as LanguageOption,
        defaultTone: 'Friendly' as ToneOption,
        deliveryPolicy: '',
        returnPolicy: '',
        refundPolicy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'businesses', defaultBizId), bizPayload);
      businesses = [
        {
          ...bizPayload,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'businesses');
  }

  return { profile, subscription, businesses };
}

export async function updateUserProfile(
  uid: string,
  updates: { fullName: string; timezone: string; currency: string },
): Promise<void> {
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      fullName: clampStr(updates.fullName, 120) || 'Business Owner',
      timezone: clampStr(updates.timezone, 64) || 'Asia/Kolkata',
      currency: clampStr(updates.currency, 10) || 'INR',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveBusinessProfile(
  business: Omit<BusinessProfile, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `businesses/${business.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'businesses', business.id), {
        id: business.id,
        userId: business.userId,
        businessName: clampStr(business.businessName, 120) || 'My Business',
        businessType: clampStr(business.businessType, 80) || 'Small Business',
        description: clampStr(business.description, 1200),
        location: clampStr(business.location, 160),
        website: clampStr(business.website, 240),
        contactInformation: clampStr(business.contactInformation, 240),
        defaultLanguage: business.defaultLanguage,
        defaultTone: business.defaultTone,
        deliveryPolicy: clampStr(business.deliveryPolicy, 1200),
        returnPolicy: clampStr(business.returnPolicy, 1200),
        refundPolicy: clampStr(business.refundPolicy, 1200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'businesses', business.id), {
        businessName: clampStr(business.businessName, 120) || 'My Business',
        businessType: clampStr(business.businessType, 80) || 'Small Business',
        description: clampStr(business.description, 1200),
        location: clampStr(business.location, 160),
        website: clampStr(business.website, 240),
        contactInformation: clampStr(business.contactInformation, 240),
        defaultLanguage: business.defaultLanguage,
        defaultTone: business.defaultTone,
        deliveryPolicy: clampStr(business.deliveryPolicy, 1200),
        returnPolicy: clampStr(business.returnPolicy, 1200),
        refundPolicy: clampStr(business.refundPolicy, 1200),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function fetchFaqs(uid: string): Promise<FaqEntry[]> {
  try {
    const q = query(
      collection(db, 'faqs'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as FaqEntry);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'faqs');
  }
}

export async function createFaq(
  uid: string,
  businessId: string,
  input: { question: string; answer: string; category: string },
): Promise<FaqEntry> {
  const id = createEntityId('faq');
  const path = `faqs/${id}`;
  const docData = {
    id,
    userId: uid,
    businessId,
    question: clampStr(input.question, 500),
    answer: clampStr(input.answer, 2000),
    category: clampStr(input.category, 80) || 'General',
  };
  try {
    await setDoc(doc(db, 'faqs', id), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFaq(
  faqId: string,
  input: { question: string; answer: string; category: string },
): Promise<void> {
  const path = `faqs/${faqId}`;
  try {
    await updateDoc(doc(db, 'faqs', faqId), {
      question: clampStr(input.question, 500),
      answer: clampStr(input.answer, 2000),
      category: clampStr(input.category, 80) || 'General',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFaq(faqId: string): Promise<void> {
  const path = `faqs/${faqId}`;
  try {
    await deleteDoc(doc(db, 'faqs', faqId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchProducts(uid: string): Promise<ProductItem[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProductItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'products');
  }
}

export async function createProduct(
  uid: string,
  businessId: string,
  input: {
    productName: string;
    description: string;
    price: number;
    currency: string;
    availabilityStatus: AvailabilityStatus;
    category: string;
  },
): Promise<ProductItem> {
  const id = createEntityId('prod');
  const path = `products/${id}`;
  const safePrice = Number.isFinite(input.price) && input.price >= 0 ? Math.min(input.price, 10000000) : 0;
  const docData = {
    id,
    userId: uid,
    businessId,
    productName: clampStr(input.productName, 160),
    description: clampStr(input.description, 1200),
    price: safePrice,
    currency: clampStr(input.currency, 10) || 'INR',
    availabilityStatus: input.availabilityStatus,
    category: clampStr(input.category, 80) || 'Catalog',
  };
  try {
    await setDoc(doc(db, 'products', id), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  productId: string,
  input: {
    productName: string;
    description: string;
    price: number;
    currency: string;
    availabilityStatus: AvailabilityStatus;
    category: string;
  },
): Promise<void> {
  const path = `products/${productId}`;
  const safePrice = Number.isFinite(input.price) && input.price >= 0 ? Math.min(input.price, 10000000) : 0;
  try {
    await updateDoc(doc(db, 'products', productId), {
      productName: clampStr(input.productName, 160),
      description: clampStr(input.description, 1200),
      price: safePrice,
      currency: clampStr(input.currency, 10) || 'INR',
      availabilityStatus: input.availabilityStatus,
      category: clampStr(input.category, 80) || 'Catalog',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchGenerations(uid: string): Promise<GenerationItem[]> {
  try {
    const q = query(
      collection(db, 'generations'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GenerationItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'generations');
  }
}

export async function saveGeneration(
  uid: string,
  businessId: string,
  input: {
    customerMessage: string;
    generatedReply: string;
    language: LanguageOption;
    tone: ToneOption;
    responseLength: ResponseLengthOption;
    model: string;
  },
): Promise<GenerationItem> {
  const id = createEntityId('gen');
  const path = `generations/${id}`;
  const docData: Omit<GenerationItem, 'createdAt' | 'updatedAt'> = {
    id,
    userId: uid,
    businessId,
    customerMessage: clampStr(input.customerMessage, 2500),
    generatedReply: clampStr(input.generatedReply, 4000),
    language: input.language,
    tone: input.tone,
    responseLength: input.responseLength,
    model: clampStr(input.model, 80) || 'gemini-4-hydrogen',
    feedbackRating: 'none',
    feedbackText: '',
  };
  try {
    await setDoc(doc(db, 'generations', id), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateGenerationReply(
  generationId: string,
  generatedReply: string,
): Promise<void> {
  const path = `generations/${generationId}`;
  try {
    await updateDoc(doc(db, 'generations', generationId), {
      generatedReply: clampStr(generatedReply, 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateGenerationFeedback(
  generationId: string,
  feedbackRating: FeedbackRating,
  feedbackText: string,
): Promise<void> {
  const path = `generations/${generationId}`;
  try {
    await updateDoc(doc(db, 'generations', generationId), {
      feedbackRating,
      feedbackText: clampStr(feedbackText, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteGeneration(generationId: string): Promise<void> {
  const path = `generations/${generationId}`;
  try {
    await deleteDoc(doc(db, 'generations', generationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchTodayUsage(uid: string): Promise<UsageDaily> {
  const dateKey = getKolkataDateKey();
  const usageKey = `${uid}_${dateKey}`;
  const path = `usage_daily/${usageKey}`;
  try {
    const snap = await getDoc(doc(db, 'usage_daily', usageKey));
    if (snap.exists()) {
      return snap.data() as UsageDaily;
    }
    return { userId: uid, dateKey, count: 0 };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function incrementDailyUsage(uid: string): Promise<UsageDaily> {
  const dateKey = getKolkataDateKey();
  const usageKey = `${uid}_${dateKey}`;
  const path = `usage_daily/${usageKey}`;
  try {
    const ref = doc(db, 'usage_daily', usageKey);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload = {
        userId: uid,
        dateKey,
        count: 1,
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return { userId: uid, dateKey, count: 1 };
    } else {
      const currentCount = (snap.data() as UsageDaily).count ?? 0;
      await updateDoc(ref, {
        count: increment(1),
        updatedAt: serverTimestamp(),
      });
      return { userId: uid, dateKey, count: currentCount + 1 };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadNimrathSampleIntoWorkspace(
  uid: string,
  businessId: string,
): Promise<void> {
  await saveBusinessProfile(
    {
      id: businessId,
      userId: uid,
      businessName: 'Nimrath Fashion',
      businessType: 'Clothing & Ethnic Boutique',
      description:
        'Handcrafted festive wear, embroidered kurtis, and custom bridal ensembles crafted in Jubilee Hills, Hyderabad.',
      location: 'Hyderabad, Telangana',
      website: 'https://nimrathfashion.in',
      contactInformation: '+91 98490 00112 · hello@nimrathfashion.in',
      defaultLanguage: 'English',
      defaultTone: 'Friendly',
      deliveryPolicy:
        'Hyderabad same-day and next-day delivery available. Pan-India courier delivery takes 4 to 6 business days.',
      returnPolicy:
        'Returns and size exchanges accepted within 7 days of delivery for unworn garments with tags intact.',
      refundPolicy:
        'Refunds are credited to the original payment method within 5 to 7 business days after inspection.',
    },
    false,
  );

  await createFaq(uid, businessId, {
    question: 'Do you deliver to Hyderabad?',
    answer:
      'Yes! We deliver across Hyderabad with same-day and next-day courier options.',
    category: 'Delivery',
  });
  await createFaq(uid, businessId, {
    question: 'What is your return window for festive wear?',
    answer:
      'Unworn outfits with original tags can be returned or exchanged within 7 days of delivery.',
    category: 'Returns',
  });
  await createProduct(uid, businessId, {
    productName: 'Chanderi Silk Anarkali Set',
    description: '3-piece handloom Chanderi set with zari dupatta.',
    price: 4299,
    currency: 'INR',
    availabilityStatus: 'In Stock',
    category: 'Festive Wear',
  });
  await createProduct(uid, businessId, {
    productName: 'Banarasi Organza Dupatta',
    description: 'Lightweight woven floral motif organza dupatta.',
    price: 1650,
    currency: 'INR',
    availabilityStatus: 'Low Stock',
    category: 'Accessories',
  });
}
