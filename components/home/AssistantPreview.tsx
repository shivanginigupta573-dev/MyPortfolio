import React from "react";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { Button } from "@/components/ui/Button";
import { Sparkles, Bot, ArrowRight, MessageSquare, Code2, GitBranch } from "lucide-react";

export function AssistantPreview() {
  return (
    <section className="relative py-16 md:py-24 border-t border-sky/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-sky/40 bg-gradient-to-br from-canvas via-ice/40 to-canvas p-8 md:p-12 shadow-notebook">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-6 space-y-4">
              <SectionLabel number="05">Interactive Assistant Preview</SectionLabel>

              <h2 className="font-sans text-3xl sm:text-4xl font-bold text-ink tracking-tight">
                Ask My Portfolio
              </h2>

              <p className="text-base text-ink/80 font-sans leading-relaxed">
                Query this portfolio directly. Get grounded answers regarding system architecture decisions, backend endpoints, concurrency design, and technical skills.
              </p>

              <div className="pt-2">
                <Button href="/ask" size="lg">
                  <Sparkles className="h-4 w-4 text-brand" />
                  <span>Launch Interactive Assistant</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Right Teaser Demo Box */}
            <div className="lg:col-span-6">
              <div className="rounded-xl border border-sky/40 bg-canvas p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-sky/20 pb-3 font-sans text-xs">
                  <div className="flex items-center gap-2 text-brand font-bold">
                    <Bot className="h-4 w-4" />
                    <span>Portfolio AI Context Assistant</span>
                  </div>
                  <span className="text-[11px] text-ink/60 bg-ice px-2 py-0.5 rounded border border-sky/30">
                    Preview Mode
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="mb-3 flex items-center gap-2 text-xs font-sans text-ink/70">
                    <MessageSquare className="h-3.5 w-3.5 text-brand" />
                    <span>Visitors can ask about</span>
                  </div>

                  <div className="flex items-start gap-3 rounded-lg border border-sky/30 bg-ice/40 p-3.5">
                    <div className="mt-0.5 rounded-md border border-sky/30 bg-canvas p-2 text-brand">
                      <Code2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-sans text-xs font-bold text-ink">Projects & architecture</p>
                      <p className="mt-1 font-sans text-[11px] leading-relaxed text-ink/70">
                        Technical stacks, project features, and system design
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-lg border border-sky/30 bg-ice/40 p-3.5">
                    <div className="mt-0.5 rounded-md border border-sky/30 bg-canvas p-2 text-brand">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-sans text-xs font-bold text-ink">Skills & experience</p>
                      <p className="mt-1 font-sans text-[11px] leading-relaxed text-ink/70">
                        Technical skills, foundations, and engineering experience
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-lg border border-sky/30 bg-ice/40 p-3.5">
                    <div className="mt-0.5 rounded-md border border-sky/30 bg-canvas p-2 text-brand">
                      <GitBranch className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-sans text-xs font-bold text-ink">Open-source work</p>
                      <p className="mt-1 font-sans text-[11px] leading-relaxed text-ink/70">
                        Open-source experience and community contributions
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
