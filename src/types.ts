export type LanguageOption = 'English' | 'Hindi' | 'Telugu';

export type ToneOption =
  | 'Friendly'
  | 'Professional'
  | 'Casual'
  | 'Polite'
  | 'Persuasive';

export type ResponseLengthOption = 'Short' | 'Medium' | 'Detailed';

export type AvailabilityStatus =
  | 'In Stock'
  | 'Low Stock'
  | 'Out of Stock'
  | 'Made to Order';

export type FeedbackRating = 'none' | 'up' | 'down';

export type PlanName = 'FREE' | 'STARTER' | 'PRO';

export type CameraPreset =
  | 'overview'
  | 'generate'
  | 'knowledge'
  | 'business'
  | 'history'
  | 'billing';

export type AppRoute =
  | '/'
  | '/login'
  | '/signup'
  | '/dashboard'
  | '/dashboard/generate'
  | '/dashboard/gmail'
  | '/dashboard/business'
  | '/dashboard/knowledge'
  | '/dashboard/history'
  | '/dashboard/billing'
  | '/dashboard/settings';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  timezone: string;
  currency: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessProfile {
  id: string;
  userId: string;
  businessName: string;
  businessType: string;
  description: string;
  location: string;
  website: string;
  contactInformation: string;
  defaultLanguage: LanguageOption;
  defaultTone: ToneOption;
  deliveryPolicy: string;
  returnPolicy: string;
  refundPolicy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FaqEntry {
  id: string;
  userId: string;
  businessId: string;
  question: string;
  answer: string;
  category: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductItem {
  id: string;
  userId: string;
  businessId: string;
  productName: string;
  description: string;
  price: number;
  currency: string;
  availabilityStatus: AvailabilityStatus;
  category: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GenerationItem {
  id: string;
  userId: string;
  businessId: string;
  customerMessage: string;
  generatedReply: string;
  language: LanguageOption;
  tone: ToneOption;
  responseLength: ResponseLengthOption;
  model: string;
  feedbackRating: FeedbackRating;
  feedbackText: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionInfo {
  userId: string;
  planName: PlanName;
  status: 'active' | 'pending_payment';
  dailyLimit: number;
  provider: 'manual' | 'razorpay';
  updatedAt?: unknown;
}

export interface UsageDaily {
  userId: string;
  dateKey: string;
  count: number;
  updatedAt?: unknown;
}

export interface BusinessContextPayload {
  businessName: string;
  businessType: string;
  description: string;
  location: string;
  website: string;
  contactInformation: string;
  deliveryPolicy: string;
  returnPolicy: string;
  refundPolicy: string;
  faqs: Array<{ question: string; answer: string; category: string }>;
  products: Array<{
    productName: string;
    description: string;
    price: number;
    currency: string;
    availabilityStatus: string;
    category: string;
  }>;
}

export interface GenerateReplyRequest {
  customerMessage: string;
  language: LanguageOption;
  tone: ToneOption;
  responseLength: ResponseLengthOption;
  businessContext: BusinessContextPayload;
}

export interface GenerateReplyResponse {
  reply: string;
  model: string;
  latencyMs: number;
}
