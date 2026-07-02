import { motion } from "framer-motion";
import { Star, Quote, Send, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

const featured = {
  name: "Suresh M.",
  location: "Entrepreneur, Karaikal",
  initials: "SM",
  text: "As a business owner, I had no time for financial planning. Saravanan sir made it remarkably simple — LIC for protection, UTI for long-term growth. He handled everything from paperwork to policy review. I couldn't have asked for a more dedicated financial advisor.",
};

const seedTestimonials = [
  {
    name: "Ramesh K.",
    location: "Karaikal",
    initials: "RK",
    text: "Mr. Saravanan helped my family choose the right LIC policies and Star Health plan. The process was smooth and he explained everything clearly.",
  },
  {
    name: "Priya S.",
    location: "Working Professional",
    initials: "PS",
    text: "He explained UTI mutual funds in simple language and helped me start a disciplined SIP. Very knowledgeable and patient consultant.",
  },
  {
    name: "Mahesh V.",
    location: "Karaikal",
    initials: "MV",
    text: "Very patient and honest. Cleared all my doubts about LIC and retirement planning. I feel confident about my family's financial future.",
  },
  {
    name: "Lakshmi R.",
    location: "Homemaker",
    initials: "LR",
    text: "I feel more secure with proper insurance and investment planning. Saravanan took the time to truly understand our family's needs.",
  },
];

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

const reviewSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(60),
  location: z.string().trim().max(80).optional().or(z.literal("")),
  rating: z.number().int().min(1).max(5),
  message: z.string().trim().min(15, "Review should be at least 15 characters").max(600),
});

type Approved = { name: string; location: string | null; text: string; initials: string };

