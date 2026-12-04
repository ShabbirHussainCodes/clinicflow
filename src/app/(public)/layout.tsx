import type { Metadata } from "next";

import { ClinicBrand } from "@/components/brand/clinic-brand";
import { MobileActionBar } from "@/components/layout/mobile-action-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader, type NavItem } from "@/components/layout/site-header";
import { UtilityBar } from "@/components/layout/utility-bar";
import { siteContent } from "@/config/site";
import { formatClinicAddress, getCatalog } from "@/lib/data/catalog";
import { nowMs } from "@/lib/datetime";
import { getEnv } from "@/lib/env";
import { getOpenStatus } from "@/lib/open-status";
import { mapsUrlFor, telHref } from "@/lib/site-text";

export async function generateMetadata(): Promise<Metadata> {
  const { clinic } = await getCatalog();
  return {
    title: {
      default: `${clinic.name} | Care, doctors and appointments`,
      template: `%s | ${clinic.name}`,
    },
    description: clinic.description ?? undefined,
    applicationName: clinic.name,
    openGraph: {
      title: clinic.name,
      description: clinic.tagline ?? clinic.description ?? undefined,
      siteName: clinic.name,
    },
  };
}

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const catalog = await getCatalog();
  const { clinic } = catalog;
  const showDemoNotice = getEnv().SHOW_DEMO_NOTICE;

  const status = getOpenStatus({
    rows: catalog.hoursByDay,
    closures: catalog.closures,
    timeZone: clinic.timezone,
    now: new Date(nowMs()),
  });
  const phoneHref = telHref(clinic.phone);
  const addressLines = formatClinicAddress(clinic);
  const nav: NavItem[] = [
    { href: "/services", label: "Services" },
    { href: "/doctors", label: "Doctors" },
    ...(siteContent.about ? [{ href: "/#about", label: "The clinic" }] : []),
    { href: "/#contact", label: "Location" },
  ];

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-sm bg-brand-700 px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      {showDemoNotice ? (
        <div className="bg-ink-900 px-4 py-2 text-center text-xs text-sand-100 sm:text-[0.8125rem]">
          <span className="font-semibold text-white">Demo website.</span> {clinic.name} is a
          fictional clinic, the photos are sample images and no real appointments are made.
        </div>
      ) : null}
      <UtilityBar
        status={status}
        address={`${addressLines[0] ?? ""}, ${clinic.city}`}
        phone={clinic.phone}
        phoneHref={phoneHref}
        directionsHref={mapsUrlFor(clinic.name, addressLines)}
      />
      <SiteHeader
        brand={<ClinicBrand name={clinic.name} />}
        clinicName={clinic.name}
        phone={clinic.phone}
        phoneHref={phoneHref}
        nav={nav}
      />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <SiteFooter clinic={clinic} status={status} />
      <MobileActionBar phoneHref={phoneHref} />
    </>
  );
}
