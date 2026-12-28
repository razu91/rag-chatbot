export default function CTA() {
  return (
    <section className="bg-indigo-600 px-6 py-20 text-center text-white">
        <h2 className="text-3xl font-bold sm:text-4xl">
          Ready to Build Your AI Knowledge Base?
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-indigo-100">
          Bring your documents and AI together in one intelligent platform.
        </p>
        <a
          href="/register"
          className="mt-8 inline-block rounded-lg bg-white px-7 py-3.5 font-semibold text-indigo-700 transition hover:bg-indigo-50"
        >
          Get Started
        </a>
      </section>
  );
}