const Testimonials = () => {
  const [approved, setApproved] = useState<Approved[]>([]);
  const [form, setForm] = useState({ name: "", location: "", rating: 5, message: "" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("testimonials")
        .select("name, location, message")
        .eq("is_approved", true)
        .order("created_at", { ascending: false })
        .limit(12);
      if (data) {
        setApproved(
          data.map((d) => ({
            name: d.name,
            location: d.location,
            text: d.message,
            initials: initialsOf(d.name),
          }))
        );
      }
    })();
  }, []);

  const testimonials = [
    ...approved,
    ...seedTestimonials.map((t) => ({ ...t, location: t.location as string | null })),
  ];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = reviewSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.errors[0]?.message ?? "Please check the form");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("testimonials").insert({
      name: parsed.data.name,
      location: parsed.data.location || null,
      rating: parsed.data.rating,
      message: parsed.data.message,
      is_approved: false,
    });
    setSubmitting(false);
    if (error) {
      toast.error("Could not submit review. Please try again.");
      return;
    }
    toast.success("Thank you! Your review will appear after verification.");
    setForm({ name: "", location: "", rating: 5, message: "" });
  };

  return (
  <section id="testimonials" className="section-pad relative overflow-hidden"
    style={{ background: "linear-gradient(155deg, hsl(335,70%,96%) 0%, hsl(310,60%,95%) 35%, hsl(275,60%,95%) 65%, hsl(335,60%,96%) 100%)" }}>

    {/* Decorative blobs */}
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-16 right-1/3 h-72 w-72 rounded-full opacity-20 blur-3xl"
        style={{ background: "hsl(335,80%,70%)" }} />
      <div className="absolute bottom-0 left-0 h-64 w-64 rounded-full opacity-15 blur-3xl"
        style={{ background: "hsl(280,80%,70%)" }} />
    </div>
    <div className="container relative mx-auto px-5">
      {/* Heading */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="mb-14 flex flex-col items-start gap-4 md:flex-row md:items-end md:justify-between"
      >
        <div>
          <span className="label-tag mb-4 inline-block">Testimonials</span>
          <h2 className="section-heading">
            What My Clients<br /><span className="gold-text">Say About Me</span>
          </h2>
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4" style={{ border: "1px solid #e8eaf0" }}>
          <div>
            <div className="flex gap-0.5 mb-0.5">
              {[...Array(5)].map((_, i) => <Star key={i} size={14} className="fill-[hsl(38,71%,47%)] text-[hsl(38,71%,47%)]" />)}
            </div>
            <p className="text-[12px] text-[hsl(215,16%,52%)]">Trusted by 500+ families</p>
          </div>
        </div>
      </motion.div>

      {/* Featured testimonial */}
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="relative mb-8 overflow-hidden rounded-2xl p-8 md:p-12"
        style={{
          background: "linear-gradient(135deg, hsl(222,68%,17%) 0%, hsl(222,60%,22%) 100%)",
        }}
      >
        {/* Large quote icon */}
        <Quote
          size={80}
          className="absolute right-8 top-6 opacity-10"
          style={{ color: "hsl(38,71%,47%)" }}
        />

        {/* Stars */}
        <div className="mb-5 flex gap-1">
          {[...Array(5)].map((_, i) => (
            <Star key={i} size={16} className="fill-[hsl(38,71%,47%)] text-[hsl(38,71%,47%)]" />
          ))}
        </div>

        <p className="mb-8 font-display text-xl font-normal italic leading-relaxed text-white md:text-2xl md:leading-relaxed">
          "{featured.text}"
        </p>

        <div className="flex items-center gap-4">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-[hsl(222,68%,15%)]"
            style={{ background: "linear-gradient(135deg, hsl(38,71%,52%), hsl(38,80%,62%))" }}
          >
            {featured.initials}
          </div>
          <div>
            <p className="font-semibold text-white">{featured.name}</p>
            <p className="text-[12px] text-white/55">{featured.location}</p>
          </div>
        </div>
      </motion.div>

      {/* Mini cards grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {testimonials.map((t, i) => (
          <motion.div
            key={`${t.name}-${i}`}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.09 }}
            className="group rounded-2xl bg-white p-5 transition-all duration-300"
            style={{ border: "1px solid #e8eaf0", boxShadow: "0 2px 12px rgba(12,30,74,0.05)" }}
            onMouseEnter={e => {
              const el = e.currentTarget as HTMLElement;
              el.style.borderColor = "hsl(38,71%,47%,0.35)";
              el.style.boxShadow = "0 10px 32px rgba(12,30,74,0.10)";
              el.style.transform = "translateY(-3px)";
            }}
            onMouseLeave={e => {
              const el = e.currentTarget as HTMLElement;
              el.style.borderColor = "#e8eaf0";
              el.style.boxShadow = "0 2px 12px rgba(12,30,74,0.05)";
              el.style.transform = "translateY(0)";
            }}
          >
            {/* Stars */}
            <div className="mb-3 flex gap-0.5">
              {[...Array(5)].map((_, j) => (
                <Star key={j} size={12} className="fill-[hsl(38,71%,47%)] text-[hsl(38,71%,47%)]" />
              ))}
            </div>

            <p className="mb-4 text-[13px] leading-relaxed text-[hsl(215,16%,44%)] italic">"{t.text}"</p>

            {/* Author */}
            <div className="flex items-center gap-2.5 border-t border-[#e8eaf0] pt-3">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold"
                style={{
                  background: "linear-gradient(135deg, hsl(222,68%,20%), hsl(222,60%,30%))",
                  color: "#fff",
                }}
              >
                {t.initials}
              </div>
              <div>
                <p className="text-[13px] font-semibold" style={{ color: "hsl(222,68%,17%)" }}>{t.name}</p>
                <p className="text-[11px] text-[hsl(215,16%,52%)]">{t.location}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Share Your Experience form */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="mt-14 overflow-hidden rounded-2xl bg-white p-6 md:p-10"
        style={{ border: "1px solid #e8eaf0", boxShadow: "0 6px 30px rgba(12,30,74,0.06)" }}
      >
        <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="label-tag mb-3 inline-block">Share Your Experience</span>
            <h3 className="font-display text-2xl font-normal md:text-3xl" style={{ color: "hsl(222,68%,17%)" }}>
              Write a <span className="gold-text">Review</span>
            </h3>
            <p className="mt-1 text-sm text-[hsl(215,16%,52%)]">
              Your review will be visible after a quick verification.
            </p>
          </div>
        </div>

        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="rev-name">Full Name *</Label>
            <Input
              id="rev-name"
              maxLength={60}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Ramesh Kumar"
              className="mt-1"
              required
            />
          </div>
          <div>
            <Label htmlFor="rev-location">Location / Profession</Label>
            <Input
              id="rev-location"
              maxLength={80}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g., Karaikal / Teacher"
              className="mt-1"
            />
          </div>

          <div className="md:col-span-2">
            <Label>Your Rating</Label>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setForm({ ...form, rating: r })}
                  className="p-1 transition-transform hover:scale-110"
                  aria-label={`${r} star`}
                >
                  <Star
                    size={26}
                    className={
                      r <= form.rating
                        ? "fill-[hsl(38,71%,47%)] text-[hsl(38,71%,47%)]"
                        : "text-neutral-300"
                    }
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="rev-message">Your Review *</Label>
            <Textarea
              id="rev-message"
              maxLength={600}
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Share how the consultation helped you and your family..."
              className="mt-1"
              required
            />
            <p className="mt-1 text-right text-[11px] text-neutral-400">{form.message.length}/600</p>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold uppercase tracking-wider text-white transition-all disabled:opacity-70"
              style={{
                background: "linear-gradient(135deg, hsl(222,68%,22%) 0%, hsl(222,68%,32%) 100%)",
                boxShadow: "0 8px 24px rgba(12,30,74,0.18)",
              }}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {submitting ? "Submitting..." : "Submit Review"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  </section>
  );
};

export default Testimonials;
