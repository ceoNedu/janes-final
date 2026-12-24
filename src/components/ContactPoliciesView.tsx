import React, { useState } from 'react';
import { ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { STUDIO_CONTACT, STUDIO_POLICIES } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { BankDetailsCard } from './BankDetailsCard';

export function ContactPoliciesView() {
  const { currentUser, submitInquiry } = useApp();
  const [name, setName] = useState(currentUser?.name || '');
  const [contact, setContact] = useState(currentUser?.phone || currentUser?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [openPolicy, setOpenPolicy] = useState<number>(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !message.trim()) return;
    const created = await submitInquiry({
      name,
      contact,
      subject: subject || 'General Studio Inquiry',
      message,
    });
    if (created) {
      setSubject('');
      setMessage('');
    }
  };

  return (
    <div className="view-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-16">
      <div className="pb-6 border-b border-[#E8E0DC] dark:border-[#322723]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
          Contact, Inquiries &amp; Policies
        </h1>
        <p className="mt-1.5 text-[15px] text-[#665550] dark:text-[#B8A9A1]">
          Ask about custom wig sizing, bridal bookings, group braiding, or review our studio terms.
        </p>
      </div>

      <section className="grid lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#231714] dark:text-[#F5EFEA]">
              Visit or Reach Us
            </h2>
            <div className="space-y-4 text-sm text-[#4A3B36] dark:text-[#D5C9C2]">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#E04843] shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#231714] dark:text-[#F5EFEA]">Studio Location</p>
                  <p>{STUDIO_CONTACT.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#E04843] shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#231714] dark:text-[#F5EFEA]">Phone &amp; WhatsApp</p>
                  <p className="tabular-nums">{STUDIO_CONTACT.phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#E04843] shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#231714] dark:text-[#F5EFEA]">Email</p>
                  <p>{STUDIO_CONTACT.email}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E8E0DC] dark:border-[#322723] pt-5 text-sm text-[#665550] dark:text-[#B8A9A1]">
            <p className="font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">Opening Hours</p>
            <p>{STUDIO_CONTACT.hours}</p>
          </div>

          <BankDetailsCard
            heading="Official deposit transfer account"
            note="Please upload your payment receipt under Payments after transferring so we can verify your booking."
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-white dark:bg-[#1C1614] p-6 sm:p-8 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
            Send an Inquiry
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#231714] dark:text-[#EDE4DF] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#231714] dark:text-[#EDE4DF] mb-1">
                Phone or Email
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#231714] dark:text-[#EDE4DF] mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Custom wig inquiry, bridal party booking..."
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#231714] dark:text-[#EDE4DF] mb-1">
              Message
            </label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can Jane's World help you?"
              className="w-full p-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 min-h-[42px] rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold"
          >
            Send Message
          </button>
        </form>
      </section>

      {/* Studio Policies */}
      <section className="space-y-6 pt-8 border-t border-[#E8E0DC] dark:border-[#322723]">
        <div>
          <h2 className="font-display text-3xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
            Studio Policies
          </h2>
          <p className="mt-1.5 text-sm text-[#665550] dark:text-[#B8A9A1]">
            Clear, upfront policies for deposits, reschedules, and our 5% refund processing fee.
          </p>
        </div>

        <div className="divide-y divide-[#E8E0DC] dark:divide-[#322723] border-t border-b border-[#E8E0DC] dark:border-[#322723]">
          {STUDIO_POLICIES.map((policy, idx) => {
            const isOpen = openPolicy === idx;
            return (
              <div key={policy.title}>
                <button
                  type="button"
                  onClick={() => setOpenPolicy(isOpen ? -1 : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left"
                  aria-expanded={isOpen}
                >
                  <span className="font-display text-lg font-semibold text-[#231714] dark:text-[#F5EFEA]">
                    {policy.title}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#665550] dark:text-[#B8A9A1] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm text-[#665550] dark:text-[#B8A9A1] leading-relaxed max-w-3xl">
                    {policy.body}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
