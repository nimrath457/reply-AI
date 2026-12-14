import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AvailabilityStatus, FaqEntry, ProductItem } from '../../types.ts';
import { SpatialCard } from '../SpatialCard.tsx';

interface KnowledgeBasePageProps {
  businessId: string;
  currency: string;
  faqs: FaqEntry[];
  products: ProductItem[];
  onCreateFaq: (input: { question: string; answer: string; category: string }) => Promise<void>;
  onUpdateFaq: (
    faqId: string,
    input: { question: string; answer: string; category: string },
  ) => Promise<void>;
  onDeleteFaq: (faqId: string) => Promise<void>;
  onCreateProduct: (input: {
    productName: string;
    description: string;
    price: number;
    currency: string;
    availabilityStatus: AvailabilityStatus;
    category: string;
  }) => Promise<void>;
  onUpdateProduct: (
    productId: string,
    input: {
      productName: string;
      description: string;
      price: number;
      currency: string;
      availabilityStatus: AvailabilityStatus;
      category: string;
    },
  ) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

const AVAILABILITY_OPTIONS: AvailabilityStatus[] = [
  'In Stock',
  'Low Stock',
  'Out of Stock',
  'Made to Order',
];

export const KnowledgeBasePage: React.FC<KnowledgeBasePageProps> = ({
  businessId,
  currency,
  faqs,
  products,
  onCreateFaq,
  onUpdateFaq,
  onDeleteFaq,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
}) => {
  const [activeTab, setActiveTab] = useState<'faqs' | 'products'>('faqs');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showFaqForm, setShowFaqForm] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqForm, setFaqForm] = useState({ question: '', answer: '', category: 'General' });

  const [showProdForm, setShowProdForm] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    productName: '',
    description: '',
    price: '0',
    currency: currency || 'INR',
    availabilityStatus: 'In Stock' as AvailabilityStatus,
    category: 'Catalog',
  });

  const bizFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs
      .filter((f) => f.businessId === businessId)
      .filter(
        (f) =>
          !q ||
          f.question.toLowerCase().includes(q) ||
          f.answer.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q),
      );
  }, [faqs, businessId, searchQuery]);

  const bizProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => p.businessId === businessId)
      .filter(
        (p) =>
          !q ||
          p.productName.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      );
  }, [products, businessId, searchQuery]);

  const openNewFaq = () => {
    setEditingFaqId(null);
    setFaqForm({ question: '', answer: '', category: 'General' });
    setShowFaqForm(true);
    setError(null);
  };

  const openEditFaq = (faq: FaqEntry) => {
    setEditingFaqId(faq.id);
    setFaqForm({ question: faq.question, answer: faq.answer, category: faq.category });
    setShowFaqForm(true);
    setError(null);
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqForm.question.trim() || !faqForm.answer.trim()) {
      setError('Both FAQ question and answer are required.');
      return;
    }
    setBusyId('faq_save');
    setError(null);
    try {
      if (editingFaqId) {
        await onUpdateFaq(editingFaqId, faqForm);
      } else {
        await onCreateFaq(faqForm);
      }
      setShowFaqForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save FAQ.');
    } finally {
      setBusyId(null);
    }
  };

  const openNewProduct = () => {
    setEditingProdId(null);
    setProdForm({
      productName: '',
      description: '',
      price: '0',
      currency: currency || 'INR',
      availabilityStatus: 'In Stock',
      category: 'Catalog',
    });
    setShowProdForm(true);
    setError(null);
  };

  const openEditProduct = (prod: ProductItem) => {
    setEditingProdId(prod.id);
    setProdForm({
      productName: prod.productName,
      description: prod.description,
      price: String(prod.price),
      currency: prod.currency,
      availabilityStatus: prod.availabilityStatus,
      category: prod.category,
    });
    setShowProdForm(true);
    setError(null);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.productName.trim()) {
      setError('Product or service name is required.');
      return;
    }
    const numericPrice = Number(prodForm.price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError('Price must be a valid non-negative number.');
      return;
    }
    setBusyId('prod_save');
    setError(null);
    try {
      const payload = {
        productName: prodForm.productName.trim(),
        description: prodForm.description.trim(),
        price: numericPrice,
        currency: prodForm.currency,
        availabilityStatus: prodForm.availabilityStatus,
        category: prodForm.category.trim() || 'Catalog',
      };
      if (editingProdId) {
        await onUpdateProduct(editingProdId, payload);
      } else {
        await onCreateProduct(payload);
      }
      setShowProdForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pointer-events-auto">
      <SpatialCard
        intensity={4}
        className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Business Knowledge Base
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Add verified FAQs, product prices, stock status, and services. ReplyPilot AI strictly cites only these records.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={activeTab === 'faqs' ? openNewFaq : openNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{activeTab === 'faqs' ? 'Add FAQ' : 'Add Product / Service'}</span>
          </button>
        </div>
      </SpatialCard>

      {/* Toolbar: Segmented Tabs + Search */}
      <SpatialCard
        intensity={3}
        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-1 p-1 bg-[#050b18]/90 border border-slate-800 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('faqs')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'faqs'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>FAQs ({bizFaqs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'products'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Products &amp; Services ({bizProducts.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeTab === 'faqs' ? 'Search FAQs...' : 'Search products...'}
            className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>
      </SpatialCard>

      {error && (
        <div className="rounded-xl bg-rose-950/75 border border-rose-800/80 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* FAQ Add/Edit Drawer Form */}
      {showFaqForm && (
        <SpatialCard intensity={3} className="p-6 border-blue-500/70">
          <form onSubmit={handleSaveFaq} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">
                {editingFaqId ? 'Edit FAQ Entry' : 'New FAQ Entry'}
              </h2>
              <button
                type="button"
                onClick={() => setShowFaqForm(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Customer Question *
                </label>
                <input
                  type="text"
                  required
                  maxLength={500}
                  value={faqForm.question}
                  onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
                  placeholder="e.g. Do you offer Cash on Delivery in Hyderabad?"
                  className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={faqForm.category}
                  onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })}
                  placeholder="Delivery / Returns / Payments"
                  className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Verified Business Answer *
              </label>
              <textarea
                rows={3}
                required
                maxLength={2000}
                value={faqForm.answer}
                onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
                placeholder="Write the exact answer ReplyPilot AI should rely on..."
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFaqForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === 'faq_save'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                {busyId === 'faq_save' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save FAQ</span>
              </button>
            </div>
          </form>
        </SpatialCard>
      )}

      {/* Product Add/Edit Drawer Form */}
      {showProdForm && (
        <SpatialCard intensity={3} className="p-6 border-blue-500/70">
          <form onSubmit={handleSaveProduct} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">
                {editingProdId ? 'Edit Product / Service' : 'New Product / Service'}
              </h2>
              <button
                type="button"
                onClick={() => setShowProdForm(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Product or Service Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={prodForm.productName}
                  onChange={(e) => setProdForm({ ...prodForm, productName: e.target.value })}
                  className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={prodForm.category}
                  onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                  className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Price ({prodForm.currency}) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={prodForm.price}
                  onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                  className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Availability Status
                </label>
                <select
                  value={prodForm.availabilityStatus}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      availabilityStatus: e.target.value as AvailabilityStatus,
                    })
                  }
                  className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  {AVAILABILITY_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Description &amp; Specifications
              </label>
              <textarea
                rows={2}
                maxLength={1200}
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                placeholder="Fabric, dimensions, warranty, or service inclusions..."
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowProdForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === 'prod_save'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                {busyId === 'prod_save' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Item</span>
              </button>
            </div>
          </form>
        </SpatialCard>
      )}

      {/* List Content */}
      {activeTab === 'faqs' ? (
        bizFaqs.length === 0 ? (
          <SpatialCard intensity={4} className="p-10 text-center">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="font-display text-base font-semibold text-white">
              No FAQs added yet
            </p>
            <p className="text-xs text-slate-400 mt-1 mb-5">
              Add your most common customer questions so ReplyPilot AI answers accurately every time.
            </p>
            <button
              type="button"
              onClick={openNewFaq}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First FAQ</span>
            </button>
          </SpatialCard>
        ) : (
          <div className="space-y-3">
            {bizFaqs.map((faq) => (
              <SpatialCard key={faq.id} intensity={4} className="p-5 flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-blue-400">{faq.category}</p>
                  <h3 className="font-display text-sm font-semibold text-white">
                    {faq.question}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{faq.answer}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditFaq(faq)}
                    aria-label="Edit FAQ"
                    className="p-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setBusyId(faq.id);
                      try {
                        await onDeleteFaq(faq.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    disabled={busyId === faq.id}
                    aria-label="Delete FAQ"
                    className="p-2 rounded-lg border border-slate-700 hover:bg-rose-950 hover:border-rose-700 text-slate-300 hover:text-rose-300 cursor-pointer"
                  >
                    {busyId === faq.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </SpatialCard>
            ))}
          </div>
        )
      ) : bizProducts.length === 0 ? (
        <SpatialCard intensity={4} className="p-10 text-center">
          <Package className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="font-display text-base font-semibold text-white">
            No products or services listed
          </p>
          <p className="text-xs text-slate-400 mt-1 mb-5">
            Add your catalog prices and stock status so ReplyPilot never guesses an amount.
          </p>
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Catalog Item</span>
          </button>
        </SpatialCard>
      ) : (
        <SpatialCard intensity={3} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#050b18]/80 text-xs font-semibold text-slate-300">
                  <th className="py-3 px-4">Product / Service</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {bizProducts.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-800/40">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-white">{prod.productName}</p>
                      {prod.description && (
                        <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">
                          {prod.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300">{prod.category}</td>
                    <td className="py-3.5 px-4 text-xs font-medium text-blue-300">
                      {prod.availabilityStatus}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-white">
                      {prod.currency === 'INR' ? '₹' : `${prod.currency} `}
                      {prod.price.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditProduct(prod)}
                          aria-label="Edit Product"
                          className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setBusyId(prod.id);
                            try {
                              await onDeleteProduct(prod.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          disabled={busyId === prod.id}
                          aria-label="Delete Product"
                          className="p-1.5 rounded-lg border border-slate-700 hover:bg-rose-950 text-slate-300 hover:text-rose-300 cursor-pointer"
                        >
                          {busyId === prod.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SpatialCard>
      )}
    </div>
  );
};
