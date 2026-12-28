export default function Features() {
  return (
    <section id="features" className="bg-slate-50 px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Everything You Need for Smarter AI
            </h2>
            <p className="mt-4 text-slate-600">
              Powerful retrieval capabilities combined with AI generation.
            </p>
          </div>

          <div className="mt-16 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: "Document Ingestion",
                description:
                  "Upload documents and automatically process them into searchable knowledge.",
              },
              {
                title: "Hybrid Search",
                description:
                  "Combine semantic vector search and keyword search for better retrieval.",
              },
              {
                title: "AI-Powered Answers",
                description:
                  "Generate contextual answers using relevant document information.",
              },
              {
                title: "Source Citations",
                description:
                  "Trace AI-generated answers back to their original document sources.",
              },
            ].map((feature) => (
              <article
                key={feature.title}
                className="rounded-xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="mb-5 flex size-11 items-center justify-center rounded-lg bg-indigo-50 text-xl text-indigo-600">
                  ✦
                </div>
                <h3 className="text-lg font-semibold">{feature.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
  );
}
