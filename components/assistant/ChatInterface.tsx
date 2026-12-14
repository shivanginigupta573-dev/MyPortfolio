"use client";

import React, { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Bot, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

type SourceReference = {
  section: string;
  route: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceReference[];
  isError?: boolean;
};

type MascotMood = "idle" | "curious" | "happy";

const suggestedQuestions = [
  "Tell me about CommonRoom",
  "Explain the CommentLens pipeline",
  "What open-source work have you done?",
];

function ShivbotMascot({ mood }: { mood: MascotMood }) {
  const reduceMotion = useReducedMotion();
  const staticMotion = Boolean(reduceMotion);

  return (
    <motion.div
      role="img"
      aria-label={`Shivbot, a friendly robot assistant${mood === "curious" ? " looking curious" : ""}`}
      className="h-[76px] w-[68px] shrink-0 sm:h-[96px] sm:w-[84px]"
      animate={staticMotion ? {} : { y: [0, -2, 0] }}
      transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
    >
      <svg viewBox="0 0 100 116" className="h-full w-full" aria-hidden="true">
        <motion.g
          animate={staticMotion ? {} : { rotate: mood === "curious" ? -7 : 0 }}
          style={{ transformOrigin: "50px 52px" }}
          transition={{ type: "spring", stiffness: 180, damping: 15 }}
        >
          <path
            d="M50 14V8"
            stroke="#90CAF9"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="50" cy="7" r="4" fill="#90CAF9" />
          <rect
            x="17"
            y="17"
            width="66"
            height="54"
            rx="19"
            fill="#FFFFFF"
            stroke="#90CAF9"
            strokeWidth="2.5"
          />
          <path
            d="M68 20L75 13L82 20L75 25Z"
            fill="#B5E7F2"
            stroke="#90CAF9"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <motion.g
            style={{ transformOrigin: "37px 43px" }}
            animate={staticMotion ? {} : { scaleY: [1, 0.12, 1] }}
            transition={{
              duration: 0.18,
              repeat: Infinity,
              repeatDelay: 3.8,
              ease: "easeInOut",
            }}
          >
            <ellipse cx="37" cy="43" rx="4.3" ry="6" fill="#0D47A1" />
          </motion.g>
          <motion.g
            style={{ transformOrigin: "63px 43px" }}
            animate={staticMotion ? {} : { scaleY: [1, 0.12, 1] }}
            transition={{
              duration: 0.18,
              repeat: Infinity,
              repeatDelay: 3.8,
              ease: "easeInOut",
            }}
          >
            <ellipse cx="63" cy="43" rx="4.3" ry="6" fill="#0D47A1" />
          </motion.g>
          <circle cx="28" cy="54" r="4" fill="#DDF6FC" />
          <circle cx="72" cy="54" r="4" fill="#DDF6FC" />
          <path
            d={mood === "happy" ? "M42 57Q50 65 58 57" : "M44 58Q50 61 56 58"}
            fill="none"
            stroke="#2196F3"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </motion.g>

        <path
          d="M31 76L23 82"
          stroke="#90CAF9"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <motion.g
          style={{ transformOrigin: "76px 78px" }}
          animate={staticMotion ? {} : { rotate: [0, -20, 12, 0] }}
          transition={{ duration: 1.2, delay: 0.6, ease: "easeInOut" }}
        >
          <path
            d="M69 77L78 82"
            stroke="#90CAF9"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="80" cy="83" r="4" fill="#B5E7F2" stroke="#90CAF9" />
        </motion.g>
        <rect
          x="32"
          y="73"
          width="36"
          height="28"
          rx="12"
          fill="#F7FDFE"
          stroke="#90CAF9"
          strokeWidth="2.5"
        />
        <circle cx="50" cy="86" r="5" fill="#DDF6FC" stroke="#90CAF9" />
        <path
          d="M41 102V107M59 102V107"
          stroke="#90CAF9"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M36 109H45M55 109H64"
          stroke="#2196F3"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </motion.div>
  );
}

export function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isPending, setIsPending] = useState(false);
  const pendingRef = useRef(false);
  const reduceMotion = useReducedMotion();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mascotMood: MascotMood = input.trim()
    ? "curious"
    : messages.length > 0
      ? "happy"
      : "idle";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [messages, isPending, reduceMotion]);

  function createMessageId(prefix: "user" | "assistant"): string {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return `${prefix}-${crypto.randomUUID()}`;
    }

    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function isRecord(value: unknown): value is Record<string, unknown> {
    return (
      typeof value === "object" &&
      value !== null &&
      !Array.isArray(value)
    );
  }

  function isValidSource(value: unknown): value is SourceReference {
    if (!isRecord(value)) return false;

    if (
      typeof value.section !== "string" ||
      !value.section.trim() ||
      typeof value.route !== "string"
    ) {
      return false;
    }

    const route = value.route.trim();
    return (
      route.startsWith("/") &&
      !route.startsWith("//") &&
      !route.includes("\\")
    );
  }

  function validateSuccessResponse(value: unknown):
    | { answer: string; sources: SourceReference[] }
    | null {
    if (!isRecord(value)) return null;

    if (
      typeof value.answer !== "string" ||
      !value.answer.trim() ||
      !Array.isArray(value.sources)
    ) {
      return null;
    }

    const deduplicated = new Map<string, SourceReference>();

    for (const source of value.sources) {
      if (!isValidSource(source)) continue;

      const validatedSource: SourceReference = {
        section: source.section.trim(),
        route: source.route.trim(),
      };
      const key = `${validatedSource.section}\u0000${validatedSource.route}`;

      if (!deduplicated.has(key)) {
        deduplicated.set(key, validatedSource);
      }
    }

    return {
      answer: value.answer.trim(),
      sources: Array.from(deduplicated.values()),
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = input.trim();

    if (!question || pendingRef.current) return;

    pendingRef.current = true;
    setIsPending(true);
    setMessages((current) => [
      ...current,
      {
        id: createMessageId("user"),
        role: "user",
        content: question,
      },
    ]);
    setInput("");

    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question }),
      });

      let responseBody: unknown;

      try {
        responseBody = await response.json();
      } catch {
        throw new Error("Invalid response");
      }

      if (!response.ok) {
        const errorMessage =
          isRecord(responseBody) &&
          typeof responseBody.error === "string" &&
          responseBody.error.trim()
            ? responseBody.error.trim()
            : "Shivbot could not respond. Please try again.";

        setMessages((current) => [
          ...current,
          {
            id: createMessageId("assistant"),
            role: "assistant",
            content: errorMessage,
            isError: true,
          },
        ]);
        return;
      }

      const success = validateSuccessResponse(responseBody);

      if (!success) {
        setMessages((current) => [
          ...current,
          {
            id: createMessageId("assistant"),
            role: "assistant",
            content:
              "Shivbot returned an invalid response. Please try again.",
            isError: true,
          },
        ]);
        return;
      }

      setMessages((current) => [
        ...current,
        {
          id: createMessageId("assistant"),
          role: "assistant",
          content: success.answer,
          sources: success.sources,
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: createMessageId("assistant"),
          role: "assistant",
          content:
            "Shivbot could not connect. Please check your connection and try again.",
          isError: true,
        },
      ]);
    } finally {
      pendingRef.current = false;
      setIsPending(false);
    }
  }

  return (
    <motion.section
      aria-labelledby="assistant-heading"
      className="relative overflow-hidden rounded-[1.75rem] border border-sky/45 bg-white/95 shadow-[0_24px_70px_rgba(13,71,161,0.16)] dark:border-sky/25 dark:bg-dark-surface/95 dark:shadow-[0_24px_70px_rgba(0,0,0,0.3)]"
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.55, ease: "easeOut" }}
    >
      <div className="relative z-10">
        <header className="flex items-start justify-between gap-3 border-b border-sky/30 px-5 py-5 sm:px-8 sm:py-6 dark:border-sky/20">
          <div className="min-w-0">
            <h1
              id="assistant-heading"
              className="font-sans text-3xl font-bold tracking-tight text-ink sm:text-4xl dark:text-dark-text"
            >
              Ask Shivbot
            </h1>
            <p className="mt-2 max-w-xl font-sans text-sm leading-relaxed text-ink/75 sm:text-base dark:text-dark-muted">
              Explore projects, technical skills, engineering experience, and
              open-source work.
            </p>
          </div>

          <div className="flex shrink-0 items-start">
            <ShivbotMascot mood={mascotMood} />
          </div>
        </header>

        <div className="flex min-h-[22rem] flex-col sm:min-h-[26rem]">
          <div
            aria-live="polite"
            aria-relevant="additions"
            className="flex-1 px-4 py-5 sm:px-8 sm:py-7"
          >
            {messages.length === 0 ? (
              <div className="flex min-h-[17rem] flex-col items-center justify-center px-2 text-center">
                <div className="mb-4 rounded-full border border-sky/40 bg-ice/65 p-3 text-brand dark:border-sky/25 dark:bg-dark-bg">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="font-sans text-lg font-semibold text-ink dark:text-dark-text">
                  What would you like to know?
                </p>
                <p className="mt-2 max-w-md font-sans text-sm leading-relaxed text-ink/65 dark:text-dark-muted">
                  Ask me about my projects, skills, experience, or open-source
                  work.
                </p>
                <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
                  {suggestedQuestions.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => setInput(question)}
                      disabled={isPending}
                      className="rounded-full border border-sky/45 bg-white/90 px-3.5 py-2 font-sans text-xs text-ink transition-colors hover:border-brand/60 hover:bg-ice/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 dark:border-sky/30 dark:bg-dark-bg/80 dark:text-dark-text dark:hover:bg-[#1A3454] sm:text-sm"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-4">
                {messages.map((message) =>
                  message.role === "user" ? (
                    <div key={message.id} className="flex justify-end">
                      <div className="max-w-[90%] rounded-2xl rounded-br-md bg-brand px-4 py-3 text-white shadow-sm dark:bg-[#245B94] sm:max-w-[82%]">
                        <p className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                          {message.content}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div key={message.id} className="flex justify-start">
                      <div
                        role={message.isError ? "alert" : undefined}
                        className="max-w-[94%] rounded-2xl rounded-bl-md border border-sky/35 bg-ice/65 px-4 py-3 text-ink dark:border-sky/25 dark:bg-dark-bg/80 dark:text-dark-text sm:max-w-[82%]"
                      >
                        <div className="mb-1.5 flex items-center gap-2 font-sans text-xs font-semibold text-brand dark:text-[#90CAF9]">
                          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Shivbot</span>
                        </div>
                        <p className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                          {message.content}
                        </p>
                        {message.sources && message.sources.length > 0 && (
                          <div className="mt-3 border-t border-sky/25 pt-2 dark:border-sky/20">
                            <p className="font-sans text-xs font-semibold text-ink/75 dark:text-dark-muted">
                              Sources
                            </p>
                            <ul className="mt-1.5 space-y-1">
                              {message.sources.map((source) => (
                                <li key={`${source.section}\u0000${source.route}`}>
                                  {source.route === "/ask" ? (
                                    <span className="font-sans text-xs text-ink/75 dark:text-dark-muted">
                                      {source.section}
                                    </span>
                                  ) : (
                                    <Link
                                      href={source.route}
                                      className="font-sans text-xs text-brand underline decoration-brand/30 underline-offset-2 transition-colors hover:text-ink hover:decoration-brand/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 dark:text-[#90CAF9] dark:hover:text-white"
                                    >
                                      {source.section}
                                    </Link>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                )}

                {isPending && (
                  <div className="flex justify-start">
                    <div
                      role="status"
                      className="flex max-w-[94%] items-center gap-2 rounded-2xl rounded-bl-md border border-sky/35 bg-ice/65 px-4 py-3 font-sans text-sm text-ink dark:border-sky/25 dark:bg-dark-bg/80 dark:text-dark-text sm:max-w-[82%]"
                    >
                      <Bot className="h-4 w-4 text-brand dark:text-[#90CAF9]" aria-hidden="true" />
                      <span>Shivbot is thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          <div className="border-t border-sky/30 bg-white/75 px-4 py-4 sm:px-8 sm:py-5 dark:border-sky/20 dark:bg-dark-bg/65">
            <form
              onSubmit={handleSubmit}
              className="mx-auto flex max-w-3xl items-center gap-2"
            >
              <label htmlFor="portfolio-question" className="sr-only">
                Ask Shivbot a question about the portfolio
              </label>
              <input
                id="portfolio-question"
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                maxLength={500}
                disabled={isPending}
                placeholder="Write a question to Shivbot..."
                className="min-w-0 flex-1 rounded-full border border-sky/45 bg-white px-4 py-3 font-sans text-sm text-ink shadow-sm outline-none placeholder:text-ink/45 focus:border-brand/70 focus:ring-2 focus:ring-brand/15 dark:border-sky/25 dark:bg-dark-surface dark:text-dark-text dark:placeholder:text-dark-muted/70"
              />
              <button
                type="submit"
                disabled={!input.trim() || isPending}
                aria-label="Send question"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow-sm transition-colors hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#245B94] dark:hover:bg-[#2C6EAC] dark:focus-visible:ring-offset-dark-bg"
              >
                <ArrowUp className="h-5 w-5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
