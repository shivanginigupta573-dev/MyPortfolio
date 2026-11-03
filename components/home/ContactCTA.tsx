"use client";

import React from "react";
import { ArrowUpRight, Mail } from "lucide-react";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { siteConfig } from "@/data/site";

export function ContactCTA() {
  return (
    <section id="contact" className="border-t border-sky/30 py-14 transition-colors dark:border-slate-800 md:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 border-l-2 border-sky-300 pl-5 dark:border-blue-500 md:grid-cols-[180px_1fr] md:gap-12 md:pl-7">
          <SectionLabel number="06">Get in touch</SectionLabel>
          <div>
            <h2 className="max-w-xl font-sans text-3xl font-semibold leading-tight text-ink dark:text-dark-text sm:text-4xl">
              For a question, opportunity, or a good conversation.
            </h2>
            <a
              href={`mailto:${siteConfig.email}`}
              className="mt-7 inline-flex items-center gap-2 border-b border-brand/50 pb-1 text-base font-semibold text-ink transition-colors hover:border-brand hover:text-brand dark:text-dark-text dark:hover:text-dark-accent"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>{siteConfig.email}</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-sans text-xs text-ink/65 dark:text-dark-muted">
              <a href={siteConfig.socials.github} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-brand dark:hover:text-dark-accent">GitHub ↗</a>
              <a href={siteConfig.socials.linkedin} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-brand dark:hover:text-dark-accent">LinkedIn ↗</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
