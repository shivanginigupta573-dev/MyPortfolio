"use client";

import React, { useRef, type PointerEvent } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { Sparkles } from "lucide-react";
import { ChatInterface } from "@/components/assistant/ChatInterface";

const cloudPositions = [
  {
    className: "left-[6%] top-[15%] w-24 sm:w-32",
    x: [0, 28, 0],
    duration: 32,
  },
  {
    className: "right-[8%] top-[29%] w-20 sm:w-28",
    x: [0, -34, 0],
    duration: 39,
  },
  {
    className: "left-[13%] bottom-[17%] hidden w-20 sm:block sm:w-28",
    x: [0, -22, 0],
    duration: 36,
  },
];

const skySparks = [
  { className: "left-[18%] top-[38%]", delay: 0 },
  { className: "right-[19%] top-[17%] hidden sm:block", delay: 1.4 },
  { className: "right-[12%] bottom-[24%] hidden sm:block", delay: 2.3 },
];

export default function AskPage() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(reduceMotion);
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const targetPresence = useMotionValue(0);
  const cursorX = useSpring(targetX, { stiffness: 70, damping: 24, mass: 0.7 });
  const cursorY = useSpring(targetY, { stiffness: 70, damping: 24, mass: 0.7 });
  const cursorPresence = useSpring(targetPresence, {
    stiffness: 55,
    damping: 24,
  });
  const trailingX = useTransform(cursorX, (value) => value - 11);
  const trailingY = useTransform(cursorY, (value) => value + 8);
  const sparkleX = useTransform(cursorX, (value) => value + 12);
  const sparkleY = useTransform(cursorY, (value) => value - 14);
  const { scrollYProgress } = useScroll({
    target: sceneRef,
    offset: ["start end", "end start"],
  });
  const backgroundY = useTransform(
    scrollYProgress,
    [0, 1],
    shouldReduceMotion ? [0, 0] : [-16, 16]
  );

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (
      event.pointerType !== "mouse" ||
      shouldReduceMotion ||
      window.matchMedia("(max-width: 767px)").matches
    ) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    targetX.set(event.clientX - bounds.left);
    targetY.set(event.clientY - bounds.top);
    targetPresence.set(1);
  }

  function handlePointerLeave() {
    targetPresence.set(0);
  }

  return (
    <div
      ref={sceneRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative isolate min-h-[calc(100svh-8rem)] overflow-hidden bg-[#DDF6FC] py-10 sm:py-14 lg:py-16 dark:bg-[#0B1C35]"
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-y-5 inset-x-0 z-0 bg-cover bg-center"
        style={{
          y: backgroundY,
          backgroundImage: "url('/images/chatbotimage.jpg')",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[#0B1C35]/0 dark:bg-[#0B1C35]/65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-white/10 via-transparent to-[#E3F2FD]/15 dark:from-[#0B1C35]/15 dark:to-[#0B1C35]/25"
      />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
        {cloudPositions.map((cloud, index) => (
          <motion.div
            key={cloud.className}
            className={`absolute ${cloud.className}`}
            animate={shouldReduceMotion ? {} : { x: cloud.x, y: [0, -5, 0] }}
            transition={{
              duration: cloud.duration,
              delay: index * 1.2,
              repeat: Infinity,
              repeatType: "mirror",
              ease: "easeInOut",
            }}
          >
            <svg viewBox="0 0 112 52" className="h-auto w-full opacity-55 dark:opacity-30">
              <path
                d="M9 39C3 37 2 31 5 26C8 21 13 20 19 21C21 11 29 6 39 8C45 0 58 0 64 9C74 5 84 11 86 21C99 18 108 25 108 34C108 42 102 46 92 46H17C13 46 10 43 9 39Z"
                fill="#FFFFFF"
                stroke="#E3F2FD"
                strokeWidth="2"
              />
            </svg>
          </motion.div>
        ))}

        {skySparks.map((spark) => (
          <motion.span
            key={spark.className}
            className={`absolute ${spark.className} text-white drop-shadow-[0_0_6px_rgba(144,202,249,0.8)] dark:text-[#E3F2FD]`}
            animate={
              shouldReduceMotion
                ? {}
                : { y: [0, -5, 0], opacity: [0.35, 0.8, 0.35], scale: [0.9, 1, 0.9] }
            }
            transition={{
              duration: 4.8,
              delay: spark.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </motion.span>
        ))}
      </div>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-[2] hidden h-3 w-3 rounded-full bg-white/90 shadow-[0_0_14px_rgba(255,255,255,0.85)] md:block"
        style={{ x: cursorX, y: cursorY, opacity: cursorPresence }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-[2] hidden h-2 w-2 rounded-full bg-[#E3F2FD]/90 shadow-[0_0_10px_rgba(144,202,249,0.8)] md:block"
        style={{ x: trailingX, y: trailingY, opacity: cursorPresence }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-[2] hidden text-white/90 md:block"
        style={{ x: sparkleX, y: sparkleY, opacity: cursorPresence }}
      >
        <Sparkles className="h-3 w-3" />
      </motion.div>

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
        <ChatInterface />
      </div>
    </div>
  );
}
