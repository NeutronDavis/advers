"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, Menu, X, Package } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const pathname = usePathname();
  const isHome = pathname === "/";

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 40) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isTransparent = isHome && !isScrolled && !mobileOpen;

  return (
    <header
      className={`sticky top-0 w-full z-[100] transition-all duration-300 ${
        isTransparent
          ? "bg-transparent border-b border-transparent shadow-none"
          : "bg-[var(--surface-card)] border-b border-[var(--border-default)] shadow-sm"
      }`}
    >
      <div className="flex justify-between items-center max-w-[1200px] mx-auto px-4 sm:px-6 h-16 sm:h-20">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group shrink-0">
          <img
            src="/logo.png"
            alt="Advers"
            className="h-7 sm:h-9 w-auto object-contain group-hover:scale-105 transition-transform filter drop-shadow-sm"
          />
          <span className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Advers
          </span>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center space-x-6 lg:space-x-8">
          <Link
            href="/about"
            className={`font-medium transition-colors text-base ${
              pathname === "/about"
                ? "text-primary font-bold"
                : "text-base-content/80 hover:text-primary"
            }`}
          >
            About
          </Link>
       
          <Link
            href="/visibility-journey"
            className={`inline-flex items-center gap-1.5 text-sm lg:text-base font-semibold px-3.5 py-1.5 rounded-full transition-colors ${
              pathname === "/visibility-journey"
                ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)]"
                : "text-[var(--advers-orange)] bg-[var(--surface-hover)] hover:bg-[var(--surface-active-nav)]"
            }`}
          >
            <Package className="w-4 h-4" />
            Channels
          </Link>
          <Link
            href="/contact"
            className={`font-medium transition-colors text-base ${
              pathname === "/contact"
                ? "text-primary font-bold"
                : "text-base-content/80 hover:text-primary"
            }`}
          >
            Contact
          </Link>
        </nav>

        {/* Action Buttons (Desktop) */}
        <div className="hidden md:flex items-center space-x-3 lg:space-x-4">
          <ThemeToggle />
          <Link
            href="/login"
            className="text-base-content/80 font-semibold hover:text-primary transition-colors text-sm lg:text-base px-3 py-2"
          >
            Log In
          </Link>
          <Link
            href="/signup"
            className="bg-[var(--color-primary)] text-[var(--color-primary-content)] px-5 lg:px-6 py-2.5 rounded-xl font-bold hover:shadow-lg hover:bg-[var(--color-primary-hover)] transition-all text-sm"
          >
            Get Started
          </Link>
        </div>

        {/* Mobile Hamburger & Theme Toggle */}
        <div className="flex md:hidden items-center gap-1.5">
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2.5 text-base-content rounded-xl hover:bg-[var(--surface-hover)] transition-colors"
            aria-label="Toggle Navigation"
          >
            {mobileOpen ? <X className="w-6 h-6 text-primary" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[var(--surface-card)] border-b border-[var(--border-default)] px-5 pt-3 pb-6 space-y-4 shadow-lg max-h-[calc(100vh-4rem)] overflow-y-auto">
          <nav className="flex flex-col space-y-2">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={`text-base font-semibold py-2 px-3 rounded-xl transition-colors ${
                pathname === "/" ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)]" : "text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              Home
            </Link>
            <Link
              href="/about"
              onClick={() => setMobileOpen(false)}
              className={`text-base font-semibold py-2 px-3 rounded-xl transition-colors ${
                pathname === "/about" ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)]" : "text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              About
            </Link>
            <Link
              href="/visibility-journey"
              onClick={() => setMobileOpen(false)}
              className={`inline-flex items-center gap-2.5 text-base font-semibold px-3.5 py-2.5 rounded-xl transition-all ${
                pathname === "/visibility-journey"
                  ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)]"
                  : "text-[var(--advers-orange)] bg-[var(--surface-hover)] hover:bg-[var(--surface-active-nav)]"
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              Advertising Channels
            </Link>
            <Link
              href="/contact"
              onClick={() => setMobileOpen(false)}
              className={`text-base font-semibold py-2 px-3 rounded-xl transition-colors ${
                pathname === "/contact" ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)]" : "text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              Contact
            </Link>
          </nav>

          <div className="pt-3 border-t border-[var(--border-default)] flex flex-col gap-2.5">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center py-2.5 font-semibold text-base-content/80 hover:bg-[var(--surface-hover)] rounded-xl transition-colors block"
            >
              Log In
            </Link>
            <Link
              href="/signup"
              onClick={() => setMobileOpen(false)}
              className="btn bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-content)] w-full rounded-xl text-center border-none shadow-md font-bold py-3 text-base block"
            >
              Get Started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
