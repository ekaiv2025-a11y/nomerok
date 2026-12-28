import type { Metadata } from "next";
import Link from "next/link";
import { BoardLogin } from "@/components/board/BoardLogin";
import { MyNav } from "@/components/MyNav";
import { ProfileSettings } from "@/components/board/ProfileSettings";
import { ReviewList } from "@/components/board/ReviewList";
import { Stars } from "@/components/board/Stars";
import { accountByChatId } from "@/lib/accounts";
import { boardMe, phoneReady } from "@/lib/board-auth";
import { notifyLinkPayload, publicReview, ratingOf, reviewsOf } from "@/lib/board-profile";
import { langOf, pageMeta, type LangParams } from "@/lib/i18n/page";
import { mailEnabled } from "@/lib/mail";
import { formatPhone } from "@/lib/phone";
import { PA } from "@/lib/phone-text";
import { botLink } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: LangParams): Promise<Metadata> {
  const lang = await langOf(params);
  return { ...pageMeta(lang, "/board/profile", PA[lang].settings), robots: { index: false } };
}

export default async function BoardProfilePage({ params }: LangParams) {
  const lang = await langOf(params);
  const t = PA[lang];
  const me = await boardMe();
  const wrap = (children: React.ReactNode) => (
    <div className="mx-auto max-w-6xl px-4 pb-6 pt-2 sm:px-6 sm:pt-4">
      <MyNav lang={lang} active="profile" signed={!!me} />
      {children}
    </div>
  );
  if (!me) return wrap(<BoardLogin lang={lang} next={`/${lang}/board/profile`} />);
  const p = me.profile;
  const [acc, reviews] = await Promise.all([accountByChatId(me.chatId), reviewsOf(me.chatId)]);
  const link = notifyLinkPayload(me.chatId);
  const rating = ratingOf(reviews);
  return wrap(
    <div className="max-w-3xl">
      <div className="mb-5 mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="text-[26px] font-bold">{t.settings}</h1>
        <span className="flex gap-4 text-[14.5px]">
          {p && (
            <Link href={`/${lang}/board/seller/${p.key}`} className="font-semibold text-brand hover:underline">
              {t.public}
            </Link>
          )}
          <a href={`/api/auth/logout?lang=${lang}&next=board`} className="text-muted underline underline-offset-2 hover:text-ink">
            {t.logout}
          </a>
        </span>
      </div>
      <ProfileSettings
        key={p?.updated_at ?? "new"}
        lang={lang}
        name={me.name}
        type={p?.seller_type ?? "private"}
        photo={p?.photo ?? null}
        phone={phoneReady(p) ? formatPhone(p.phone) : null}
        hasPass={!!p?.pass_hash}
        notify={{ kind: me.chatId > 0 ? "own" : p?.notify_chat_id ? "tg" : "none", email: acc?.email ?? null, canMail: !!acc && mailEnabled(), link: link ? await botLink(link) : null }}
      />
      <section id="reviews" className="mt-8 scroll-mt-20">
        <h2 className="flex flex-wrap items-center gap-2.5 text-[21px] font-bold">
          {t.reviews}
          {rating && (
            <span className="flex items-center gap-1.5 text-[15px] font-medium text-muted">
              {rating.avg.toLocaleString(lang === "en" ? "en" : "ru", { minimumFractionDigits: 1 })} <Stars n={rating.avg} /> {t.reviewsN(rating.count)}
            </span>
          )}
        </h2>
        <ReviewList list={reviews.map(publicReview)} lang={lang} mine />
      </section>
    </div>,
  );
}
