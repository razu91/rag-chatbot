import Navbar from "@/components/landing/Navbar";
import Hero from "@/components/landing/Hero";
import Features from "@/components/landing/Features";
import HowItWorks from "@/components/landing/HowItWorks";
import CTA from "@/components/landing/CTA";
import Footer from "@/components/landing/Footer";

export default function Home() {
    return (
        <main className="min-h-screen bg-white text-slate-900">
            {/* Navbar */}
            <Navbar />
            {/* Hero */}
            <Hero />
            {/* Features */}
            <Features />
            {/* How it works */}
            <HowItWorks />
            {/* CTA */}
            <CTA />
            {/* Footer */}
            <Footer />
        </main>
    );
}
